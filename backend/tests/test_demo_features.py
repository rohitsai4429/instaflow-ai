import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import auth
from app.ai.gemini import GeneratedContent
from app.database import Base, get_db
from app.main import app


class DemoFeatureApiTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        test_session = sessionmaker(bind=self.engine)

        def override_get_db():
            db = test_session()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.demo_access_patch = patch.object(auth.settings, "demo_access_enabled", True)
        self.demo_access_patch.start()
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.demo_access_patch.stop()
        self.engine.dispose()

    def test_workspace_seeds_more_than_ten_customers_and_leads(self):
        conversations = self.client.get("/api/conversations")
        leads = self.client.get("/api/leads")
        comments = self.client.get("/api/comments")

        self.assertEqual(conversations.status_code, 200)
        self.assertEqual(leads.status_code, 200)
        self.assertEqual(comments.status_code, 200)
        self.assertGreaterEqual(len(conversations.json()), 10)
        self.assertGreaterEqual(len(leads.json()), 10)
        self.assertGreaterEqual(len(comments.json()), 10)

    def test_dashboard_date_ranges_return_different_seeded_activity(self):
        last_week = self.client.get("/api/dashboard?days=7").json()
        last_fifteen_days = self.client.get("/api/dashboard?days=15").json()
        last_year = self.client.get("/api/dashboard?days=365").json()

        self.assertLess(last_week["posts"], last_fifteen_days["posts"])
        self.assertLess(last_fifteen_days["posts"], last_year["posts"])
        self.assertTrue(all("reach" in item and "posts" in item for item in last_year["post_performance"]))
        self.assertTrue(any(post["media_url"] for post in self.client.get("/api/posts").json()))

    def test_inbox_conversation_status_can_be_closed_and_reopened(self):
        conversation = self.client.get("/api/conversations").json()[0]

        closed = self.client.patch(f"/api/conversations/{conversation['id']}", json={"status": "closed"})
        reopened = self.client.patch(f"/api/conversations/{conversation['id']}", json={"status": "open"})
        invalid = self.client.patch(f"/api/conversations/{conversation['id']}", json={"status": "archived"})

        self.assertEqual(closed.json()["status"], "closed")
        self.assertEqual(reopened.json()["status"], "open")
        self.assertEqual(invalid.status_code, 422)

    def test_scheduled_post_is_returned_for_calendar(self):
        account = self.client.get("/api/accounts").json()[0]
        scheduled_at = datetime.now(timezone.utc) + timedelta(days=3)
        response = self.client.post("/api/posts", json={
            "account_id": account["id"],
            "caption": "A scheduled calendar post",
            "status": "scheduled",
            "scheduled_at": scheduled_at.isoformat(),
        })

        self.assertEqual(response.status_code, 200)
        calendar_posts = self.client.get("/api/posts").json()
        saved = next(post for post in calendar_posts if post["caption"] == "A scheduled calendar post")
        self.assertEqual(saved["status"], "scheduled")
        self.assertIsNotNone(saved["scheduled_at"])

    def test_comment_triage_classifies_and_marks_demo_replies(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = GeneratedContent("Demo response", "demo", False, True)
            response = self.client.post("/api/automation/process-comments")

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertGreater(data["positive"], 0)
        self.assertGreater(data["neutral"], 0)
        self.assertGreater(data["negative"], 0)
        self.assertTrue(any(comment["workflow_status"] == "needs_review" for comment in data["comments"]))
        self.assertTrue(any(comment["workflow_status"] == "draft_ready" for comment in data["comments"]))
        generate.assert_awaited_once()

    def test_local_quality_check_flags_missing_internship_details(self):
        posts = self.client.get("/api/posts").json()
        post_id = posts[0]["id"]
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = GeneratedContent("Demo response", "demo", False, True)
            response = self.client.post(
                f"/api/posts/{post_id}/quality",
                json={"post_context": "We are hiring an AI/ML intern. Apply by email."},
            )

        self.assertEqual(response.status_code, 200)
        missing = response.json()["missing_information"]
        self.assertIn("Stipend or salary details", missing)
        self.assertIn("Internship or role duration", missing)
        self.assertTrue(response.json()["demo"])

    def test_quality_check_accepts_unsaved_caption_and_context(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = GeneratedContent("", "local-demo", False, True)
            response = self.client.post(
                "/api/quality",
                json={
                    "caption": "A new collection for slow mornings. #StyleNotes",
                    "post_context": "The photo shows the new collection; customers asked about sizes.",
                },
            )
        missing_caption = self.client.post("/api/quality", json={"post_context": "Context only"})

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["demo"])
        self.assertIn("caption_relevance", response.json())
        self.assertEqual(missing_caption.status_code, 422)

    def test_assistant_returns_workspace_aware_demo_guidance(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = GeneratedContent("Demo response", "demo", False, True)
            response = self.client.post(
                "/api/ai/generate",
                json={
                    "generation_type": "assistant",
                    "question": "How can I improve my hiring post?",
                    "niche": "software",
                    "audience": "engineering interns",
                },
            )

        self.assertEqual(response.status_code, 200)
        self.assertIn("software", response.json()["result"])
        self.assertIn("engineering interns", response.json()["result"])
        self.assertIn("saved posts", response.json()["result"])


if __name__ == "__main__":
    unittest.main()
