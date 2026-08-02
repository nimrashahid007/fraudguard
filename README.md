# FraudGuard

**AI-assisted insurance claim fraud detection.** Submit a claim, get an instant risk score with a plain-language explanation, and work a prioritized investigation queue instead of a flat list.

**Live app:** _https://fraudguard-ds2nee1br-nimras-projects-47834783.vercel.app/_

---

## Why this exists

Insurance fraud costs insurers — and honest policyholders, through higher premiums — billions of dollars a year. Most of it hides in claims that look routine at a glance. FraudGuard scores every incoming claim the moment it's submitted, explains *why* it scored the way it did, and gives investigators a prioritized queue instead of a flat list, so the claims most worth a closer look surface first.

This is a portfolio/demo project built to show how a full ML pipeline — from feature engineering through a trained classifier to a usable investigator-facing UI — fits together end to end.

## How it works

```
┌─────────────┐      REST/JSON      ┌──────────────┐      SQL      ┌─────────────┐
│   React      │  ───────────────▶ │   FastAPI     │  ──────────▶ │  PostgreSQL  │
│   dashboard  │ ◀───────────────  │   + sklearn   │ ◀────────── │   claims db  │
└─────────────┘                     └──────────────┘               └─────────────┘
```

1. An investigator (or an intake system) submits a claim through the dashboard.
2. FastAPI engineers features from the claim (policy age, reporting delay, prior claims, location consistency, etc.) and runs them through a trained gradient-boosted classifier.
3. The claim, its score, its risk band (Clear / Review / Investigate), and the specific factors behind the score are saved to PostgreSQL.
4. The dashboard shows the queue sorted by risk, a breakdown chart, and per-claim explanations — so a human always makes the final call.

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

## Tech stack

- **Frontend:** React (Vite), Recharts, Lucide icons
- **Backend:** FastAPI, SQLAlchemy
- **ML:** scikit-learn (gradient-boosted classifier), pandas, numpy
- **Database:** PostgreSQL
- **Infra:** Docker, Docker Compose
- **Deployment:** Vercel (frontend) + Render (API + database)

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
├── render.yaml              # Render blueprint (API + Postgres)
└── docker-compose.yml       # Local full-stack orchestration
```

## Running it locally

```bash
git clone https://github.com/YOUR-USERNAME/fraudguard.git
cd fraudguard
docker compose up --build
```

- Dashboard: http://localhost:5173
- API docs (Swagger UI): http://localhost:8000/docs
- PostgreSQL: localhost:5432 (user/pass/db: `fraudguard`)

The backend image trains the demo model on synthetic data automatically at build time. To retrain with more data or your own dataset:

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

## Deploying your own copy

**Backend + database (Render):**
1. Push this repo to your own GitHub account
2. Render → New → Blueprint → select your repo → Apply
3. Render reads `render.yaml` and provisions the API service and a free Postgres database automatically

**Frontend (Vercel):**
1. Vercel → Add New → Project → import your repo
2. Set **Root Directory** to `frontend`
3. Add environment variable `VITE_API_URL` = `https://YOUR-RENDER-URL.onrender.com/api`
4. Deploy

After both are live, update `allow_origins` in `backend/app/main.py` from `["*"]` to your real Vercel URL and push — Render redeploys automatically.

## API reference

| Method | Path | Description |
|---|---|---|
| POST | `/api/claims` | Submit a claim, get back its risk score and factors |
| GET | `/api/claims` | List recent claims, optionally filtered by `?band=` |
| GET | `/api/claims/{id}` | Full detail for one claim |
| GET | `/api/stats` | Dashboard aggregates (counts by band, exposure at risk) |
| GET | `/api/health` | Service + model status |

## Notes on the ML approach

The synthetic training data models fraud as a latent propensity built from the same signals a human investigator weighs (policy tenure, reporting delay, prior claims, witness presence, location consistency, amount patterns), thresholded to roughly a 12% fraud rate — in line with published industry estimates of claims fraud prevalence. Validation ROC-AUC on held-out synthetic data is ~0.93.

In production, replace `generate_synthetic_claims()` in `backend/ml/train_model.py` with a query against your real, investigator-labeled historical claims table, keeping the same feature set (or extending it, then updating `FEATURE_ORDER` in `backend/app/ml_model.py` to match).

## Disclaimer

This is a demonstration project. It is not a certified fraud-detection product, hasn't been validated against real claims data, and shouldn't be used to make coverage or investigation decisions without human review and proper regulatory compliance — fraud models used in claims decisions are subject to state insurance regulations in most US jurisdictions.

## License

MIT — free to use, modify, and build on.
