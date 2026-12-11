"""Speak AI account API and public-site host.

The production workflow stores an adult's account, explicit consent receipt,
and non-audio child profile/assessment metadata. Audio processing is disabled by
default because this proof-of-concept does not yet implement encrypted media
storage, retention schedules, or clinical validation.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
import hmac
import json
import os
import re
import secrets
import time
from typing import Literal
from uuid import uuid4

import bcrypt
import jwt
from fastapi import Cookie, Depends, FastAPI, Header, HTTPException, Request, Response, status
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, sessionmaker

ROOT = Path(__file__).resolve().parents[1]
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./speak_ai_local.db")
JWT_SECRET = os.getenv("JWT_SECRET", "")
JWT_ALGORITHM = "HS256"
SESSION_SECONDS = 60 * 60 * 8
IS_PRODUCTION = os.getenv("RENDER", "").lower() == "true" or os.getenv("ENVIRONMENT") == "production"
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
RATE_WINDOW_SECONDS = 60
RATE_MAX_ATTEMPTS = 8
FAILED_AUTH: dict[str, list[float]] = {}


def normalized_database_url(url: str) -> str:
    return url.replace("postgres://", "postgresql+psycopg://", 1).replace("postgresql://", "postgresql+psycopg://", 1)


connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(normalized_database_url(DATABASE_URL), connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(80))
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    children: Mapped[list["ChildProfile"]] = relationship(back_populates="owner", cascade="all, delete-orphan")


class ConsentReceipt(Base):
    __tablename__ = "consent_receipts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    policy_version: Mapped[str] = mapped_column(String(32), default="2026-12-cloud-preview")
    consented_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class ChildProfile(Base):
    __tablename__ = "child_profiles"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    nickname: Mapped[str] = mapped_column(String(48))
    age_band: Mapped[str] = mapped_column(String(20))
    preferred_language: Mapped[str] = mapped_column(String(40))
    guardian_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    owner: Mapped[User] = relationship(back_populates="children")
    assessments: Mapped[list["AssessmentRecord"]] = relationship(back_populates="child", cascade="all, delete-orphan")
    reports: Mapped[list["SpeechReport"]] = relationship(back_populates="child", cascade="all, delete-orphan")


class SpeechReport(Base):
    __tablename__ = "speech_reports"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    child_id: Mapped[str] = mapped_column(ForeignKey("child_profiles.id"), index=True)
    report_json: Mapped[str] = mapped_column(Text)
    consented_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    child: Mapped[ChildProfile] = relationship(back_populates="reports")


class AssessmentRecord(Base):
    __tablename__ = "assessment_records"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    child_id: Mapped[str] = mapped_column(ForeignKey("child_profiles.id"), index=True)
    task: Mapped[str] = mapped_column(String(64))
    note: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(32), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    child: Mapped[ChildProfile] = relationship(back_populates="assessments")


class RegisterPayload(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=12, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)
    privacy_consent: bool


class LoginPayload(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=1, max_length=128)


class ChildPayload(BaseModel):
    nickname: str = Field(min_length=1, max_length=48)
    age_band: Literal["4–5", "6–7", "8–9", "10–12", "13+"]
    preferred_language: str = Field(min_length=2, max_length=40)
    guardian_confirmed: bool


class AssessmentPayload(BaseModel):
    task: Literal["picture_description", "story_retell", "read_aloud", "target_word_practice"]
    note: str = Field(default="", max_length=1000)


class SpeechReportPayload(BaseModel):
    task: str = Field(min_length=1, max_length=64)
    language: str = Field(min_length=1, max_length=40)
    duration_seconds: float = Field(ge=0, le=300)
    active_seconds: float = Field(ge=0, le=300)
    pause_count: int = Field(ge=0, le=1000)
    quality: str = Field(min_length=1, max_length=120)
    issues: list[str] = Field(default_factory=list, max_length=8)
    transcript: str = Field(default="", max_length=4000)
    guardian_consented: bool


class DeleteAccountPayload(BaseModel):
    password: str = Field(min_length=1, max_length=128)


def db_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(password: str, stored_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), stored_hash.encode())


def issue_session(response: Response, user: User) -> None:
    if IS_PRODUCTION and not JWT_SECRET:
        raise RuntimeError("JWT_SECRET must be configured in production.")
    now = datetime.now(timezone.utc)
    token = jwt.encode({"sub": user.id, "iat": now, "exp": now + timedelta(seconds=SESSION_SECONDS)}, JWT_SECRET or "local-development-only-secret", algorithm=JWT_ALGORITHM)
    csrf = secrets.token_urlsafe(32)
    response.set_cookie("speak_session", token, httponly=True, secure=IS_PRODUCTION, samesite="lax", max_age=SESSION_SECONDS, path="/")
    response.set_cookie("speak_csrf", csrf, httponly=False, secure=IS_PRODUCTION, samesite="lax", max_age=SESSION_SECONDS, path="/")


def current_user(session_token: str | None = Cookie(default=None, alias="speak_session"), db: Session = Depends(db_session)) -> User:
    if not session_token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please sign in to continue.")
    try:
        payload = jwt.decode(session_token, JWT_SECRET or "local-development-only-secret", algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please sign in again.") from exc
    user = db.get(User, payload.get("sub"))
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your account could not be found.")
    return user


def require_csrf(x_csrf_token: str | None = Header(default=None), speak_csrf: str | None = Cookie(default=None)) -> None:
    if not x_csrf_token or not speak_csrf or not hmac.compare_digest(x_csrf_token, speak_csrf):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Your session check failed. Refresh the page and try again.")


def throttle(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    attempts = [timestamp for timestamp in FAILED_AUTH.get(ip, []) if now - timestamp < RATE_WINDOW_SECONDS]
    if len(attempts) >= RATE_MAX_ATTEMPTS:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Please wait a minute and try again.")
    attempts.append(now)
    FAILED_AUTH[ip] = attempts


def clean_email(email: str) -> str:
    normalized = email.strip().lower()
    if not EMAIL_RE.fullmatch(normalized):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Enter a valid email address.")
    return normalized


def nonempty(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"{field_name} cannot be empty.")
    return cleaned


def serialize_child(child: ChildProfile) -> dict[str, object]:
    return {"id": child.id, "nickname": child.nickname, "age_band": child.age_band, "preferred_language": child.preferred_language, "guardian_confirmed": child.guardian_confirmed, "created_at": child.created_at.isoformat()}


def serialize_assessment(record: AssessmentRecord) -> dict[str, object]:
    return {"id": record.id, "child_id": record.child_id, "task": record.task, "note": record.note, "status": record.status, "created_at": record.created_at.isoformat(), "audio_stored": False}


app = FastAPI(title="Speak AI", version="0.3.0", docs_url=None, redoc_url=None)


@app.on_event("startup")
def create_schema() -> None:
    if IS_PRODUCTION and not JWT_SECRET:
        raise RuntimeError("JWT_SECRET is required in production.")
    Base.metadata.create_all(engine)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(self), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    if IS_PRODUCTION:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "speak-ai", "mode": "account-preview-no-audio-storage"}


@app.post("/api/auth/register")
def register(payload: RegisterPayload, request: Request, response: Response, db: Session = Depends(db_session)) -> dict[str, object]:
    throttle(request)
    if not payload.privacy_consent:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Please confirm the account privacy notice before creating an account.")
    email = clean_email(payload.email)
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account already exists for this email. Sign in instead.")
    user = User(id=str(uuid4()), email=email, display_name=nonempty(payload.display_name, "Display name"), password_hash=password_hash(payload.password))
    db.add(user)
    db.flush()
    db.add(ConsentReceipt(id=str(uuid4()), user_id=user.id))
    db.commit()
    issue_session(response, user)
    return {"user": {"id": user.id, "email": user.email, "display_name": user.display_name}}


@app.post("/api/auth/login")
def login(payload: LoginPayload, request: Request, response: Response, db: Session = Depends(db_session)) -> dict[str, object]:
    throttle(request)
    user = db.scalar(select(User).where(User.email == clean_email(payload.email)))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password was not recognised.")
    issue_session(response, user)
    return {"user": {"id": user.id, "email": user.email, "display_name": user.display_name}}


@app.post("/api/auth/logout", dependencies=[Depends(require_csrf)])
def logout(response: Response) -> dict[str, str]:
    response.delete_cookie("speak_session", path="/")
    response.delete_cookie("speak_csrf", path="/")
    return {"status": "signed_out"}


@app.get("/api/me")
def me(user: User = Depends(current_user), db: Session = Depends(db_session)) -> dict[str, object]:
    children = db.scalars(select(ChildProfile).where(ChildProfile.user_id == user.id).order_by(ChildProfile.created_at.desc())).all()
    records = db.scalars(select(AssessmentRecord).join(ChildProfile).where(ChildProfile.user_id == user.id).order_by(AssessmentRecord.created_at.desc()).limit(20)).all()
    reports = db.scalars(select(SpeechReport).join(ChildProfile).where(ChildProfile.user_id == user.id).order_by(SpeechReport.created_at.desc()).limit(20)).all()
    return {"user": {"id": user.id, "email": user.email, "display_name": user.display_name}, "children": [serialize_child(child) for child in children], "assessments": [serialize_assessment(record) for record in records], "reports": [{"id": record.id, "child_id": record.child_id, "created_at": record.created_at.isoformat(), "data": json.loads(record.report_json)} for record in reports], "audio_storage": "disabled"}


@app.post("/api/children/{child_id}/reports", dependencies=[Depends(require_csrf)])
def save_speech_report(child_id: str, payload: SpeechReportPayload, user: User = Depends(current_user), db: Session = Depends(db_session)) -> dict[str, object]:
    child = db.scalar(select(ChildProfile).where(ChildProfile.id == child_id, ChildProfile.user_id == user.id))
    if not child:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Child profile not found.")
    if not child.guardian_confirmed or not payload.guardian_consented:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Guardian consent is required to save this report.")
    report = SpeechReport(id=str(uuid4()), child_id=child.id, report_json=payload.model_dump_json(exclude={"guardian_consented"}))
    db.add(report)
    db.commit()
    return {"id": report.id, "child_id": child.id}


@app.post("/api/children", dependencies=[Depends(require_csrf)])
def create_child(payload: ChildPayload, user: User = Depends(current_user), db: Session = Depends(db_session)) -> dict[str, object]:
    if not payload.guardian_confirmed:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Guardian confirmation is required before creating a child profile.")
    child = ChildProfile(
        id=str(uuid4()),
        user_id=user.id,
        nickname=nonempty(payload.nickname, "Preferred name or nickname"),
        age_band=payload.age_band,
        preferred_language=nonempty(payload.preferred_language, "Language"),
        guardian_confirmed=True,
    )
    db.add(child)
    db.commit()
    db.refresh(child)
    return {"child": serialize_child(child)}


@app.delete("/api/children/{child_id}", dependencies=[Depends(require_csrf)])
def delete_child(child_id: str, user: User = Depends(current_user), db: Session = Depends(db_session)) -> Response:
    child = db.scalar(select(ChildProfile).where(ChildProfile.id == child_id, ChildProfile.user_id == user.id))
    if not child:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Child profile not found.")
    db.delete(child)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.post("/api/children/{child_id}/assessments", dependencies=[Depends(require_csrf)])
def create_assessment(child_id: str, payload: AssessmentPayload, user: User = Depends(current_user), db: Session = Depends(db_session)) -> dict[str, object]:
    child = db.scalar(select(ChildProfile).where(ChildProfile.id == child_id, ChildProfile.user_id == user.id))
    if not child:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Child profile not found.")
    record = AssessmentRecord(id=str(uuid4()), child_id=child.id, task=payload.task, note=payload.note.strip())
    db.add(record)
    db.commit()
    db.refresh(record)
    return {"assessment": serialize_assessment(record)}


@app.delete("/api/account", dependencies=[Depends(require_csrf)])
def delete_account(payload: DeleteAccountPayload, response: Response, user: User = Depends(current_user), db: Session = Depends(db_session)) -> Response:
    """Erase an authenticated guardian's preview account and related workspace data."""
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Password was not recognised. Your account was not deleted.")
    for receipt in db.scalars(select(ConsentReceipt).where(ConsentReceipt.user_id == user.id)).all():
        db.delete(receipt)
    db.delete(user)
    db.commit()
    response.delete_cookie("speak_session", path="/")
    response.delete_cookie("speak_csrf", path="/")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


def static_file(filename: str, media_type: str) -> FileResponse:
    return FileResponse(ROOT / filename, media_type=media_type)


@app.get("/")
def homepage() -> FileResponse:
    return static_file("index.html", "text/html")


@app.get("/styles.css")
def stylesheet() -> FileResponse:
    return static_file("styles.css", "text/css")


@app.get("/record.css")
def recording_stylesheet() -> FileResponse:
    return static_file("record.css", "text/css")


@app.get("/app.js")
def scripts() -> FileResponse:
    return static_file("app.js", "text/javascript")


@app.get("/audio-analysis.js")
def audio_analysis_script() -> FileResponse:
    return static_file("audio-analysis.js", "text/javascript")


@app.get("/research/COMPETITIVE_RESEARCH.md")
def research_brief() -> FileResponse:
    return static_file("research/COMPETITIVE_RESEARCH.md", "text/markdown")


@app.exception_handler(HTTPException)
async def handled_http_error(_: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
