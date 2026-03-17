import pytest
import sys, os

os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-unit-tests"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from jose import jwt
from datetime import datetime, timedelta

from main import app
from database import get_db, Base

TEST_DB_URL = "sqlite:///./test_tasks.db"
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


def make_token(user_id: int = 1) -> str:
    payload = {
        "sub": str(user_id),
        "email": "test@example.com",
        "exp": datetime.utcnow() + timedelta(hours=24),
    }
    return jwt.encode(payload, "test-secret-key-for-unit-tests", algorithm="HS256")


AUTH = {"Authorization": f"Bearer {make_token()}"}


class TestTaskEndpoints:
    def test_health(self):
        r = client.get("/api/tasks/health")
        assert r.status_code == 200

    def test_unauthorized(self):
        r = client.get("/api/tasks")
        assert r.status_code == 401

    def test_create_task(self):
        r = client.post("/api/tasks", json={"title": "Buy groceries"}, headers=AUTH)
        assert r.status_code == 201
        assert r.json()["title"] == "Buy groceries"
        assert r.json()["completed"] is False

    def test_list_tasks(self):
        r = client.get("/api/tasks", headers=AUTH)
        assert r.status_code == 200
        assert "tasks" in r.json()

    def test_get_task_by_id(self):
        created = client.post("/api/tasks", json={"title": "Read a book"}, headers=AUTH).json()
        r = client.get(f"/api/tasks/{created['id']}", headers=AUTH)
        assert r.status_code == 200
        assert r.json()["title"] == "Read a book"

    def test_update_task(self):
        created = client.post("/api/tasks", json={"title": "Old title"}, headers=AUTH).json()
        r = client.put(f"/api/tasks/{created['id']}", json={"title": "New title", "completed": True}, headers=AUTH)
        assert r.status_code == 200
        assert r.json()["title"] == "New title"
        assert r.json()["completed"] is True

    def test_delete_task(self):
        created = client.post("/api/tasks", json={"title": "Delete me"}, headers=AUTH).json()
        r = client.delete(f"/api/tasks/{created['id']}", headers=AUTH)
        assert r.status_code == 204
        r2 = client.get(f"/api/tasks/{created['id']}", headers=AUTH)
        assert r2.status_code == 404

    def test_task_not_found(self):
        r = client.get("/api/tasks/99999", headers=AUTH)
        assert r.status_code == 404
