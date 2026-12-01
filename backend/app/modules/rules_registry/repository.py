from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.rules_registry.models import StatutoryRule, StatutoryRuleSet


class RulesRegistryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_rule_set(self, rule_set_id: UUID) -> StatutoryRuleSet | None:
        return self.db.get(StatutoryRuleSet, rule_set_id)

    def get_rule_set_by_tag(self, version_tag: str) -> StatutoryRuleSet | None:
        return self.db.scalar(select(StatutoryRuleSet).where(StatutoryRuleSet.version_tag == version_tag))

    def list_rule_sets(self) -> list[StatutoryRuleSet]:
        stmt = select(StatutoryRuleSet).order_by(StatutoryRuleSet.published_at.desc())
        return list(self.db.scalars(stmt).all())

    def list_rules_for_set(self, rule_set_id: UUID) -> list[StatutoryRule]:
        stmt = (
            select(StatutoryRule)
            .where(StatutoryRule.rule_set_id == rule_set_id)
            .order_by(StatutoryRule.tax_head.asc(), StatutoryRule.rule_code.asc(), StatutoryRule.effective_from.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_rule(self, rule_id: UUID) -> StatutoryRule | None:
        return self.db.get(StatutoryRule, rule_id)

    def get_rule_by_key(self, rule_set_id: UUID, rule_code: str, effective_from) -> StatutoryRule | None:
        stmt = select(StatutoryRule).where(
            StatutoryRule.rule_set_id == rule_set_id,
            StatutoryRule.rule_code == rule_code,
            StatutoryRule.effective_from == effective_from,
        )
        return self.db.scalar(stmt)
