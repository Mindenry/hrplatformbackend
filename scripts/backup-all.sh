#!/bin/bash

# Complete Backup Script (Database + Files)
# Usage: ./scripts/backup-all.sh

set -e

echo "========================================="
echo "Starting complete backup process..."
echo "========================================="

# Backup database
echo ""
echo "1. Backing up database..."
./scripts/backup-database.sh

# Backup files
echo ""
echo "2. Backing up files..."
./scripts/backup-files.sh

echo ""
echo "========================================="
echo "Complete backup process finished!"
echo "========================================="

