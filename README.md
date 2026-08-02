# FraudGuard

An AI-assisted dashboard for flagging potentially fraudulent insurance claims.

## Why this exists

Insurance fraud costs insurers — and honest policyholders, through higher
premiums — billions of dollars a year. Most of it hides in claims that look
routine at a glance. FraudGuard scores every incoming claim the moment it's
submitted, explains *why* it scored the way it did, and gives investigators
a prioritized queue instead of a flat list, so the claims most worth a closer
look surface first.

## Architecture

```
┌─────────────┐      REST/JSON      ┌──────────────┐      SQL      ┌─────────────┐
│   React      │  ───────────────▶ │   FastAPI     │  ──────────▶ │  PostgreSQL  │
│   dashboard  │ ◀───────────────  │   + sklearn   │ ◀────────── │   claims db  │
└─────────────┘                     └──────────────┘               └─────────────┘
```

- **Frontend (React)** — claim intake form and an investigation dashboard:
  risk gauge, top-risk chart, queue breakdown, and a sortable claims queue
  with per-claim factor explanations.
- **Backend (FastAPI)** — validates incoming claims, engineers features,
  scores them through the ML model, persists the claim + assessment, and
  serves dashboard aggregates.
- **ML model** — a gradient-boosted classifier (`scikit-learn`) trained on
  historical claim outcomes. `backend/ml/train_model.py` ships with a
  synthetic data generator so the app is runnable out of the box; swap in
  your real, labeled historical claims to train on production data. If no
  trained model is present, the API falls back to a transparent rule-based
  scorer using the same weighted risk factors, so the service degrades
  gracefully rather than failing.
- **PostgreSQL** — stores every claim and its assessment for audit trail and
  further model training.
- **Docker** — each service is containerized; `docker-compose.yml` wires
  them together for one-command local startup.

## Risk factors the model considers

| Factor | Why it matters |
|---|---|
| Policy age | Claims filed shortly after a policy starts are statistically riskier |
| Days to report | Long delays between incident and report correlate with staged claims |
| Prior claims | A pattern of frequent claims raises the prior probability of fraud |
| Witness present | Uncorroborated claims are harder to verify |
| Location mismatch | Reported vs. recorded incident location disagreeing is a strong signal |
| Round-number amounts | Suspiciously round claim amounts are a known fraud heuristic |
| Claim amount vs. type | Amounts far outside the norm for a claim type warrant a second look |
| Severity vs. policy tenure | A major loss on a brand-new policy is a classic red flag |

This is intentionally an *investigation aid*, not an automated denial engine
— every score ships with the specific factors behind it so a human
investigator makes the final call.

## Running it locally

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend docs (Swagger UI): http://localhost:8000/docs
- PostgreSQL: localhost:5432 (user/pass/db: `fraudguard`)

The backend image trains the demo model on synthetic data automatically at
build time. To retrain with more data or your own dataset:

```bash
cd backend
pip install -r requirements.txt
python ml/train_model.py --n 50000
```

### Running without Docker

```bash
# backend
cd backend
pip install -r requirements.txt
export DATABASE_URL=postgresql://fraudguard:fraudguard@localhost:5432/fraudguard
uvicorn app.main:app --reload

# frontend
cd frontend
npm install
npm run dev
```

## API

| Method | Path | Description |
|---|---|---|
| POST | `/api/claims` | Submit a claim, get back its risk score and factors |
| GET | `/api/claims` | List recent claims, optionally filtered by `?band=` |
| GET | `/api/claims/{id}` | Full detail for one claim |
| GET | `/api/stats` | Dashboard aggregates (counts by band, exposure at risk) |

## Project structure

```
fraudguard/
├── backend/
│   ├── app/
│   │   ├── main.py         # FastAPI routes
│   │   ├── database.py     # SQLAlchemy session/engine
│   │   ├── models.py       # ORM model
│   │   ├── schemas.py      # Pydantic schemas
│   │   └── ml_model.py     # Scoring engine (trained model or rule fallback)
│   ├── ml/
│   │   └── train_model.py  # Synthetic data + training script
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Dashboard UI
│   │   └── api.js          # Backend client
│   ├── package.json
│   └── Dockerfile
├── database/
│   └── schema.sql
└── docker-compose.yml
```

## Notes on the ML approach

The synthetic training data models fraud as a latent propensity built from
the same signals a human investigator weighs (policy tenure, reporting
delay, prior claims, witness presence, location consistency, amount
patterns), thresholded to roughly a 12% fraud rate — in line with published
industry estimates of claims fraud prevalence. In production, replace
`generate_synthetic_claims()` with a query against your historical,
investigator-labeled claims table, keeping the same feature set (or
extending it, then updating `FEATURE_ORDER` in `ml_model.py` to match).

## Disclaimer

This is a demonstration project. It is not a certified fraud-detection
product, hasn't been validated against real claims data, and shouldn't be
used to make coverage or investigation decisions without human review and
proper regulatory compliance (fraud models used in claims decisions are
subject to state insurance regulations in most US jurisdictions).
