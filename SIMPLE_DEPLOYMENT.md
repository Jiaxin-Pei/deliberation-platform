# Simple Deployment Guide for Deliberation Platform

This guide provides simple steps to deploy the Deliberation Platform without Docker on a new server. This guide assumes you already have a domain name set up.

## Server Requirements

- Ubuntu 20.04 or newer
- 2GB RAM (minimum)
- 20GB storage
- Domain name with DNS configured to point to your server

## 1. Initial Server Setup

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install required dependencies
sudo apt install -y \
    python3 \
    python3-pip \
    python3-venv \
    postgresql \
    postgresql-contrib \
    nginx \
    certbot \
    python3-certbot-nginx \
    nodejs \
    npm \
    git

# Set up firewall
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 2. Clone the Repository

```bash
# Create directory and clone the repository
mkdir -p /var/www
cd /var/www
git clone https://github.com/yourusername/deliberation-platform.git
cd deliberation-platform

# Or upload your local files
# Example using rsync:
# rsync -avz --exclude 'node_modules' --exclude 'venv' path/to/local/deliberation-platform/ username@server-ip:/var/www/deliberation-platform/
```

## 3. Set Up the Database

```bash
# Log in as the postgres user
sudo -i -u postgres

# Create database user
createuser --interactive
# Name of role: deliberation_user
# Superuser? (y/n): n
# Allow role to create databases? (y/n): y
# Allow role to create more new roles? (y/n): n

# Set password for the user
psql -c "ALTER USER deliberation_user WITH PASSWORD 'your-secure-password';"

# Exit postgres user shell
exit

# Create and initialize the database
sudo -u postgres psql -c "CREATE DATABASE deliberation_platform;"
sudo -u postgres psql -d deliberation_platform -f database.sql
```

## 4. Set Up Backend

```bash
# Navigate to the backend directory
cd /var/www/deliberation-platform/backend

# Create a virtual environment and activate it
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cat > .env << EOF
DB_HOST=localhost
DB_PORT=5432
DB_NAME=deliberation_platform
DB_USER=deliberation_user
DB_PASSWORD=your-secure-password
DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}

API_HOST=127.0.0.1
API_PORT=8000
SECRET_KEY=$(openssl rand -hex 32)
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
EOF

# Run database migrations
alembic upgrade head
```

## 5. Set Up Backend Service

```bash
# Create a service file for the backend
sudo nano /etc/systemd/system/deliberation-api.service
```

Add this content:

```ini
[Unit]
Description=Deliberation Platform API
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/deliberation-platform/backend
Environment="PATH=/var/www/deliberation-platform/backend/venv/bin"
ExecStart=/var/www/deliberation-platform/backend/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
```

Then set up proper permissions and start the service:

```bash
# Set proper permissions
sudo chown -R www-data:www-data /var/www/deliberation-platform
sudo chmod -R 755 /var/www/deliberation-platform

# Enable and start the service
sudo systemctl daemon-reload
sudo systemctl enable deliberation-api
sudo systemctl start deliberation-api
```

## 6. Set Up Frontend

```bash
# Navigate to the frontend directory
cd /var/www/deliberation-platform/frontend

# Install dependencies
npm install

# Create .env file for the frontend
cat > .env << EOF
REACT_APP_API_URL=https://your-domain.com/api
EOF

# Build the frontend
npm run build
```

## 7. Configure Nginx

```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/deliberation
```

Add this content (replace `your-domain.com` with your domain):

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
    location /api/ {
        proxy_pass http://127.0.0.1:8000/;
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

Enable and test the configuration:

```bash
sudo ln -s /etc/nginx/sites-available/deliberation /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

## 8. Set Up SSL (HTTPS)

```bash
# Install SSL certificate
sudo certbot --nginx -d your-domain.com

# Follow the prompts and select option to redirect HTTP to HTTPS
```

## 9. Verify Deployment

1. Check backend service status:
```bash
sudo systemctl status deliberation-api
```

2. Check the application by visiting your domain in a web browser.

## Updating the Application

```bash
# Navigate to the project directory
cd /var/www/deliberation-platform

# Pull latest changes
git pull

# Update backend
cd backend
source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
sudo systemctl restart deliberation-api

# Update frontend
cd ../frontend
npm install
npm run build
```

## Troubleshooting

1. **If the backend service fails to start:**
```bash
sudo journalctl -u deliberation-api -f
```

2. **If Nginx shows errors:**
```bash
sudo nginx -t
sudo tail -f /var/log/nginx/error.log
```

3. **Database connection issues:**
```bash
sudo -u postgres psql -d deliberation_platform -c "SELECT version();"
```

4. **Reset admin password (if needed):**
```bash
# Connect to PostgreSQL
sudo -u postgres psql -d deliberation_platform

# Reset password (substitute email and new password)
UPDATE users SET hashed_password = crypt('new_password', gen_salt('bf')) WHERE email='admin@example.com';
```

## Backing Up the Database

Create a simple backup script:

```bash
sudo nano /var/www/deliberation-platform/backup-db.sh
```

Add this content:

```bash
#!/bin/bash
BACKUP_DIR="/var/backups/deliberation"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
mkdir -p $BACKUP_DIR
sudo -u postgres pg_dump deliberation_platform > $BACKUP_DIR/deliberation_$TIMESTAMP.sql
```

Make it executable and create a scheduled backup:

```bash
sudo chmod +x /var/www/deliberation-platform/backup-db.sh
sudo crontab -e
```

Add this line to run daily backups at 2 AM:

```
0 2 * * * /var/www/deliberation-platform/backup-db.sh
``` 