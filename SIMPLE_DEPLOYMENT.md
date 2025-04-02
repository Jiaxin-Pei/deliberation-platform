# Simple Deployment Guide for Deliberation Platform

This guide provides simple steps to deploy the Deliberation Platform without Docker on a new server. This guide includes both domain-based and IP-based deployment options.

## Server Requirements

- Ubuntu 20.04 or newer
- 2GB RAM (minimum)
- 20GB storage
- Domain name or a server with a public IP address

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

# IMPORTANT: For a public-facing server, use 0.0.0.0 instead of 127.0.0.1 to listen on all interfaces
API_HOST=0.0.0.0
API_PORT=8000
SECRET_KEY=$(openssl rand -hex 32)
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
EOF

# Run database migrations
alembic upgrade head
```

## 5. Configure Firewall for Direct Access (IP-based deployment)

If you plan to access your application directly via IP address or hostname without using Nginx as a reverse proxy:

```bash
# Allow access to backend and frontend ports
sudo ufw allow 8000/tcp  # Backend API port
sudo ufw allow 3000/tcp  # Frontend port (if using serve or similar)

# Verify firewall settings
sudo ufw status
```

## 6. Set Up Backend Service

For domain-based deployment with Nginx:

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
# Use 127.0.0.1 if behind Nginx, but 0.0.0.0 if accessing directly via IP
ExecStart=/var/www/deliberation-platform/backend/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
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

## 7. Set Up Frontend

### Domain-based deployment with Nginx:

```bash
# Navigate to the frontend directory
cd /var/www/deliberation-platform/frontend

# Install dependencies
npm install --legacy-peer-deps # Use this flag if you encounter peer dependency issues

# Create .env file for the frontend with domain
cat > .env << EOF
REACT_APP_API_BASE_URL=https://your-domain.com/api
REACT_APP_ENV=production
REACT_APP_VERSION=$npm_package_version
GENERATE_SOURCEMAP=false
EOF

# Build the frontend
npm run build
```

### IP-based deployment (direct access to ports):

```bash
# Navigate to the frontend directory
cd /var/www/deliberation-platform/frontend

# Install dependencies
npm install --legacy-peer-deps # Use this flag if you encounter peer dependency issues

# Create .env file for the frontend with IP address
cat > .env << EOF
REACT_APP_API_BASE_URL=http://your-server-ip:8000
REACT_APP_ENV=production
REACT_APP_VERSION=$npm_package_version
GENERATE_SOURCEMAP=false
EOF

# Build the frontend
npm run build

# Install serve globally to host the frontend (if not already installed)
sudo npm install -g serve

# Serve the frontend (add & to run in background)
serve -s build -l 3000 &
```

## 8. Configure Nginx (for domain-based deployment)

```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/deliberation
```

Add this content (replace `your-domain.com` with your domain):

```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    
    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Frontend - serve static files
    location / {
        root /var/www/deliberation-platform/frontend/build;
        index index.html;
        try_files $uri $uri/ /index.html;
        
        # Add proper headers for caching and security
        add_header Cache-Control "public, max-age=3600";
        add_header X-Content-Type-Options "nosniff";
        add_header X-Frame-Options "SAMEORIGIN";
        add_header X-XSS-Protection "1; mode=block";
    }

    # Backend API - IMPORTANT: No trailing slash after 8000 to preserve /api path
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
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

## 9. Set Up SSL (HTTPS) for domain-based deployment

First, create a directory for certbot:

```bash
sudo mkdir -p /var/www/certbot
```

Then install certbot and get the certificate:

```bash
# Install SSL certificate
sudo certbot --nginx -d your-domain.com

# Follow the prompts and select option to redirect HTTP to HTTPS
```

## 10. Configure Frontend Environment

Create the proper .env file for the frontend:

```bash
# Navigate to the frontend directory
cd /var/www/deliberation-platform/frontend

# Create .env file for the frontend with domain
cat > .env << EOF
REACT_APP_API_BASE_URL=https://your-domain.com
REACT_APP_ENV=production
REACT_APP_VERSION=\$npm_package_version
GENERATE_SOURCEMAP=false
EOF
```

Build the frontend:

```bash
# Install dependencies
npm install --legacy-peer-deps

# Build the frontend
npm run build

# Set correct permissions for the build directory
sudo chmod -R 755 /var/www/deliberation-platform/frontend/build
sudo find /var/www/deliberation-platform/frontend -type d -exec chmod o+x {} \;
```

> **IMPORTANT**: Note that the `REACT_APP_API_BASE_URL` should not include `/api` at the end, as the frontend code already adds this path when making API requests. Adding it to the base URL would result in duplicate `/api/api/` paths.

## 11. Configure Backend Environment

Make sure CORS is properly configured in the backend .env file:

```bash
# Navigate to the backend directory
cd /var/www/deliberation-platform/backend

# Update the .env file to include your domain in CORS_ORIGINS
cat > .env << EOF
DB_HOST=localhost
DB_PORT=5432
DB_NAME=deliberation_platform
DB_USER=deliberation_user
DB_PASSWORD=your-secure-password
DATABASE_URL=postgresql://\${DB_USER}:\${DB_PASSWORD}@\${DB_HOST}:\${DB_PORT}/\${DB_NAME}

API_HOST=0.0.0.0
API_PORT=8000
SECRET_KEY=$(openssl rand -hex 32)
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
CORS_ORIGINS=http://localhost:3000,https://your-domain.com
DEBUG=False
EOF
```

## 12. Running with Screen Sessions

For a simple deployment using screen sessions:

```bash
# Create a script to start the services
cat > start_services.sh << 'EOF'
#!/bin/bash

# Check if screen is installed
if ! command -v screen &> /dev/null; then
    echo "Screen is not installed. Installing..."
    sudo apt-get update
    sudo apt-get install -y screen
fi

# Stop any existing screens
screen -ls | grep deliberation | cut -d. -f1 | awk '{print $1}' | xargs -I % screen -X -S % quit

# Set up backend
cd /var/www/deliberation-platform/backend
echo "Setting up backend..."
if [ ! -d "venv" ]; then
    python3 -m venv venv
fi
source venv/bin/activate
pip install -r requirements.txt

# Start backend in a screen
echo "Starting backend in a screen..."
screen -dmS deliberation-backend bash -c "cd /var/www/deliberation-platform/backend && source venv/bin/activate && uvicorn app.main:app --host 0.0.0.0 --port 8000"

echo "Services started"
echo "Backend running in screen 'deliberation-backend'"
echo "Frontend served by nginx"
echo ""
echo "To attach to backend screen: screen -r deliberation-backend"
echo "To detach from screen: Ctrl+A followed by D"
EOF

chmod +x start_services.sh
./start_services.sh
```

## 13. Verify Deployment

1. Check backend service status:
```bash
# If using systemd service
sudo systemctl status deliberation-api

# Or check if the process is running
ps aux | grep uvicorn
```

2. Test backend API:
```bash
curl http://localhost:8000/
# Should return JSON with API welcome message
```

3. Check frontend:
   - For domain-based: Visit your domain in a web browser
   - For IP-based: Visit http://your-server-ip:3000 in a web browser

## 14. Troubleshooting

### Common Issues

#### Frontend API URL Configuration

If you see errors like "Mixed Content" or paths with duplicate "/api/api/", check your frontend .env file. Ensure that:
```
REACT_APP_API_BASE_URL=https://your-domain.com  # WITHOUT trailing /api
```

#### Nginx API Proxy Configuration

The proxy_pass directive should NOT have a trailing slash if you want to preserve the path:
```
# Correct (preserves /api in the URL)
proxy_pass http://127.0.0.1:8000;

# Incorrect (strips /api from the URL)
proxy_pass http://127.0.0.1:8000/;
```

#### Permission Issues

If you see 500 errors or "Permission denied" in the Nginx error logs, fix the permissions:
```bash
sudo chmod -R 755 /var/www/deliberation-platform/frontend/build
sudo find /var/www/deliberation-platform/frontend -type d -exec chmod o+x {} \;
```

#### CORS Issues

If you see CORS errors in the browser console, ensure your backend .env has the correct CORS_ORIGINS:
```
CORS_ORIGINS=http://localhost:3000,https://your-domain.com
```

### Port conflicts

If you encounter "address already in use" errors:

```bash
# Find processes using specific ports
sudo ss -tulpn | grep 8000
sudo ss -tulpn | grep 3000

# Kill processes if needed
sudo kill -9 <PID>

# Or use a different port if necessary
```

### Node.js dependency issues
```bash
# If you encounter peer dependency issues
npm install --legacy-peer-deps
```

### Backend server configuration
```bash
# Make sure backend is listening on all interfaces for direct IP access
# In .env file:
API_HOST=0.0.0.0

# When starting uvicorn manually:
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Checking logs
```bash
# For systemd service
sudo journalctl -u deliberation-api -f

# If running in the background, check process
ps aux | grep uvicorn
ps aux | grep serve
```

### If Nginx shows errors:
```bash
sudo nginx -t
sudo tail -f /var/log/nginx/error.log
```

### Database connection issues:
```bash
sudo -u postgres psql -d deliberation_platform -c "SELECT version();"
```

### Reset admin password (if needed):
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