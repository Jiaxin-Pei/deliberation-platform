# Deliberation Platform

A platform for structured deliberation and consensus-building.

## Project Structure

- **Frontend**: React application with TypeScript
- **Backend**: FastAPI application with SQLAlchemy ORM
- **Database**: PostgreSQL

## Prerequisites

- Docker and Docker Compose
- Git

## Local Development

### Setting Up Environment Variables

1. Create `.env` files for both the backend and frontend using the provided examples:

```bash
# For backend
cp backend/.env.example backend/.env

# For frontend
cp frontend/.env.example frontend/.env
```

2. Modify the environment variables in the `.env` files as needed for your local environment.

### Running with Docker Compose

The easiest way to run the application locally is to use Docker Compose:

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

### Manual Development Setup

#### Backend

1. Set up a Python virtual environment:

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

2. Run the backend server:

```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend

1. Install dependencies:

```bash
cd frontend
npm install
```

2. Run the frontend development server:

```bash
cd frontend
npm start
```

## Cloud Deployment

### Preparing for Deployment

1. Update the environment variables for your production environment. Key variables to modify:
   - `DATABASE_URL` - Your production database connection string
   - `SECRET_KEY` - A secure, random string for JWT token generation
   - `REACT_APP_API_BASE_URL` - Your production API URL

2. If you're deploying to a platform that supports Docker Compose (like DigitalOcean App Platform), you can use the provided `docker-compose.yml` file.

### Deployment Options

#### Option 1: Deploy with Docker Compose

Most cloud providers that support Docker containers will work with this approach:

1. Clone the repository on your server
2. Create environment variables
3. Run with Docker Compose:

```bash
docker-compose -f docker-compose.yml up -d
```

#### Option 2: Deploy services separately

Some cloud services might require deploying the frontend and backend separately:

1. **Backend**:
   - Build the Docker image: `docker build -t deliberation-api ./backend`
   - Push to your container registry
   - Deploy on your cloud platform with the required environment variables

2. **Frontend**:
   - Build the Docker image: `docker build -t deliberation-ui ./frontend`
   - Push to your container registry
   - Deploy on your cloud platform with the required environment variables

#### Option 3: Platform-specific deployment

Many platforms have specific deployment processes:

- **Heroku**: Create Procfile and deploy each service separately
- **Vercel/Netlify**: Deploy frontend directly from Git repository
- **AWS**: Use Elastic Beanstalk, ECS, or EKS
- **Google Cloud**: Use Cloud Run or GKE
- **Azure**: Use App Service or AKS

## Database Migrations

When deploying, make sure to run migrations:

```bash
# Inside the backend container
alembic upgrade head
```

In Docker Compose, this is handled automatically in the startup command.

## Additional Configuration

### SSL/TLS

For production, you should configure SSL/TLS:

1. For Docker Compose deployments, use a reverse proxy like Traefik or Nginx
2. For cloud platforms, use their SSL/TLS features

### Backups

Set up regular database backups:

```bash
# Example PostgreSQL backup command
pg_dump -U postgres -d deliberation_platform > backup.sql
```

## Troubleshooting

- If you encounter CORS issues, make sure the `CORS_ORIGINS` environment variable includes your frontend domain
- Database connection issues: Check the `DATABASE_URL` format and credentials
- If the frontend can't connect to the backend, verify the `REACT_APP_API_BASE_URL` is correct