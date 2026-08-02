CREATE TABLE IF NOT EXISTS claims (
    id SERIAL PRIMARY KEY,
    claim_type VARCHAR NOT NULL,
    amount DOUBLE PRECISION NOT NULL,
    policy_age_months INTEGER NOT NULL,
    days_to_report INTEGER NOT NULL,
    prior_claims INTEGER DEFAULT 0,
    has_witness BOOLEAN DEFAULT FALSE,
    location_mismatch BOOLEAN DEFAULT FALSE,
    round_amount BOOLEAN DEFAULT FALSE,
    severity VARCHAR DEFAULT 'minor',
    claimant_age INTEGER,

    risk_score DOUBLE PRECISION NOT NULL,
    risk_band VARCHAR NOT NULL,
    risk_factors JSONB DEFAULT '[]',

    created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_claims_risk_band ON claims (risk_band);
CREATE INDEX IF NOT EXISTS idx_claims_created_at ON claims (created_at DESC);
