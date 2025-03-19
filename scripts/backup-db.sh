#!/bin/bash

# Load environment variables
source /var/www/deliberation-platform/.env

# Set backup directory
BACKUP_DIR="/var/backups/deliberation"
BACKUP_FILE="$BACKUP_DIR/backup_$(date +%Y%m%d_%H%M%S).sql"
RETENTION_DAYS=7

# Ensure backup directory exists
mkdir -p "$BACKUP_DIR"

# Create backup
echo "Creating database backup: $BACKUP_FILE"
PGPASSWORD="$DB_PASSWORD" pg_dump \
    -h "$DB_HOST" \
    -p "$DB_PORT" \
    -U "$DB_USER" \
    -d "$DB_NAME" \
    -F c \
    -b \
    -v \
    -f "$BACKUP_FILE"

# Check if backup was successful
if [ $? -eq 0 ]; then
    echo "Backup completed successfully"
    
    # Compress backup
    gzip "$BACKUP_FILE"
    
    # Remove old backups
    find "$BACKUP_DIR" -name "backup_*.sql.gz" -mtime +$RETENTION_DAYS -delete
else
    echo "Backup failed"
    exit 1
fi

# Create backup report
echo "Backup Report - $(date)" > "$BACKUP_DIR/backup_report.txt"
echo "Backup file: $BACKUP_FILE.gz" >> "$BACKUP_DIR/backup_report.txt"
echo "Size: $(du -h "$BACKUP_FILE.gz" | cut -f1)" >> "$BACKUP_DIR/backup_report.txt"
echo "Available backups:" >> "$BACKUP_DIR/backup_report.txt"
ls -lh "$BACKUP_DIR"/*.gz >> "$BACKUP_DIR/backup_report.txt" 