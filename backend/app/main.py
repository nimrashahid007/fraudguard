"""
FraudGuard API
FastAPI service that accepts insurance claims, scores them for fraud risk
using a trained ML model, persists results to PostgreSQL, and exposes
dashboard endpoints for the React frontend.
"""
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import Base, engine, get_db
from app import models, schemas
from app.ml_model import FraudScorer

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="FraudGuard API",
    description="AI-assisted insurance claim fraud detection",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # restrict to the frontend origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

scorer = FraudScorer()


@app.get("/api/health")
def health_check():
    return {"status": "ok", "model_loaded": scorer.is_loaded}


@app.post("/api/claims", response_model=schemas.ClaimResult, status_code=201)
def submit_claim(claim: schemas.ClaimCreate, db: Session = Depends(get_db)):
    """Score an incoming claim and store both the claim and its assessment."""
    result = scorer.score(claim)

    record = models.Claim(
        claim_type=claim.claim_type,
        amount=claim.amount,
        policy_age_months=claim.policy_age_months,
        days_to_report=claim.days_to_report,
        prior_claims=claim.prior_claims,
        has_witness=claim.has_witness,
        location_mismatch=claim.location_mismatch,
        round_amount=claim.round_amount,
        severity=claim.severity,
        claimant_age=claim.claimant_age,
        risk_score=result.score,
        risk_band=result.band,
        risk_factors=result.factors,
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return schemas.ClaimResult(
        id=record.id,
        claim_type=record.claim_type,
        amount=record.amount,
        risk_score=record.risk_score,
        risk_band=record.risk_band,
        risk_factors=record.risk_factors,
        created_at=record.created_at,
    )


@app.get("/api/claims", response_model=List[schemas.ClaimSummary])
def list_claims(
    band: Optional[str] = Query(None, description="Filter by risk band: clear, review, investigate"),
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db),
):
    query = db.query(models.Claim)
    if band:
        query = query.filter(models.Claim.risk_band == band)
    return query.order_by(models.Claim.created_at.desc()).limit(limit).all()


@app.get("/api/claims/{claim_id}", response_model=schemas.ClaimResult)
def get_claim(claim_id: int, db: Session = Depends(get_db)):
    record = db.query(models.Claim).filter(models.Claim.id == claim_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Claim not found")
    return schemas.ClaimResult(
        id=record.id,
        claim_type=record.claim_type,
        amount=record.amount,
        risk_score=record.risk_score,
        risk_band=record.risk_band,
        risk_factors=record.risk_factors,
        created_at=record.created_at,
    )


@app.get("/api/stats", response_model=schemas.DashboardStats)
def dashboard_stats(db: Session = Depends(get_db)):
    total = db.query(func.count(models.Claim.id)).scalar() or 0
    by_band = dict(
        db.query(models.Claim.risk_band, func.count(models.Claim.id))
        .group_by(models.Claim.risk_band)
        .all()
    )
    exposure = (
        db.query(func.coalesce(func.sum(models.Claim.amount), 0))
        .filter(models.Claim.risk_band != "clear")
        .scalar()
        or 0
    )
    return schemas.DashboardStats(
        total_claims=total,
        clear=by_band.get("clear", 0),
        review=by_band.get("review", 0),
        investigate=by_band.get("investigate", 0),
        exposure_at_risk=float(exposure),
    )
