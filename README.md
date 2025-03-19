# Deliberation Platform

A modern web application for facilitating structured deliberation and decision-making processes.

## Features

- **User Management**: Secure authentication and authorization
- **Deliberation Creation**: Create and manage deliberation sessions
- **Module System**: Flexible module-based deliberation structure
- **Real-time Updates**: Live updates during deliberation sessions
- **Analytics Dashboard**: Comprehensive results visualization
- **Responsive Design**: Mobile-friendly interface
- **Multi-language Support**: Internationalization ready

## Tech Stack

- **Frontend**: React, TypeScript, Material-UI
- **Backend**: FastAPI, PostgreSQL
- **Authentication**: JWT
- **Caching**: Redis
- **Deployment**: Docker, Docker Compose
- **Monitoring**: Prometheus
- **CI/CD**: GitHub Actions

## Prerequisites

- Docker and Docker Compose
- Git
- Make (optional, for using Makefile commands)

## Quick Start

1. Clone the repository:
```bash
git clone https://github.com/yourusername/deliberation-platform.git
cd deliberation-platform
```

2. Set up environment variables:
```bash
# Copy example environment files
cp .env.example .env
cp frontend/.env.example frontend/.env
cp backend/.env.example backend/.env

# Edit the .env files with your configuration
# Replace YOUR_SERVER_IP with your server's IP address
```

3. Start the application:
```bash
docker-compose up -d
```

4. Initialize the database:
```bash
# Run database migrations
docker-compose exec backend alembic upgrade head

# Create initial admin user
docker-compose exec backend python -c "from app.core.init_db import init_db; from app.core.database import SessionLocal; init_db(SessionLocal())"
```

5. Access the application:
- Frontend: http://YOUR_SERVER_IP:3000
- Backend API: http://YOUR_SERVER_IP:8000
- API Documentation: http://YOUR_SERVER_IP:8000/docs

## Development Setup

1. Install dependencies:
```bash
# Frontend
cd frontend
npm install

# Backend
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: .\venv\Scripts\activate
pip install -r requirements.txt
```

2. Start development servers:
```bash
# Frontend (in frontend directory)
npm start

# Backend (in backend directory)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Deployment Guide

### Server Requirements

- Ubuntu 22.04 LTS or later
- Minimum 2GB RAM
- 20GB SSD storage
- Public IP address
- Domain name (optional)

### Deployment Steps

1. **Server Setup**:
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker and Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

2. **Application Setup**:
```bash
# Clone repository
git clone https://github.com/yourusername/deliberation-platform.git
cd deliberation-platform

# Set up environment
cp .env.example .env
# Edit .env with your configuration
```

3. **Database Setup**:
```bash
# Create database directory
sudo mkdir -p /var/lib/postgresql/data

# Set permissions
sudo chown -R 999:999 /var/lib/postgresql/data
```

4. **SSL Setup** (Optional):
```bash
# Create SSL directory
sudo mkdir -p /etc/nginx/ssl

# Generate self-signed certificate
sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout /etc/nginx/ssl/key.pem \
  -out /etc/nginx/ssl/cert.pem
```

5. **Start Application**:
```bash
# Build and start containers
docker-compose up -d --build

# Run database migrations
docker-compose exec backend alembic upgrade head

# Create initial admin user
docker-compose exec backend python -c "from app.core.init_db import init_db; from app.core.database import SessionLocal; init_db(SessionLocal())"
```

### Post-Deployment Tasks

1. **Verify Installation**:
```bash
# Check container status
docker-compose ps

# Check logs
docker-compose logs -f

# Test API
curl http://YOUR_SERVER_IP:8000/api/health
```

2. **Configure Firewall**:
```bash
# Allow required ports
sudo ufw allow 3000  # Frontend
sudo ufw allow 8000  # Backend
sudo ufw allow 80    # HTTP (if using Nginx)
sudo ufw allow 443   # HTTPS (if using SSL)
```

3. **Set Up Monitoring**:
```bash
# Access Prometheus metrics
curl http://YOUR_SERVER_IP:8000/metrics
```

4. **Configure Backups**:
```bash
# Create backup directory
sudo mkdir -p /var/backups/deliberation
sudo chown -R $USER:$USER /var/backups/deliberation

# Test backup script
./scripts/backup-db.sh
```

## Maintenance

### Database Backups

```bash
# Manual backup
./scripts/backup-db.sh

# Restore from backup
./scripts/restore-db.sh /path/to/backup.sql
```

### Logs

```bash
# View all logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Updates

```bash
# Pull latest changes
git pull

# Rebuild and restart containers
docker-compose up -d --build
```

## Troubleshooting

### Common Issues

1. **Database Connection Issues**:
   - Check database credentials in .env
   - Verify database container is running
   - Check database logs: `docker-compose logs db`

2. **API Connection Issues**:
   - Verify CORS settings in backend/.env
   - Check API logs: `docker-compose logs backend`
   - Ensure ports are open in firewall

3. **Frontend Issues**:
   - Clear browser cache
   - Check frontend logs: `docker-compose logs frontend`
   - Verify API_BASE_URL in frontend/.env

### Health Checks

```bash
# API health check
curl http://YOUR_SERVER_IP:8000/api/health

# Database connection
docker-compose exec db psql -U deliberation_user -d deliberation_platform -c "\l"

# Redis connection
docker-compose exec cache redis-cli ping
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.