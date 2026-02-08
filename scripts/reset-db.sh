#!/bin/bash

# Database Reset Script
# This script resets the database and runs migrations + seed

echo "🔄 Resetting database..."

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
    echo "❌ Error: DATABASE_URL environment variable is not set"
    echo "Please set it in your .env file"
    exit 1
fi

echo "📦 Step 1: Resetting database..."
npx prisma migrate reset --force --skip-seed

echo "📦 Step 2: Running migrations..."
npx prisma migrate dev --name init

echo "📦 Step 3: Generating Prisma Client..."
npx prisma generate

echo "🌱 Step 4: Seeding database..."
npx ts-node prisma/seed.ts

echo "✅ Database reset complete!"
echo ""
echo "You can now start your server with: npm run dev"

