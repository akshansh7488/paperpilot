# Speak AI

A child-first public website and prototype workflow for speech-support conversations. It demonstrates a privacy-safe, fictional reporting experience for families and clinicians; it is **not a diagnostic service**.

## What ships in this repository

- Responsive public Speak AI website with an interactive, client-side fictional sample report.
- A FastAPI account service that hosts the website and keeps each guardian's workspace separate.
- Guardian-approved child profile metadata and optional non-audio draft notes, with profile and account deletion controls.
- Competitive research, model strategy, validation plan, and product gap analysis in [`research/COMPETITIVE_RESEARCH.md`](research/COMPETITIVE_RESEARCH.md).
- `render.yaml` Blueprint for a same-origin Render web service and private Render Postgres database.

## Local website

```bash
npm start
# Open http://127.0.0.1:8787
```

`npm run check` verifies both browser JavaScript and the web server syntax.

## Local account service

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Open `http://127.0.0.1:8000` to use the same-origin account experience. The default local database is `speak_ai_local.db`; it is ignored by Git. Set `JWT_SECRET` before using a non-local environment.

The account preview stores an adult email, display name, password hash, consent receipt, guardian-confirmed child nickname/age band/language, and the draft notes a guardian chooses to save. It does **not** store child audio, audio-derived signals, or a diagnosis. Guardians can remove a profile and its draft notes, or delete their account and related preview data.

## Cloud deploy

`render.yaml` deploys a Python web service and Render Postgres in Singapore. The database is reached only through Render's private network, while users interact with one public, same-origin website. The platform generates the session-signing secret during the Blueprint sync; it is not committed to this repository.

The included `free` Postgres plan is suitable only for a time-limited preview and expires after 30 days. Move to a paid managed database with backups, a reviewed retention schedule, encryption/key-management plan, and a privacy/legal review before collecting real child records.

Render provides an `onrender.com` address on initial deployment. To use a `.com`, provide a domain you already own and access to its DNS provider; then add it as a Render custom domain and verify the DNS records. A `.com` cannot be registered or claimed from this repository.

## Owner contact

Akshanksh — [akshanshrajput1@gmail.com](mailto:akshanshrajput1@gmail.com)

## Principles

1. A model can support a clinician; it cannot replace professional judgement.
2. A transcript is not a speech assessment.
3. A low-confidence sample should ask for review or re-recording—not create a confident score.
4. Child data requires explicit adult consent, least-privilege access, retention/deletion controls, and continuous validation.
