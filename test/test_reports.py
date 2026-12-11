"""Offline account isolation and consent checks for saved reports."""
import os
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

database = Path(tempfile.mkdtemp()) / "reports.sqlite"
os.environ["DATABASE_URL"] = f"sqlite:///{database}"
os.environ["JWT_SECRET"] = "offline-test-secret"
from backend.main import Base, app, engine  # noqa: E402


class ReportPrivacyTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.drop_all(engine)
        Base.metadata.create_all(engine)
        self.a = TestClient(app)
        self.b = TestClient(app)
        for client, email in [(self.a, "a@example.test"), (self.b, "b@example.test")]:
            response = client.post("/api/auth/register", json={"email": email, "password": "long-test-password", "display_name": "Guardian", "privacy_consent": True})
            self.assertEqual(response.status_code, 200)
        self.csrf_a = {"X-CSRF-Token": self.a.cookies["speak_csrf"]}
        self.csrf_b = {"X-CSRF-Token": self.b.cookies["speak_csrf"]}
        response = self.a.post("/api/children", headers=self.csrf_a, json={"nickname": "Child", "age_band": "6–7", "preferred_language": "English", "guardian_confirmed": True})
        self.child_id = response.json()["child"]["id"]
        self.report = {"task": "Conversation", "language": "English", "duration_seconds": 12, "active_seconds": 9, "pause_count": 1, "quality": "Usable for a basic acoustic summary", "issues": [], "transcript": "", "guardian_consented": True}

    def test_owner_consent_and_isolation(self):
        route = f"/api/children/{self.child_id}/reports"
        self.assertEqual(self.a.post(route, json=self.report).status_code, 403)
        self.assertEqual(self.b.post(route, headers=self.csrf_b, json=self.report).status_code, 404)
        self.assertEqual(self.a.post(route, headers=self.csrf_a, json={**self.report, "guardian_consented": False}).status_code, 403)
        self.assertEqual(self.a.post(route, headers=self.csrf_a, json=self.report).status_code, 200)
        self.assertEqual(len(self.a.get("/api/me").json()["reports"]), 1)
        self.assertEqual(self.b.get("/api/me").json()["reports"], [])
        self.assertEqual(self.a.delete(f"/api/children/{self.child_id}", headers=self.csrf_a).status_code, 204)
        self.assertEqual(self.a.get("/api/me").json()["reports"], [])


if __name__ == "__main__":
    unittest.main()
