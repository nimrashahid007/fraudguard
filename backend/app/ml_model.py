"""
Fraud scoring engine.

Loads a trained scikit-learn pipeline (see backend/ml/train_model.py) if one
exists on disk. If no trained model is found, falls back to a transparent
rule-based scorer so the API is usable out of the box before training.
"""
import os
from dataclasses import dataclass, field
from typing import List, Dict, Any

import numpy as np

MODEL_PATH = os.getenv("MODEL_PATH", os.path.join(os.path.dirname(__file__), "..", "ml", "fraud_model.joblib"))

FEATURE_ORDER = [
    "amount", "policy_age_months", "days_to_report", "prior_claims",
    "has_witness", "location_mismatch", "round_amount", "severity_major",
]


@dataclass
class ScoreResult:
    score: float
    band: str
    factors: List[Dict[str, Any]] = field(default_factory=list)


def to_feature_vector(claim) -> np.ndarray:
    return np.array([[
        claim.amount,
        claim.policy_age_months,
        claim.days_to_report,
        claim.prior_claims,
        int(claim.has_witness),
        int(claim.location_mismatch),
        int(claim.round_amount),
        int(claim.severity == "major"),
    ]])


def band_for(score: float) -> str:
    if score >= 70:
        return "investigate"
    if score >= 40:
        return "review"
    return "clear"


def explain(claim) -> List[Dict[str, Any]]:
    """Human-readable risk factors, independent of which scorer produced the number."""
    factors = []

    def add(points, label, detail):
        if points > 0:
            factors.append({"label": label, "detail": detail, "points": points})

    if claim.policy_age_months < 6:
        add(22, "New policy", f"Policy is only {claim.policy_age_months} mo old")
    elif claim.policy_age_months < 12:
        add(10, "Recent policy", f"Policy is {claim.policy_age_months} mo old")

    if claim.days_to_report > 7:
        add(18, "Delayed reporting", f"Filed {claim.days_to_report} days after the incident")
    elif claim.days_to_report > 3:
        add(8, "Slow reporting", f"Filed {claim.days_to_report} days after the incident")

    if claim.prior_claims >= 3:
        add(20, "Claim history", f"{claim.prior_claims} prior claims on file")
    elif claim.prior_claims == 2:
        add(10, "Claim history", f"{claim.prior_claims} prior claims on file")

    if not claim.has_witness:
        add(8, "No witness", "No corroborating witness listed")

    if claim.location_mismatch:
        add(20, "Location mismatch", "Reported location doesn't match incident record")

    if claim.round_amount:
        add(10, "Round-number amount", "Claim amount is a suspiciously round figure")

    if claim.amount > 40000:
        add(14, "High claim value", f"${claim.amount:,.0f} is well above typical claims of this type")
    elif claim.amount > 20000:
        add(6, "Elevated claim value", f"${claim.amount:,.0f} is above the median for this type")

    if claim.severity == "major" and claim.policy_age_months < 6:
        add(8, "Severity vs tenure", "Major loss reported on a brand-new policy")

    return sorted(factors, key=lambda f: -f["points"])


class FraudScorer:
    """Wraps either a trained sklearn model or the rule-based fallback behind one interface."""

    def __init__(self):
        self.model = None
        self.is_loaded = False
        try:
            import joblib
            if os.path.exists(MODEL_PATH):
                self.model = joblib.load(MODEL_PATH)
                self.is_loaded = True
        except Exception:
            self.model = None
            self.is_loaded = False

    def score(self, claim) -> ScoreResult:
        factors = explain(claim)

        if self.model is not None:
            X = to_feature_vector(claim)
            proba = self.model.predict_proba(X)[0][1]  # probability of the "fraud" class
            score = round(float(proba) * 100, 1)
        else:
            # Rule-based fallback: sum weighted factor points, same weighting the
            # model is trained to approximate, so behavior is consistent pre/post training.
            score = min(98, max(2, sum(f["points"] for f in factors)))

        return ScoreResult(score=score, band=band_for(score), factors=factors)
