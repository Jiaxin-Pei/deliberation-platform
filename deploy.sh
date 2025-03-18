#!/bin/bash

# Deployment script for the Deliberation Platform
set -e

# Function to display help message
show_help() {
    echo "Deliberation Platform Deployment Script"
    echo ""
    echo "Usage: ./deploy.sh [options]"
    echo ""
    echo "Options:"
    echo "  -h, --help          Display this help message"
    echo "  -e, --env FILE      Specify environment file (default: .env)"
    echo "  -b, --build         Build Docker images"
    echo "  -p, --push          Push Docker images to registry"
    echo "  -d, --deploy        Deploy to cloud provider"
    echo "  -m, --migrate       Run database migrations"
    echo "  -a, --all           Perform all actions (build, push, deploy, migrate)"
    echo ""
    echo "Example:"
    echo "  ./deploy.sh --env .env.production --all"
}

# Default values
ENV_FILE=".env"
BUILD=false
PUSH=false
DEPLOY=false
MIGRATE=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case "$1" in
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
        *)
            echo "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# Load environment variables
if [ -f "$ENV_FILE" ]; then
    echo "Loading environment from $ENV_FILE"
    export $(grep -v '^#' "$ENV_FILE" | xargs)
else
    echo "Environment file $ENV_FILE not found!"
    exit 1
fi

# Set up variables
REGISTRY=${DOCKER_REGISTRY:-""}
BACKEND_IMAGE=${BACKEND_IMAGE:-"deliberation-api"}
FRONTEND_IMAGE=${FRONTEND_IMAGE:-"deliberation-ui"}
TAG=${TAG:-"latest"}

# Build Docker images
if [ "$BUILD" = true ]; then
    echo "Building Docker images..."
    docker build -t ${REGISTRY}${BACKEND_IMAGE}:${TAG} ./backend
    docker build -t ${REGISTRY}${FRONTEND_IMAGE}:${TAG} ./frontend \
        --build-arg REACT_APP_API_BASE_URL=${API_URL:-http://localhost:8000}
    echo "Build completed successfully!"
fi

# Push Docker images
if [ "$PUSH" = true ]; then
    if [ -z "$REGISTRY" ]; then
        echo "Warning: DOCKER_REGISTRY is not set in $ENV_FILE. Not pushing images."
    else
        echo "Pushing Docker images to registry..."
        docker push ${REGISTRY}${BACKEND_IMAGE}:${TAG}
        docker push ${REGISTRY}${FRONTEND_IMAGE}:${TAG}
        echo "Push completed successfully!"
    fi
fi

# Deploy to cloud provider
if [ "$DEPLOY" = true ]; then
    echo "Deploying to cloud provider..."
    
    # This part will depend on your specific cloud provider
    # You might need to use platform-specific commands here
    
    if [ -n "$DEPLOY_COMMAND" ]; then
        echo "Running custom deployment command: $DEPLOY_COMMAND"
        eval "$DEPLOY_COMMAND"
    else
        echo "Using Docker Compose for deployment..."
        # Export environment variables for docker-compose
        export REACT_APP_API_BASE_URL=${API_URL:-http://localhost:8000}
        export SECRET_KEY=${SECRET_KEY:-"your-secret-key-here"}
        
        # Deploy using docker-compose
        docker-compose -f docker-compose.yml up -d
    fi
    
    echo "Deployment completed successfully!"
fi

# Run database migrations
if [ "$MIGRATE" = true ]; then
    echo "Running database migrations..."
    
    if [ "$DEPLOY" = true ]; then
        # If we've just deployed, the containers are already running
        docker exec deliberation-api alembic upgrade head
    else
        # Otherwise, run a temporary container to perform migrations
        docker run --rm --env-file $ENV_FILE ${REGISTRY}${BACKEND_IMAGE}:${TAG} alembic upgrade head
    fi
    
    echo "Migrations completed successfully!"
fi

echo "Deployment script completed!" 