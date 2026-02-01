#!/bin/bash

# File Upload Backup Script
# Usage: ./scripts/backup-files.sh

set -e

# Configuration
UPLOAD_DIR="${UPLOAD_DIR:-./uploads}"
BACKUP_DIR="${BACKUP_DIR:-./backups/files}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/uploads_${TIMESTAMP}.tar.gz"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Check if upload directory exists
if [ ! -d "$UPLOAD_DIR" ]; then
    echo "Error: Upload directory $UPLOAD_DIR does not exist"
    exit 1
fi

echo "Starting file backup..."
echo "Source: $UPLOAD_DIR"
echo "Destination: $BACKUP_FILE"

# Create tar.gz archive
tar -czf "$BACKUP_FILE" -C "$(dirname $UPLOAD_DIR)" "$(basename $UPLOAD_DIR)"

echo "Backup completed: $BACKUP_FILE"
echo "Backup size: $(du -h "$BACKUP_FILE" | cut -f1)"

# Remove old backups
echo "Cleaning up backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -name "uploads_*.tar.gz" -type f -mtime +$RETENTION_DAYS -delete

echo "File backup process completed successfully"

