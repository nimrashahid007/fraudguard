"""
Train the fraud classifier.

Generates a synthetic but realistically-correlated claims dataset (swap in
your real historical claims table for production use), engineers the same
features the API computes at inference time, and trains a gradient-boosted
classifier. Saves the pipeline to fraud_model.joblib for FraudScorer to load.

Usage:
    python train_model.py --n 20000
"""
import argparse
import os

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, classification_report
import joblib

RNG = np.random.default_rng(42)


def generate_synthetic_claims(n: int) -> pd.DataFrame:
    policy_age_months = RNG.integers(1, 240, n)
    days_to_report = RNG.exponential(3, n).astype(int)
    prior_claims = RNG.poisson(0.6, n)
    has_witness = RNG.random(n) > 0.35
    location_mismatch = RNG.random(n) > 0.9
    round_amount = RNG.random(n) > 0.85
    severity_major = RNG.random(n) > 0.65
    amount = np.exp(RNG.normal(8.5, 0.9, n))  # log-normal claim amounts

    # latent fraud propensity combines the same signals a human investigator
    # would look for, plus noise, then thresholded into a binary label
    latent = (
        -0.03 * policy_age_months
        + 1.4 * days_to_report
        + 2.1 * prior_claims
        + (-6 * has_witness)
        + 14 * location_mismatch
        + 6 * round_amount
        + 3 * severity_major
        + 0.00015 * amount
        + RNG.normal(0, 6, n)
    )
    threshold = np.quantile(latent, 0.88)  # roughly 12% fraud prevalence
    is_fraud = (latent > threshold).astype(int)

    return pd.DataFrame({
        "amount": amount,
        "policy_age_months": policy_age_months,
        "days_to_report": days_to_report,
        "prior_claims": prior_claims,
        "has_witness": has_witness.astype(int),
        "location_mismatch": location_mismatch.astype(int),
        "round_amount": round_amount.astype(int),
        "severity_major": severity_major.astype(int),
        "is_fraud": is_fraud,
    })


def main(n_samples: int, out_path: str):
    df = generate_synthetic_claims(n_samples)
    feature_cols = [
        "amount", "policy_age_months", "days_to_report", "prior_claims",
        "has_witness", "location_mismatch", "round_amount", "severity_major",
    ]
    X, y = df[feature_cols], df["is_fraud"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

    model = GradientBoostingClassifier(
        n_estimators=200, max_depth=3, learning_rate=0.05, random_state=42,
    )
    model.fit(X_train, y_train)

    proba = model.predict_proba(X_test)[:, 1]
    print(f"Validation ROC-AUC: {roc_auc_score(y_test, proba):.3f}")
    print(classification_report(y_test, model.predict(X_test)))

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    joblib.dump(model, out_path)
    print(f"Saved model to {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--n", type=int, default=20000, help="Number of synthetic training rows")
    parser.add_argument("--out", type=str, default=os.path.join(os.path.dirname(__file__), "fraud_model.joblib"))
    args = parser.parse_args()
    main(args.n, args.out)
