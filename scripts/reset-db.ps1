# Database Reset Script for Windows PowerShell
# This script resets the database and runs migrations + seed

Write-Host "🔄 Resetting database..." -ForegroundColor Cyan

# Check if DATABASE_URL is set
if (-not $env:DATABASE_URL) {
    Write-Host "❌ Error: DATABASE_URL environment variable is not set" -ForegroundColor Red
    Write-Host "Please set it in your .env file" -ForegroundColor Yellow
    exit 1
}

Write-Host "📦 Step 1: Resetting database..." -ForegroundColor Yellow
npx prisma migrate reset --force --skip-seed

Write-Host "📦 Step 2: Running migrations..." -ForegroundColor Yellow
npx prisma migrate dev --name init

Write-Host "📦 Step 3: Generating Prisma Client..." -ForegroundColor Yellow
npx prisma generate

Write-Host "🌱 Step 4: Seeding database..." -ForegroundColor Yellow
npx ts-node prisma/seed.ts

Write-Host "✅ Database reset complete!" -ForegroundColor Green
Write-Host ""
Write-Host "You can now start your server with: npm run dev" -ForegroundColor Cyan

