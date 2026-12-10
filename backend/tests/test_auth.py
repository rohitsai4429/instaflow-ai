import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import auth
from app.database import Base, get_db
from app.main import app
from app.models import InstagramAccount, User


class DemoAccessTests(unittest.TestCase):
    def test_anonymous_access_is_disabled_by_default(self):
        with patch.object(auth.settings, "demo_access_enabled", False):
            with self.assertRaises(HTTPException) as raised:
                auth.get_current_user(credentials=None, db=MagicMock())

        self.assertEqual(raised.exception.status_code, 401)

    def test_anonymous_access_returns_the_seeded_demo_user_when_enabled(self):
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=engine)
        db = sessionmaker(bind=engine)()
        try:
            with patch.object(auth.settings, "demo_access_enabled", True):
                user = auth.get_current_user(credentials=None, db=db)

            self.assertIsInstance(user, User)
            self.assertEqual(user.email, auth.DEMO_USER_EMAIL)
            self.assertEqual(db.query(InstagramAccount).filter_by(user_id=user.id).count(), 1)
        finally:
            db.close()
            engine.dispose()

    def test_dashboard_returns_demo_data_without_a_jwt_when_enabled(self):
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=engine)
        test_session = sessionmaker(bind=engine)

        def override_get_db():
            db = test_session()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        try:
            with patch.object(auth.settings, "demo_access_enabled", True):
                response = TestClient(app).get("/api/dashboard")
        finally:
            app.dependency_overrides.clear()
            engine.dispose()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["accounts"], 1)
        self.assertTrue(response.json()["demo"])


class OwnerLoginTests(unittest.TestCase):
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
        self.settings_patch = patch.multiple(
            auth.settings,
            owner_email="owner@example.com",
            owner_password="a-strong-owner-password",
            jwt_secret="test-owner-jwt-secret-32-bytes-minimum",
            demo_access_enabled=True,
        )
        self.settings_patch.start()
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.settings_patch.stop()
        self.engine.dispose()

    def test_owner_login_bootstraps_owner_and_disables_public_registration(self):
        registration = self.client.post(
            "/api/auth/register",
            json={"name": "Other", "email": "other@example.com", "password": "password123"},
        )
        login = self.client.post(
            "/api/auth/login",
            json={"email": "owner@example.com", "password": "a-strong-owner-password"},
        )

        self.assertEqual(registration.status_code, 403)
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["email"], "owner@example.com")
        self.assertTrue(login.json()["access_token"])

    def test_non_owner_cannot_sign_in_even_if_registered(self):
        response = self.client.post(
            "/api/auth/login",
            json={"email": "someone@example.com", "password": "password123"},
        )

        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
