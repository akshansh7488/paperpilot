# Speak AI

A child-first public website and prototype workflow for speech-support conversations. It demonstrates a privacy-safe, fictional reporting experience for families and clinicians; it is **not a diagnostic service**.

## What ships in this repository

- Responsive public Speak AI website with an interactive, client-side fictional sample report.
- FastAPI proof of concept for optional audio-feature analysis under `backend/`.
- Competitive research, model strategy, validation plan, and product gap analysis in [`research/COMPETITIVE_RESEARCH.md`](research/COMPETITIVE_RESEARCH.md).
- `render.yaml` for a simple public web deployment.

## Local website

```bash
npm start
# Open http://127.0.0.1:8787
```

`npm run check` verifies both browser JavaScript and the web server syntax.

## Local API prototype

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The backend is intentionally a proof of concept. Do not connect real child audio or make clinical claims until consent, security, validation, clinician review, and model governance requirements described in the research brief are implemented.

## Deploy

The project contains `render.yaml`. After pushing to GitHub, import the repository into Render as a Blueprint or web service. The public site has no server-side analytics, uploads, or waitlist submission in its current demo state.

## Principles

1. A model can support a clinician; it cannot replace professional judgement.
2. A transcript is not a speech assessment.
3. A low-confidence sample should ask for review or re-recording—not create a confident score.
4. Child data requires explicit adult consent, least-privilege access, retention/deletion controls, and continuous validation.
