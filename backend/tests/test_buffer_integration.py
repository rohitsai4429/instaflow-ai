import unittest
from datetime import datetime, timedelta, timezone
import hashlib
from urllib.parse import parse_qs, urlparse
from unittest.mock import AsyncMock, patch

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import auth
from app.buffer_integration import _decrypted, _encrypted
from app.database import Base, get_db
from app.main import app
from app.models import BufferConnection, BufferOAuthState, User


class BufferIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.test_session = sessionmaker(bind=self.engine)

        def override_get_db():
            db = self.test_session()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.fernet_key = Fernet.generate_key().decode("ascii")
        self.settings_patch = patch.multiple(
            auth.settings,
            owner_email="owner@example.com",
            owner_password="a-strong-owner-password",
            jwt_secret="test-buffer-jwt-secret-32-bytes-minimum",
            demo_access_enabled=False,
            frontend_url="https://instaflow.example",
            buffer_client_id="buffer-client-id",
            buffer_client_secret="buffer-client-secret",
            buffer_redirect_uri="https://api.example.com/api/integrations/buffer/oauth/callback",
            buffer_token_encryption_key=self.fernet_key,
            buffer_scopes="account:read posts:read posts:write assets:read assets:write offline_access",
        )
        self.settings_patch.start()
        db = self.test_session()
        self.user = User(
            name="Owner",
            email="owner@example.com",
            password_hash=auth.hash_password("a-strong-owner-password"),
        )
        db.add(self.user)
        db.commit()
        db.refresh(self.user)
        self.token = auth.create_token(self.user.id)
        db.close()
        self.headers = {"Authorization": f"Bearer {self.token}"}
        self.client = TestClient(app, follow_redirects=False)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.settings_patch.stop()
        self.engine.dispose()

    def test_oauth_start_uses_pkce_and_stores_only_hashed_state(self):
        response = self.client.post("/api/integrations/buffer/oauth/start", headers=self.headers)

        self.assertEqual(response.status_code, 200)
        query = parse_qs(urlparse(response.json()["authorization_url"]).query)
        self.assertEqual(query["client_id"], ["buffer-client-id"])
        self.assertEqual(query["redirect_uri"], [auth.settings.buffer_redirect_uri])
        self.assertEqual(query["code_challenge_method"], ["S256"])
        self.assertEqual(query["response_type"], ["code"])
        state_hash = hashlib.sha256(query["state"][0].encode()).hexdigest()
        db = self.test_session()
        try:
            saved_state = db.query(BufferOAuthState).filter_by(state_hash=state_hash).one()
            self.assertNotEqual(saved_state.code_verifier_encrypted, "")
            self.assertNotEqual(saved_state.state_hash, query["state"][0])
        finally:
            db.close()

    def test_oauth_callback_exchanges_code_and_saves_encrypted_tokens(self):
        start = self.client.post("/api/integrations/buffer/oauth/start", headers=self.headers)
        state = parse_qs(urlparse(start.json()["authorization_url"]).query)["state"][0]
        token_response = {
            "access_token": "plain-access-token",
            "refresh_token": "plain-refresh-token",
            "expires_in": 3600,
            "scope": "account:read posts:write offline_access",
        }
        with patch("app.buffer_integration._exchange_token", new=AsyncMock(return_value=token_response)), patch(
            "app.buffer_integration._graphql",
            new=AsyncMock(return_value={"account": {"id": "buffer-account-1", "email": "owner@buffer.test"}}),
        ) as graphql:
            callback = self.client.get(
                "/api/integrations/buffer/oauth/callback",
                params={"state": state, "code": "authorization-code"},
            )

        self.assertEqual(callback.status_code, 303)
        self.assertIn("buffer=connected", callback.headers["location"])
        self.assertEqual(graphql.await_count, 1)
        db = self.test_session()
        try:
            connection = db.query(BufferConnection).filter_by(user_id=self.user.id).one()
            self.assertEqual(connection.buffer_account_id, "buffer-account-1")
            self.assertNotEqual(connection.access_token_encrypted, "plain-access-token")
            self.assertNotEqual(connection.refresh_token_encrypted, "plain-refresh-token")
            self.assertEqual(_decrypted(connection.access_token_encrypted), "plain-access-token")
        finally:
            db.close()

    def test_invalid_oauth_state_is_rejected(self):
        response = self.client.get(
            "/api/integrations/buffer/oauth/callback",
            params={"state": "not-a-valid-state", "code": "authorization-code"},
        )

        self.assertEqual(response.status_code, 400)

    def test_buffer_integration_is_disabled_without_owner_authentication(self):
        with patch.object(auth.settings, "owner_email", None), patch.object(
            auth.settings, "demo_access_enabled", True
        ):
            start = self.client.post("/api/integrations/buffer/oauth/start")
            status = self.client.get("/api/integrations/buffer/status")

        self.assertEqual(start.status_code, 503)
        self.assertTrue(status.json()["disabled"])

    def test_scheduling_requires_future_time_and_uses_buffer_api(self):
        db = self.test_session()
        db.add(BufferConnection(
            user_id=self.user.id,
            buffer_account_id="buffer-account-1",
            account_email="owner@buffer.test",
            access_token_encrypted=_encrypted("access-token"),
            refresh_token_encrypted=_encrypted("refresh-token"),
        ))
        db.commit()
        db.close()

        future = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        result = {
            "createPost": {
                "__typename": "PostActionSuccess",
                "post": {"id": "buffer-post-1", "text": "Test post", "dueAt": future},
            }
        }
        with patch("app.buffer_integration._access_token", new=AsyncMock(return_value="access-token")), patch(
            "app.buffer_integration._graphql",
            new=AsyncMock(return_value=result),
        ) as graphql:
            response = self.client.post(
                "/api/integrations/buffer/posts",
                headers=self.headers,
                json={
                    "channel_id": "instagram-channel-1",
                    "text": "Test post",
                    "due_at": future,
                    "media_url": "https://cdn.example.com/image.jpg",
                    "media_type": "image",
                },
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["id"], "buffer-post-1")
        self.assertEqual(graphql.await_count, 1)


if __name__ == "__main__":
    unittest.main()
