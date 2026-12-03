"""Speak AI proof-of-concept API.

This service exposes descriptive audio signals for clinician review. It is not a
diagnostic device and intentionally does not generate a child-health label.
"""
from __future__ import annotations

from functools import lru_cache
import tempfile
from pathlib import Path
from typing import Literal

from fastapi import File, Form, HTTPException, UploadFile
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MAX_UPLOAD_BYTES = 20 * 1024 * 1024

app = FastAPI(title="Speak AI", version="0.2.0", description="Decision support only; not a diagnostic service.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8787", "http://127.0.0.1:8787"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class AudioSignals(BaseModel):
    duration_seconds: float = Field(ge=0)
    speech_ratio: float = Field(ge=0, le=1)
    pause_ratio: float = Field(ge=0, le=1)
    pitch_range_hz: float | None = Field(default=None, ge=0)


class QualityCheck(BaseModel):
    state: Literal["sufficient", "re_record", "needs_review"]
    reasons: list[str]


class AssessmentResponse(BaseModel):
    task: str
    language: str
    transcript: str | None
    transcript_available: bool
    quality: QualityCheck
    signals: AudioSignals
    review_guidance: list[str]
    disclaimer: str = "Descriptive decision support only. Not a diagnosis or a substitute for professional assessment."


@lru_cache(maxsize=1)
def get_whisper_model():
    """Load Whisper once in deployments that explicitly install and configure it."""
    import whisper
    return whisper.load_model("base")


def extract_signals(path: Path) -> AudioSignals:
    """Extract non-diagnostic audio signals with Librosa."""
    try:
        import librosa
        import numpy as np

        signal, sample_rate = librosa.load(path, sr=16_000, mono=True)
        if not len(signal):
            raise HTTPException(422, "The audio file did not contain a readable signal.")
        duration = len(signal) / sample_rate
        rms = librosa.feature.rms(y=signal)[0]
        threshold = max(float(np.max(rms)) * 0.15, 1e-5)
        speech_ratio = float(np.mean(rms >= threshold))
        pause_ratio = 1 - speech_ratio
        pitches, magnitudes = librosa.piptrack(y=signal, sr=sample_rate)
        voiced = pitches[magnitudes > np.median(magnitudes)]
        pitch_range = float(np.percentile(voiced, 90) - np.percentile(voiced, 10)) if voiced.size else None
        return AudioSignals(
            duration_seconds=round(duration, 2),
            speech_ratio=round(speech_ratio, 3),
            pause_ratio=round(pause_ratio, 3),
            pitch_range_hz=round(pitch_range, 1) if pitch_range is not None else None,
        )
    except HTTPException:
        raise
    except ImportError as exc:
        raise HTTPException(503, "Audio analysis dependencies are not installed.") from exc
    except Exception as exc:
        raise HTTPException(422, f"Could not decode the audio file: {exc}") from exc


def describe_quality(signals: AudioSignals) -> QualityCheck:
    reasons: list[str] = []
    if signals.duration_seconds < 8:
        reasons.append("The sample is shorter than 8 seconds.")
    if signals.speech_ratio < 0.2:
        reasons.append("Very little voiced audio was detected; check the microphone and background noise.")
    if signals.duration_seconds > 300:
        reasons.append("The sample is longer than five minutes; a shorter task-specific clip is easier to review.")
    if not reasons:
        return QualityCheck(state="sufficient", reasons=["The sample has enough detected voiced audio for a guided human review."])
    state: Literal["re_record", "needs_review"] = "re_record" if signals.duration_seconds < 8 or signals.speech_ratio < 0.2 else "needs_review"
    return QualityCheck(state=state, reasons=reasons)


def transcribe(path: Path, language: str) -> str | None:
    """Optional transcription; audio is not persisted after this request."""
    try:
        model = get_whisper_model()
        return model.transcribe(str(path), language=language or None, fp16=False)["text"].strip() or None
    except ImportError:
        return None
    except Exception:
        return None


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "speak-ai", "mode": "descriptive-screening-support"}


@app.get("/v1/capabilities")
def capabilities() -> dict[str, object]:
    return {
        "supported_tasks": ["picture_description", "story_retell", "read_aloud", "target_word_practice"],
        "signals": ["duration", "speech_ratio", "pause_ratio", "pitch_range"],
        "diagnostic_use": False,
        "note": "Validate each intended workflow with representative data and clinician oversight before production use.",
    }


@app.post("/v1/assessments", response_model=AssessmentResponse)
async def assess_audio(
    audio: UploadFile = File(...),
    task: str = Form("picture_description"),
    language: str = Form("en"),
    guardian_consent: bool = Form(...),
) -> AssessmentResponse:
    if not guardian_consent:
        raise HTTPException(403, "Guardian consent is required before an audio sample can be processed.")
    if not audio.content_type or not audio.content_type.startswith("audio/"):
        raise HTTPException(415, "Please upload an audio file.")

    content = await audio.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Audio exceeds the 20 MB processing limit.")
    suffix = Path(audio.filename or "sample.wav").suffix or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
        temp_file.write(content)
        audio_path = Path(temp_file.name)

    try:
        signals = extract_signals(audio_path)
        quality = describe_quality(signals)
        transcript = transcribe(audio_path, language)
    finally:
        audio_path.unlink(missing_ok=True)

    guidance = [
        "Review any signal alongside the recording, task prompt, and caregiver context.",
        "Use a comparable prompt and recording setting when reviewing change over time.",
    ]
    if quality.state != "sufficient":
        guidance.insert(0, "Consider a clearer, task-specific re-recording before interpreting this sample.")
    return AssessmentResponse(
        task=task,
        language=language,
        transcript=transcript,
        transcript_available=transcript is not None,
        quality=quality,
        signals=signals,
        review_guidance=guidance,
    )
