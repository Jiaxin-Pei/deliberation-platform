#!/bin/bash

# Show help message
show_help() {
    echo "Usage: $0 [OPTIONS]"
    echo "Deploy the Deliberation Platform"
    echo ""
    echo "Options:"
    echo "  -h, --help                Show this help message"
    echo "  -e, --env FILE           Specify environment file (default: .env)"
    echo "  -b, --build              Build Docker images"
    echo "  -p, --push               Push Docker images to registry"
    echo "  -d, --deploy             Deploy to server"
    echo "  -m, --migrate            Run database migrations"
    echo "  -a, --all                Perform all actions (build, push, deploy, migrate)"
    echo "  --environment ENV        Set deployment environment (development/staging/production)"
}

# Default values
ENV_FILE=".env"
BUILD=false
PUSH=false
DEPLOY=false
MIGRATE=false
ENVIRONMENT="development"

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -e|--env)
            ENV_FILE="$2"
            shift 2
            ;;
        -b|--build)
            BUILD=true
            shift
            ;;
        -p|--push)
            PUSH=true
            shift
            ;;
        -d|--deploy)
            DEPLOY=true
            shift
            ;;
        -m|--migrate)
            MIGRATE=true
            shift
            ;;
        -a|--all)
            BUILD=true
            PUSH=true
            DEPLOY=true
            MIGRATE=true
            shift
            ;;
        --environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        *)
            echo "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# Check if environment file exists
if [ ! -f "$ENV_FILE" ]; then
    echo "Environment file $ENV_FILE not found!"
    echo "Please copy .env.example to $ENV_FILE and update the values."
    exit 1
fi

# Load environment variables
set -a
source "$ENV_FILE"
set +a

# Validate required environment variables
required_vars=(
    "DOMAIN_NAME"
    "DB_HOST"
    "DB_PORT"
    "DB_NAME"
    "DB_USER"
    "DB_PASSWORD"
    "API_PORT"
    "SECRET_KEY"
)

for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ]; then
        echo "Error: Required environment variable $var is not set in $ENV_FILE"
        exit 1
    fi
done

# Set up SSL if enabled
if [ "$SSL_ENABLED" = "true" ]; then
    if [ -z "$SSL_CERT_PATH" ] || [ -z "$SSL_KEY_PATH" ]; then
        echo "Error: SSL is enabled but SSL_CERT_PATH or SSL_KEY_PATH is not set"
        exit 1
    fi
fi

# Function to check if Docker is running
check_docker() {
    if ! docker info >/dev/null 2>&1; then
        echo "Error: Docker is not running or not accessible"
        exit 1
    fi
}

# Build Docker images
if [ "$BUILD" = true ]; then
    echo "Building Docker images for environment: $ENVIRONMENT"
    check_docker
    docker-compose build --no-cache
fi

# Push Docker images
if [ "$PUSH" = true ]; then
    echo "Pushing Docker images to registry"
    check_docker
    if [ -n "$DOCKER_REGISTRY" ]; then
        docker-compose push
    else
        echo "Warning: DOCKER_REGISTRY is not set, skipping push"
    fi
fi

# Deploy application
if [ "$DEPLOY" = true ]; then
    echo "Deploying application for environment: $ENVIRONMENT"
    check_docker
    
    # Backup database if enabled
    if [ "$BACKUP_ENABLED" = true ] && [ -d "$BACKUP_DIR" ]; then
        echo "Creating database backup..."
        BACKUP_FILE="$BACKUP_DIR/backup-$(date +%Y%m%d-%H%M%S).sql.gz"
        docker-compose exec -T db pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$BACKUP_FILE"
    fi
    
    # Stop and remove existing containers
    docker-compose down
    
    # Start new containers
    docker-compose up -d
    
    # Wait for services to be ready
    echo "Waiting for services to be ready..."
    sleep 10
fi

# Run database migrations
if [ "$MIGRATE" = true ]; then
    echo "Running database migrations..."
    docker-compose exec -T api alembic upgrade head
fi

echo "Deployment completed successfully!"

# Print access information
echo "Application URLs:"
if [ "$SSL_ENABLED" = true ]; then
    echo "Frontend: https://$DOMAIN_NAME"
    echo "API: https://$DOMAIN_NAME:$API_PORT"
else
    echo "Frontend: http://$DOMAIN_NAME"
    echo "API: http://$DOMAIN_NAME:$API_PORT"
fi 