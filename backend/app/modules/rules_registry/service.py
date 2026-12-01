from uuid import UUID

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, FrozenRuleError, NotFoundError, ValidationAppError
from app.modules.rules_registry.models import StatutoryRule, StatutoryRuleSet
from app.modules.rules_registry.repository import RulesRegistryRepository
from app.modules.rules_registry.schemas import (
    StatutoryRuleCreate,
    StatutoryRuleRead,
    StatutoryRuleSetCreate,
    StatutoryRuleSetRead,
    StatutoryRuleUpdate,
)


class RulesRegistryService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = RulesRegistryRepository(db)

    def create_rule_set(self, payload: StatutoryRuleSetCreate) -> StatutoryRuleSetRead:
        tag = payload.version_tag.strip()
        if self.repo.get_rule_set_by_tag(tag):
            raise ConflictError("DUPLICATE_RULE_SET_VERSION", f"Statutory rule set '{tag}' already exists.")
        rs = StatutoryRuleSet(version_tag=tag, description=payload.description.strip(), is_frozen=False)
        self.db.add(rs)
        self.db.commit()
        self.db.refresh(rs)
        return StatutoryRuleSetRead(
            id=rs.id,
            version_tag=rs.version_tag,
            description=rs.description,
            published_at=rs.published_at,
            is_frozen=rs.is_frozen,
            rules=[],
        )

    def list_rule_sets(self) -> list[StatutoryRuleSetRead]:
        sets = self.repo.list_rule_sets()
        result: list[StatutoryRuleSetRead] = []
        for rs in sets:
            rules = self.repo.list_rules_for_set(rs.id)
            result.append(
                StatutoryRuleSetRead(
                    id=rs.id,
                    version_tag=rs.version_tag,
                    description=rs.description,
                    published_at=rs.published_at,
                    is_frozen=rs.is_frozen,
                    rules=[StatutoryRuleRead.model_validate(r) for r in rules],
                )
            )
        return result

    def get_rule_set(self, rule_set_id: UUID) -> StatutoryRuleSetRead:
        rs = self.repo.get_rule_set(rule_set_id)
        if not rs:
            raise NotFoundError("STATUTORY_RULE_SET_NOT_FOUND", f"Statutory rule set '{rule_set_id}' not found.")
        rules = self.repo.list_rules_for_set(rs.id)
        return StatutoryRuleSetRead(
            id=rs.id,
            version_tag=rs.version_tag,
            description=rs.description,
            published_at=rs.published_at,
            is_frozen=rs.is_frozen,
            rules=[StatutoryRuleRead.model_validate(r) for r in rules],
        )

    def add_rule(self, rule_set_id: UUID, payload: StatutoryRuleCreate) -> StatutoryRule:
        rs = self.repo.get_rule_set(rule_set_id)
        if not rs:
            raise NotFoundError("STATUTORY_RULE_SET_NOT_FOUND", f"Statutory rule set '{rule_set_id}' not found.")
        if rs.is_frozen:
            raise FrozenRuleError(
                f"Statutory rule set '{rs.version_tag}' is frozen and cannot accept modifications."
            )
        clean_code = payload.rule_code.strip()
        if self.repo.get_rule_by_key(rule_set_id, clean_code, payload.effective_from):
            raise ConflictError(
                "DUPLICATE_STATUTORY_RULE",
                f"Rule '{clean_code}' effective '{payload.effective_from}' already exists in '{rs.version_tag}'.",
            )
        rule = StatutoryRule(
            rule_set_id=rs.id,
            tax_head=payload.tax_head,
            rule_code=clean_code,
            effective_from=payload.effective_from,
            effective_to=payload.effective_to,
            verification_status=payload.verification_status,
            legal_citation=payload.legal_citation.strip(),
            parameters_json=payload.parameters_json,
            rounding_mode=payload.rounding_mode,
        )
        self.db.add(rule)
        self.db.commit()
        self.db.refresh(rule)
        return rule

    def update_rule(self, rule_id: UUID, payload: StatutoryRuleUpdate) -> StatutoryRule:
        rule = self.repo.get_rule(rule_id)
        if not rule:
            raise NotFoundError("STATUTORY_RULE_NOT_FOUND", f"Statutory rule '{rule_id}' not found.")
        rs = self.repo.get_rule_set(rule.rule_set_id)
        assert rs is not None
        if rs.is_frozen:
            raise FrozenRuleError(
                f"Statutory rule set '{rs.version_tag}' is frozen; create a new version instead of mutating."
            )

        if payload.effective_to is not None:
            if payload.effective_to < rule.effective_from:
                raise ValidationAppError("INVALID_EFFECTIVE_DATE", "effective_to must be on or after effective_from.")
            rule.effective_to = payload.effective_to
        if payload.verification_status is not None:
            rule.verification_status = payload.verification_status
        if payload.legal_citation is not None:
            rule.legal_citation = payload.legal_citation.strip()
        if payload.parameters_json is not None:
            rule.parameters_json = payload.parameters_json
        if payload.rounding_mode is not None:
            rule.rounding_mode = payload.rounding_mode

        self.db.commit()
        self.db.refresh(rule)
        return rule

    def freeze_rule_set(self, rule_set_id: UUID) -> StatutoryRuleSetRead:
        rs = self.repo.get_rule_set(rule_set_id)
        if not rs:
            raise NotFoundError("STATUTORY_RULE_SET_NOT_FOUND", f"Statutory rule set '{rule_set_id}' not found.")
        if not rs.is_frozen:
            rs.is_frozen = True
            self.db.commit()
            self.db.refresh(rs)
        return self.get_rule_set(rs.id)
