# TaskCloud — Cloud Task Manager

A **production-style microservices** task management application built for real-world cloud deployment.

> Built with FastAPI · PostgreSQL · Docker · NGINX · AWS EC2

---

## Architecture

```
User Browser
     │
     ▼
┌─────────────┐
│    NGINX    │  :80 (public)
│  (Gateway)  │
└──────┬──────┘
       │
  ┌────┴────┐
  │         │
  ▼         ▼
┌──────┐  ┌──────┐
│ Auth │  │ Task │   FastAPI services (internal)
│ :8001│  │ :8002│
└──┬───┘  └──┬───┘
   │          │
   └────┬─────┘
        ▼
   ┌─────────┐
   │PostgreSQL│  (authdb + taskdb)
   └─────────┘

Frontend served by nginx:alpine (internal)
```

### Services

| Service | Port | Description |
|---|---|---|
| `nginx` | 80 | Reverse proxy & public gateway |
| `auth-service` | 8001 | User registration, login, JWT issuance |
| `task-service` | 8002 | Task CRUD (JWT protected) |
| `frontend` | — | Static HTML/CSS/JS SPA |
| `postgres` | 5432 | Single DB server, two databases |

---

## API Endpoints

### Auth Service — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/auth/health` | No | Health check |
| POST | `/api/auth/register` | No | Register a new user |
| POST | `/api/auth/login` | No | Login, returns JWT token |

**Register body:**
```json
{ "username": "johndoe", "email": "john@example.com", "password": "mypassword" }
```

**Login body:**
```json
{ "email": "john@example.com", "password": "mypassword" }
```

**Login response:**
```json
{ "access_token": "<JWT>", "token_type": "bearer" }
```

---

### Task Service — `/api/tasks`

All task routes require:
```
Authorization: Bearer <JWT token>
```

| Method | Path | Description |
|---|---|---|
| GET | `/api/tasks/health` | Health check |
| GET | `/api/tasks` | List all tasks (supports `?completed=true/false`) |
| POST | `/api/tasks` | Create a new task |
| GET | `/api/tasks/{id}` | Get a single task |
| PUT | `/api/tasks/{id}` | Update a task |
| DELETE | `/api/tasks/{id}` | Delete a task |

**Create task body:**
```json
{ "title": "Buy groceries", "description": "Milk, eggs, bread" }
```

**Update task body (all fields optional):**
```json
{ "title": "Updated title", "completed": true }
```

---

## Local Setup (Docker)

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/install/)

### Steps

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/cloud-task-manager.git
cd cloud-task-manager

# 2. The .env file is already included with generated secrets
#    (change passwords before production use)

# 3. Build and start all services
docker-compose up -d --build

# 4. Open in browser
open http://localhost
```

That's it! The app will be available at **http://localhost**.

### Verify services are running
```bash
docker-compose ps
```

### View logs
```bash
docker-compose logs -f
```

### Stop everything
```bash
docker-compose down
```

---

## Running Tests

### Auth Service Tests
```bash
cd services/auth-service
pip install -r requirements.txt
pytest tests/ -v
```

### Task Service Tests
```bash
cd services/task-service
pip install -r requirements.txt
pytest tests/ -v
```

---

## Project Structure

```
cloud-task-manager/
├── services/
│   ├── auth-service/          # FastAPI — user auth & JWT
│   │   ├── main.py
│   │   ├── models.py          # SQLAlchemy User model
│   │   ├── schemas.py         # Pydantic schemas
│   │   ├── auth_utils.py      # bcrypt + JWT helpers
│   │   ├── database.py        # DB engine & session
│   │   ├── requirements.txt
│   │   ├── Dockerfile
│   │   └── tests/
│   └── task-service/          # FastAPI — task CRUD
│       ├── main.py
│       ├── models.py          # SQLAlchemy Task model
│       ├── schemas.py
│       ├── auth_middleware.py  # JWT verification
│       ├── database.py
│       ├── requirements.txt
│       ├── Dockerfile
│       └── tests/
├── frontend/                  # Plain HTML/CSS/JS SPA
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── Dockerfile
├── nginx/
│   └── nginx.conf             # Reverse proxy config
├── postgres/
│   └── init.sql               # Creates authdb + taskdb
├── docker-compose.yml
├── .env                       # Secrets (do not commit!)
├── README.md
└── deploy/
    ├── deploy.sh              # EC2 bootstrap script
    └── aws-setup.md           # Full AWS deployment guide
```

---

## AWS Deployment (Summary)

See **[deploy/aws-setup.md](deploy/aws-setup.md)** for the full step-by-step guide.

Quick summary:
1. Create AWS account at [aws.amazon.com](https://aws.amazon.com)
2. Launch a **t2.micro Ubuntu EC2** instance (free tier)
3. Configure security group: open ports **22** and **80**
4. SSH in: `ssh -i ctm-key.pem ubuntu@<public-ip>`
5. Run `deploy/deploy.sh` to install Docker and start the app
6. Visit `http://<public-ip>` in your browser

---

## Security Notes

- Passwords are hashed with **bcrypt** — never stored in plain text
- All task routes are protected with **JWT** — users only see their own tasks
- Secrets live in `.env` — **never commit this file to git**
- Add `.env` to your `.gitignore` before pushing to GitHub

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11, FastAPI, SQLAlchemy |
| Auth | bcrypt (passlib), JWT (python-jose) |
| Database | PostgreSQL 15 |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Proxy | NGINX (Alpine) |
| Container | Docker, Docker Compose |
| Cloud | AWS EC2 (Ubuntu 22.04) |
