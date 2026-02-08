#!/usr/bin/env node

/**
 * Database Reset Script
 * This script resets the database and runs migrations + seed
 */

const { execSync } = require('child_process');
const path = require('path');

console.log('🔄 Resetting database...\n');

// Check if DATABASE_URL is set
if (!process.env.DATABASE_URL) {
    console.error('❌ Error: DATABASE_URL environment variable is not set');
    console.error('Please set it in your .env file');
    process.exit(1);
}

try {
    console.log('📦 Step 1: Resetting database...');
    execSync('npx prisma migrate reset --force --skip-seed', { 
        stdio: 'inherit',
        cwd: path.join(__dirname, '..')
    });

    console.log('\n📦 Step 2: Running migrations...');
    execSync('npx prisma migrate dev --name init', { 
        stdio: 'inherit',
        cwd: path.join(__dirname, '..')
    });

    console.log('\n📦 Step 3: Generating Prisma Client...');
    execSync('npx prisma generate', { 
        stdio: 'inherit',
        cwd: path.join(__dirname, '..')
    });

    console.log('\n🌱 Step 4: Seeding database...');
    execSync('npx ts-node prisma/seed.ts', { 
        stdio: 'inherit',
        cwd: path.join(__dirname, '..')
    });

    console.log('\n✅ Database reset complete!');
    console.log('\nYou can now start your server with: npm run dev');
} catch (error) {
    console.error('\n❌ Error during database reset:', error.message);
    process.exit(1);
}

