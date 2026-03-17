# ☁️ AWS Deployment Guide — TaskCloud

This guide walks you through deploying **TaskCloud** on an AWS EC2 instance, step by step.

---

## Step 1 — Create an AWS Account ⚠️ MANUAL STEP

> **You must do this yourself before proceeding. Nothing below can be automated until you have an account.**

1. Go to [https://aws.amazon.com](https://aws.amazon.com) and click **"Create an AWS Account"**
2. Enter your email address and choose an account name
3. Fill in your **contact information**
4. Add a **credit/debit card** (required even for the free tier — you won't be charged for t2.micro)
5. Complete **phone verification**
6. Choose the **Free** support plan
7. Log in to the [AWS Console](https://console.aws.amazon.com)

Once you are inside the AWS Console, proceed to Step 2.

---

## Step 2 — Launch an EC2 Instance ⚠️ MANUAL STEP IN AWS CONSOLE

1. In the AWS Console, search for **EC2** and open it
2. Click **"Launch Instance"**
3. Configure as follows:

| Setting | Value |
|---|---|
| Name | `cloud-task-manager` |
| AMI | **Ubuntu Server 22.04 LTS** (Free tier eligible) |
| Instance type | **t2.micro** (Free tier eligible) |
| Key pair | Click **"Create new key pair"** → name it `ctm-key` → download `ctm-key.pem` |

4. Under **Network settings → Security Group**, create a new security group with these **Inbound Rules**:

| Type | Port | Source |
|---|---|---|
| SSH | 22 | My IP (or 0.0.0.0/0 for testing) |
| HTTP | 80 | 0.0.0.0/0 |

5. Leave storage at default (8 GB is fine)
6. Click **"Launch Instance"**
7. Wait ~1 minute for the instance state to show **"Running"**
8. Note down the **Public IPv4 address** of your instance

> **⚠️ Keep `ctm-key.pem` safe. You cannot download it again.**

---

## Step 3 — Connect to Your Server via SSH

On your local machine, open a terminal:

```bash
# Fix permissions on your key file (required)
chmod 400 /path/to/ctm-key.pem

# SSH into your EC2 instance
ssh -i /path/to/ctm-key.pem ubuntu@<YOUR-EC2-PUBLIC-IP>
```

Replace `<YOUR-EC2-PUBLIC-IP>` with the actual IP from Step 2.

You should see a Ubuntu welcome banner — you are now inside the server.

---

## Step 4 — Set Up the Server

Once inside the EC2 instance, you have two options:

### Option A — Automated (recommended)

```bash
# Download and run the deploy script
curl -fsSL https://raw.githubusercontent.com/YOUR_USERNAME/cloud-task-manager/main/deploy/deploy.sh | bash
```

> **Edit the `REPO_URL` inside the script first** to match your GitHub repository.

### Option B — Manual

```bash
# 1. Update packages
sudo apt-get update -y

# 2. Install Docker
sudo apt-get install -y docker.io
sudo systemctl enable docker
sudo systemctl start docker
sudo usermod -aG docker $USER
newgrp docker

# 3. Install Docker Compose
sudo curl -SL https://github.com/docker/compose/releases/download/v2.27.0/docker-compose-linux-x86_64 \
  -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 4. Clone the project
git clone https://github.com/YOUR_USERNAME/cloud-task-manager.git
cd cloud-task-manager
```

---

## Step 5 — Upload Your .env File

Your `.env` file contains secrets and should **not be committed to git**. Upload it separately:

```bash
# Run this on your LOCAL machine (not the server)
scp -i /path/to/ctm-key.pem .env ubuntu@<YOUR-EC2-PUBLIC-IP>:~/cloud-task-manager/.env
```

---

## Step 6 — Start the Application

Inside the EC2 instance, inside the `cloud-task-manager` directory:

```bash
docker-compose up -d --build
```

This will:
- Build all Docker images
- Start PostgreSQL, auth-service, task-service, frontend, and NGINX
- Run everything in the background (`-d` flag)

Check that all containers are running:

```bash
docker-compose ps
```

All services should show status **Up**.

---

## Step 7 — Access the App 🎉

Open your browser and go to:

```
http://<YOUR-EC2-PUBLIC-IP>
```

You should see the **TaskCloud** login page.

---

## Useful Commands (on the server)

```bash
# View running containers
docker-compose ps

# View logs for all services
docker-compose logs -f

# View logs for a specific service
docker-compose logs -f auth-service
docker-compose logs -f task-service

# Restart all services
docker-compose restart

# Stop everything
docker-compose down

# Stop and remove all data (including database)
docker-compose down -v
```

---

## Troubleshooting

| Problem | Solution |
|---|---|
| Can't SSH to server | Check security group allows port 22 from your IP |
| App not loading in browser | Check security group allows port 80; check `docker-compose ps` |
| Database connection errors | Wait 30 seconds then `docker-compose restart auth-service task-service` |
| Permission denied on .pem | Run `chmod 400 ctm-key.pem` |
