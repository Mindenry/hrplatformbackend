#!/bin/bash

# Stop on error
set -e

echo "🚀 Starting Backend Setup..."

# 1. Install dependencies
echo "📦 Installing dependencies..."
npm install

# 2. Generate Prisma Client
echo "mw Generating Prisma Client..."
npx prisma generate

# 3. Push schema to database (Updates DB schema without migrations folder)
echo "🗄️  Syncing Database Schema (Prisma Push)..."
npx prisma db push

# 4. Optional: Seed the database
# Uncomment the line below if you want to seed the database
# echo "🌱 Seeding database..."
# npm run seed

# 5. Start the server
echo "✅ Starting Server..."
npm run dev
