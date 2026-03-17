import pytest
import sys, os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from main import app
from database import get_db, Base

TEST_DB_URL = "sqlite:///./test_auth.db"
engine_test = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)
Base.metadata.create_all(bind=engine_test)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


class TestAuthEndpoints:
    def test_health(self):
        r = client.get("/api/auth/health")
        assert r.status_code == 200
        assert r.json()["status"] == "healthy"

    def test_register_success(self):
        r = client.post("/api/auth/register", json={
            "username": "alice",
            "email": "alice@example.com",
            "password": "secure123",
        })
        assert r.status_code == 201
        data = r.json()
        assert data["email"] == "alice@example.com"
        assert "id" in data

    def test_register_duplicate_email(self):
        client.post("/api/auth/register", json={
            "username": "bob", "email": "dup@example.com", "password": "pass123"
        })
        r = client.post("/api/auth/register", json={
            "username": "bob2", "email": "dup@example.com", "password": "pass456"
        })
        assert r.status_code == 400

    def test_register_short_password(self):
        r = client.post("/api/auth/register", json={
            "username": "charlie", "email": "c@c.com", "password": "abc"
        })
        assert r.status_code == 422

    def test_login_success(self):
        client.post("/api/auth/register", json={
            "username": "dave", "email": "dave@example.com", "password": "davepass"
        })
        r = client.post("/api/auth/login", json={
            "email": "dave@example.com", "password": "davepass"
        })
        assert r.status_code == 200
        assert "access_token" in r.json()

    def test_login_wrong_password(self):
        r = client.post("/api/auth/login", json={
            "email": "nonexistent@example.com", "password": "wrong"
        })
        assert r.status_code == 401
