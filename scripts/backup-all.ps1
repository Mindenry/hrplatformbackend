# Complete Backup Script for Windows PowerShell (Database + Files)
# Usage: .\scripts\backup-all.ps1

$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "Starting complete backup process..." -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

# Backup database
Write-Host ""
Write-Host "1. Backing up database..." -ForegroundColor Yellow
& .\scripts\backup-database.ps1

# Backup files
Write-Host ""
Write-Host "2. Backing up files..." -ForegroundColor Yellow
& .\scripts\backup-files.ps1

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "Complete backup process finished!" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Cyan

