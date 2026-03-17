#!/bin/bash
# =============================================================
# TaskCloud — Server Bootstrap Script
# Run this on your Ubuntu EC2 instance after SSH-ing in.
# =============================================================
set -e

echo "=== [1/4] Updating system packages ==="
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg lsb-release git

echo "=== [2/4] Installing Docker ==="
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update -y
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Allow current user to run docker without sudo
sudo usermod -aG docker "$USER"

echo "=== [3/4] Installing Docker Compose (standalone) ==="
COMPOSE_VERSION="v2.27.0"
sudo curl -SL \
  "https://github.com/docker/compose/releases/download/${COMPOSE_VERSION}/docker-compose-linux-x86_64" \
  -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

echo "=== Docker & Compose versions ==="
docker --version
docker-compose --version

echo "=== [4/4] Cloning and starting the project ==="
# ---- EDIT THE LINE BELOW with your actual GitHub repo URL ----
REPO_URL="https://github.com/YOUR_USERNAME/cloud-task-manager.git"
# --------------------------------------------------------------

if [ -d "cloud-task-manager" ]; then
  echo "Directory exists, pulling latest changes…"
  cd cloud-task-manager && git pull
else
  git clone "$REPO_URL"
  cd cloud-task-manager
fi

# Ensure .env exists (copy from template if needed)
if [ ! -f ".env" ]; then
  echo "ERROR: .env file not found. Please upload it to the server."
  exit 1
fi

echo "=== Starting services with Docker Compose ==="
docker-compose up -d --build

echo ""
echo "==================================================="
echo "  ✅  TaskCloud is now running!"
echo "  👉  Open http://$(curl -s ifconfig.me) in your browser"
echo "==================================================="
