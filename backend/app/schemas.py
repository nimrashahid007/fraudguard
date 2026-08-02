from datetime import datetime
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class ClaimCreate(BaseModel):
    claim_type: str = Field(..., examples=["Auto collision"])
    amount: float = Field(..., gt=0)
    policy_age_months: int = Field(..., ge=0)
    days_to_report: int = Field(..., ge=0)
    prior_claims: int = Field(0, ge=0)
    has_witness: bool = False
    location_mismatch: bool = False
    round_amount: bool = False
    severity: str = Field("minor", pattern="^(minor|major)$")
    claimant_age: Optional[int] = None


class ClaimSummary(BaseModel):
    id: int
    claim_type: str
    amount: float
    risk_score: float
    risk_band: str
    created_at: datetime

    class Config:
        from_attributes = True


class ClaimResult(BaseModel):
    id: int
    claim_type: str
    amount: float
    risk_score: float
    risk_band: str
    risk_factors: List[Dict[str, Any]]
    created_at: datetime

    class Config:
        from_attributes = True


class DashboardStats(BaseModel):
    total_claims: int
    clear: int
    review: int
    investigate: int
    exposure_at_risk: float
