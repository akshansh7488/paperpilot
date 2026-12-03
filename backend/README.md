# Speak AI account API

Run the API locally:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The API hosts the public site and provides account, session, child-profile, and draft-assessment endpoints. Sessions use same-origin HTTP-only cookies plus a CSRF token. Records are scoped to the authenticated account.

Cloud preview data is limited to account details, guardian-confirmed child profile metadata, and non-audio assessment notes. Audio upload/storage is deliberately disabled until encrypted media storage, retention/deletion controls, representative model validation, and clinician-review governance are ready.
