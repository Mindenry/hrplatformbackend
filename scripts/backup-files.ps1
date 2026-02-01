# File Upload Backup Script for Windows PowerShell
# Usage: .\scripts\backup-files.ps1

$ErrorActionPreference = "Stop"

# Configuration
$UPLOAD_DIR = if ($env:UPLOAD_DIR) { $env:UPLOAD_DIR } else { ".\uploads" }
$BACKUP_DIR = if ($env:BACKUP_DIR) { Join-Path $env:BACKUP_DIR "files" } else { ".\backups\files" }
$RETENTION_DAYS = if ($env:BACKUP_RETENTION_DAYS) { [int]$env:BACKUP_RETENTION_DAYS } else { 30 }
$TIMESTAMP = Get-Date -Format "yyyyMMdd_HHmmss"
$BACKUP_FILE = Join-Path $BACKUP_DIR "uploads_$TIMESTAMP.zip"

# Create backup directory if it doesn't exist
if (-not (Test-Path $BACKUP_DIR)) {
    New-Item -ItemType Directory -Path $BACKUP_DIR -Force | Out-Null
}

# Check if upload directory exists
if (-not (Test-Path $UPLOAD_DIR)) {
    Write-Host "Error: Upload directory $UPLOAD_DIR does not exist" -ForegroundColor Red
    exit 1
}

Write-Host "Starting file backup..."
Write-Host "Source: $UPLOAD_DIR"
Write-Host "Destination: $BACKUP_FILE"

# Create zip archive
try {
    Compress-Archive -Path $UPLOAD_DIR -DestinationPath $BACKUP_FILE -Force
    $backupSize = (Get-Item $BACKUP_FILE).Length / 1MB
    Write-Host "Backup completed: $BACKUP_FILE" -ForegroundColor Green
    Write-Host "Backup size: $([math]::Round($backupSize, 2)) MB" -ForegroundColor Green
} catch {
    Write-Host "Error during backup: $_" -ForegroundColor Red
    exit 1
}

# Remove old backups
Write-Host "Cleaning up backups older than $RETENTION_DAYS days..."
$cutoffDate = (Get-Date).AddDays(-$RETENTION_DAYS)
Get-ChildItem -Path $BACKUP_DIR -Filter "uploads_*.zip" | 
    Where-Object { $_.LastWriteTime -lt $cutoffDate } | 
    Remove-Item -Force

Write-Host "File backup process completed successfully" -ForegroundColor Green

