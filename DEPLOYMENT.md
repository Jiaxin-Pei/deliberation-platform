# Deliberation Platform Deployment Guide

This guide provides step-by-step instructions for deploying the Deliberation Platform on an Ubuntu server.

## Prerequisites


1. Ubuntu Server (20.04 LTS or newer)
2. Root or sudo access
3. Domain name (optional but recommended)

## 1. Initial Server Setup

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install required system packages
sudo apt install -y \
    python3 \
    python3-pip \
    python3-venv \
    postgresql \
    postgresql-contrib \
    nginx \
    git \
    certbot \
    python3-certbot-nginx \
    ufw

# Configure firewall
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 2. Clone and Configure Project

```bash
# Create project directory
mkdir -p /var/www
cd /var/www

# Clone repository
git clone https://github.com/yourusername/deliberation-platform.git
cd deliberation-platform

# Create Python virtual environment
python3 -m venv venv
source venv/bin/activate

# Install Python dependencies
pip install -r backend/requirements.txt
```

## 3. Database Setup

```bash
# Switch to postgres user
sudo -i -u postgres

# Create database user
createuser --interactive
# Enter name: deliberation_user
# Superuser: n
# Create databases: y
# Create roles: n

# Set password for the user
psql -c "ALTER USER deliberation_user WITH PASSWORD 'your-secure-password';"

# Create database
createdb deliberation_platform -O deliberation_user

# Exit postgres user shell
exit

# Initialize database schema
psql -U deliberation_user -d deliberation_platform -f database.sql

# Run migrations
cd backend
alembic upgrade head
cd ..
```

## 4. Environment Configuration

Create `.env` file in the project root:

```bash
# Database configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=deliberation_platform
DB_USER=deliberation_user
DB_PASSWORD=your-secure-password
DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}

# API configuration
API_HOST=0.0.0.0
API_PORT=8000
SECRET_KEY=your-secure-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Frontend configuration
DOMAIN_NAME=your-domain.com
NODE_ENV=production
```

## 5. Backend Service Setup

Create systemd service file for the backend:

```bash
sudo nano /etc/systemd/system/deliberation-api.service
```

Add the following content:

```ini
[Unit]
Description=Deliberation Platform API
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/deliberation-platform/backend
Environment="PATH=/var/www/deliberation-platform/venv/bin"
EnvironmentFile=/var/www/deliberation-platform/.env
ExecStart=/var/www/deliberation-platform/venv/bin/uvicorn app.main:app --host ${API_HOST} --port ${API_PORT}
Restart=always

[Install]
WantedBy=multi-user.target
```

Enable and start the service:

```bash
sudo systemctl enable deliberation-api
sudo systemctl start deliberation-api
```

## 6. Frontend Build and Setup

```bash
# Install Node.js and npm
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt install -y nodejs

# Install frontend dependencies and build
cd frontend
npm install
npm run build

# Move build files to nginx directory
sudo mkdir -p /var/www/deliberation-platform/frontend/build
sudo mv build/* /var/www/deliberation-platform/frontend/build/
```

## 7. Nginx Configuration

Create Nginx configuration:

```bash
sudo nano /etc/nginx/sites-available/deliberation
```

Add the following content:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /var/www/deliberation-platform/frontend/build;
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/deliberation /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## 8. SSL Configuration

If you have a domain name:

```bash
sudo certbot --nginx -d your-domain.com
```

## 9. Database Backup and Restore

For backup:

```bash
# Create backup directory
sudo mkdir -p /var/backups/deliberation
sudo chown -R postgres:postgres /var/backups/deliberation

# Create backup
pg_dump -U deliberation_user -d deliberation_platform > /var/backups/deliberation/backup_$(date +%Y%m%d).sql
```

For restore:

```bash
psql -U deliberation_user -d deliberation_platform < backup_file.sql
```

## 10. Maintenance and Monitoring

Set up log rotation:

```bash
sudo nano /etc/logrotate.d/deliberation
```

Add:

```
/var/log/deliberation/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data www-data
    sharedscripts
    postrotate
        systemctl reload deliberation-api
    endscript
}
```

## 11. Security Considerations

1. **Update regularly**:
   ```bash
   sudo apt update && sudo apt upgrade -y
   ```

2. **Monitor logs**:
   ```bash
   sudo journalctl -u deliberation-api
   sudo tail -f /var/log/nginx/access.log
   ```

3. **Backup database regularly**:
   ```bash
   # Add to crontab
   0 2 * * * /var/www/deliberation-platform/scripts/backup-db.sh
   ```

## Troubleshooting

1. **Check backend service status**:
   ```bash
   sudo systemctl status deliberation-api
   ```

2. **Check logs**:
   ```bash
   sudo journalctl -u deliberation-api -f
   sudo tail -f /var/log/nginx/error.log
   ```

3. **Test database connection**:
   ```bash
   psql -U deliberation_user -d deliberation_platform -c "\l"
   ```

4. **Check ports**:
   ```bash
   sudo netstat -tulpn | grep -E ':(80|443|8000)'
   ```

## Rollback Procedure

In case of deployment issues:

1. **Stop services**:
   ```bash
   sudo systemctl stop deliberation-api
   ```

2. **Restore database backup**:
   ```bash
   psql -U deliberation_user -d deliberation_platform < /var/backups/deliberation/backup_YYYYMMDD.sql
   ```

3. **Revert code**:
   ```bash
   cd /var/www/deliberation-platform
   git checkout previous-stable-tag
   ```

4. **Restart services**:
   ```bash
   sudo systemctl start deliberation-api
   sudo systemctl restart nginx
   ``` 