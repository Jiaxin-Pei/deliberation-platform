#!/bin/bash

# Show help message
show_help() {
    echo "Usage: $0 [OPTIONS]"
    echo "Initialize or migrate the Deliberation Platform database"
    echo ""
    echo "Options:"
    echo "  -h, --help                Show this help message"
    echo "  -e, --env FILE           Specify environment file (default: .env)"
    echo "  -i, --init              Initialize database (create tables)"
    echo "  -m, --migrate           Run database migrations"
    echo "  -b, --backup            Create database backup"
    echo "  -r, --restore FILE      Restore database from backup file"
    echo "  -a, --all               Perform all actions (init, migrate, backup)"
}

# Default values
ENV_FILE=".env"
INIT=false
MIGRATE=false
BACKUP=false
RESTORE_FILE=""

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
        -i|--init)
            INIT=true
            shift
            ;;
        -m|--migrate)
            MIGRATE=true
            shift
            ;;
        -b|--backup)
            BACKUP=true
            shift
            ;;
        -r|--restore)
            RESTORE_FILE="$2"
            shift 2
            ;;
        -a|--all)
            INIT=true
            MIGRATE=true
            BACKUP=true
            shift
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

# Function to check if PostgreSQL is running
check_postgres() {
    if ! pg_isready -h "$DB_HOST" -p "$DB_PORT" >/dev/null 2>&1; then
        echo "Error: PostgreSQL is not running or not accessible"
        exit 1
    fi
}

# Function to create database backup
create_backup() {
    echo "Creating database backup..."
    BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
    pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_FILE"
    if [ $? -eq 0 ]; then
        echo "Backup created successfully: $BACKUP_FILE"
    else
        echo "Error creating backup"
        exit 1
    fi
}

# Function to restore database from backup
restore_backup() {
    if [ -z "$RESTORE_FILE" ]; then
        echo "Error: No backup file specified"
        exit 1
    fi
    if [ ! -f "$RESTORE_FILE" ]; then
        echo "Error: Backup file $RESTORE_FILE not found"
        exit 1
    fi
    echo "Restoring database from backup: $RESTORE_FILE"
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" < "$RESTORE_FILE"
    if [ $? -eq 0 ]; then
        echo "Database restored successfully"
    else
        echo "Error restoring database"
        exit 1
    fi
}

# Initialize database
if [ "$INIT" = true ]; then
    echo "Initializing database..."
    check_postgres
    
    # Create database if it doesn't exist
    PGPASSWORD="$DB_PASSWORD" createdb -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" "$DB_NAME" 2>/dev/null || true
    
    # Apply database schema
    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f database.sql
    if [ $? -eq 0 ]; then
        echo "Database initialized successfully"
    else
        echo "Error initializing database"
        exit 1
    fi
fi

# Run migrations
if [ "$MIGRATE" = true ]; then
    echo "Running database migrations..."
    check_postgres
    
    # Run Alembic migrations
    cd backend
    alembic upgrade head
    if [ $? -eq 0 ]; then
        echo "Migrations completed successfully"
    else
        echo "Error running migrations"
        exit 1
    fi
    cd ..
fi

# Create backup
if [ "$BACKUP" = true ]; then
    create_backup
fi

# Restore from backup
if [ -n "$RESTORE_FILE" ]; then
    restore_backup
fi

echo "Database operations completed successfully!" 