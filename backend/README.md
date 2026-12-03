# Speak AI API

Run the API locally:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

`POST /v1/assessments` accepts multipart `audio`, `task`, `language`, and a required `guardian_consent=true`. It extracts descriptive duration, voiced-audio ratio, pause ratio, and pitch range. Install Whisper to enable optional transcription.

This project is decision support only. It deliberately does **not** return a diagnosis, severity label, child/adult prediction, or clinical score. Validate models on representative, consented child-speech data and require clinician review before any clinical deployment.
