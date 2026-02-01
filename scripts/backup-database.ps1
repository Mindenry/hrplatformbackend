# Database Backup Script for Windows PowerShell
# Usage: .\scripts\backup-database.ps1

$ErrorActionPreference = "Stop"

# Configuration
$BACKUP_DIR = if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { ".\backups" }
$RETENTION_DAYS = if ($env:BACKUP_RETENTION_DAYS) { [int]$env:BACKUP_RETENTION_DAYS } else { 30 }
$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE = Join-Path $BACKUP_DIR "hr_platform_$TIMESTAMP.sql"

# Create backup directory if it doesn't exist
if (-not (Test-Path $BACKUP_DIR)) {
    New-Item -ItemType Directory -Path $BACKUP_DIR | Out-Null
}

# Check if DATABASE_URL is set
if (-not $env:DATABASE_URL) {
    Write-Host "Error: DATABASE_URL environment variable is not set" -ForegroundColor Red
    exit 1
}

# Extract database connection details from DATABASE_URL
# Format: postgresql://user:password@host:port/database
$DB_URL = $env:DATABASE_URL -replace "postgresql://", ""
$DB_USER = ($DB_URL -split ":")[0]
$DB_PASS = (($DB_URL -split ":")[1] -split "@")[0]
$DB_HOST = ((($DB_URL -split "@")[1]) -split ":")[0]
$DB_PORT = ((($DB_URL -split ":")[-1]) -split "/")[0]
$DB_NAME = (($DB_URL -split "/")[-1]) -split "\?" | Select-Object -First 1

Write-Host "Starting database backup..."
Write-Host "Database: $DB_NAME"
Write-Host "Host: $DB_HOST:$DB_PORT"

# Set PGPASSWORD environment variable
$env:PGPASSWORD = $DB_PASS

# Perform backup using pg_dump
try {
    & pg_dump -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -F c -f $BACKUP_FILE
    
    # Compress backup using 7-Zip or PowerShell compression
    if (Get-Command Compress-Archive -ErrorAction SilentlyContinue) {
        Compress-Archive -Path $BACKUP_FILE -DestinationPath "$BACKUP_FILE.zip" -Force
        Remove-Item $BACKUP_FILE
        $BACKUP_FILE = "$BACKUP_FILE.zip"
    }
    
    Write-Host "Backup completed: $BACKUP_FILE" -ForegroundColor Green
} catch {
    Write-Host "Error during backup: $_" -ForegroundColor Red
    exit 1
} finally {
    # Clear password from environment
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

# Remove old backups
Write-Host "Cleaning up backups older than $RETENTION_DAYS days..."
$cutoffDate = (Get-Date).AddDays(-$RETENTION_DAYS)
Get-ChildItem -Path $BACKUP_DIR -Filter "hr_platform_*.sql*" | 
    Where-Object { $_.LastWriteTime -lt $cutoffDate } | 
    Remove-Item -Force

Write-Host "Backup process completed successfully" -ForegroundColor Green

