from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.rules_registry.schemas import (
    StatutoryRuleCreate,
    StatutoryRuleRead,
    StatutoryRuleSetCreate,
    StatutoryRuleSetRead,
    StatutoryRuleUpdate,
)
from app.modules.rules_registry.service import RulesRegistryService

router = APIRouter(prefix="/api", tags=["rules_registry"])


@router.post("/rule-sets", response_model=StatutoryRuleSetRead, status_code=status.HTTP_201_CREATED)
def create_rule_set(payload: StatutoryRuleSetCreate, db: Session = Depends(get_db)) -> StatutoryRuleSetRead:
    return RulesRegistryService(db).create_rule_set(payload)


@router.get("/rule-sets", response_model=list[StatutoryRuleSetRead])
def list_rule_sets(db: Session = Depends(get_db)) -> list[StatutoryRuleSetRead]:
    return RulesRegistryService(db).list_rule_sets()


@router.get("/rule-sets/{rule_set_id}", response_model=StatutoryRuleSetRead)
def get_rule_set(rule_set_id: UUID, db: Session = Depends(get_db)) -> StatutoryRuleSetRead:
    return RulesRegistryService(db).get_rule_set(rule_set_id)


@router.post("/rule-sets/{rule_set_id}/rules", response_model=StatutoryRuleRead, status_code=status.HTTP_201_CREATED)
def add_rule(
    rule_set_id: UUID, payload: StatutoryRuleCreate, db: Session = Depends(get_db)
) -> StatutoryRuleRead:
    return RulesRegistryService(db).add_rule(rule_set_id, payload)


@router.patch("/rules/{rule_id}", response_model=StatutoryRuleRead)
def update_rule(rule_id: UUID, payload: StatutoryRuleUpdate, db: Session = Depends(get_db)) -> StatutoryRuleRead:
    return RulesRegistryService(db).update_rule(rule_id, payload)


@router.post("/rule-sets/{rule_set_id}/freeze", response_model=StatutoryRuleSetRead)
def freeze_rule_set(rule_set_id: UUID, db: Session = Depends(get_db)) -> StatutoryRuleSetRead:
    return RulesRegistryService(db).freeze_rule_set(rule_set_id)
