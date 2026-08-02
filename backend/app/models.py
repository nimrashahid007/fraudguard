from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, JSON
from app.database import Base


class Claim(Base):
    __tablename__ = "claims"

    id = Column(Integer, primary_key=True, index=True)
    claim_type = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    policy_age_months = Column(Integer, nullable=False)
    days_to_report = Column(Integer, nullable=False)
    prior_claims = Column(Integer, default=0)
    has_witness = Column(Boolean, default=False)
    location_mismatch = Column(Boolean, default=False)
    round_amount = Column(Boolean, default=False)
    severity = Column(String, default="minor")
    claimant_age = Column(Integer, nullable=True)

    risk_score = Column(Float, nullable=False)
    risk_band = Column(String, nullable=False, index=True)
    risk_factors = Column(JSON, default=list)

    created_at = Column(DateTime, nullable=False)
