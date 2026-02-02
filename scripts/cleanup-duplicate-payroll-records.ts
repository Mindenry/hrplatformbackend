import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const prisma = new PrismaClient();

/**
 * Script to clean up duplicate payroll records
 * Keeps only the latest record (highest ID) for each userId + period combination
 */
async function cleanupDuplicatePayrollRecords() {
    try {
        console.log('🔍 Starting cleanup of duplicate payroll records...');

        // Get all payroll records grouped by userId and period
        const allRecords = await prisma.payrollRecord.findMany({
            orderBy: {
                id: 'asc'
            }
        });

        console.log(`📊 Total records found: ${allRecords.length}`);

        // Normalize period format (handle different formats like "2024-01", "2024-1", "JAN-24", etc.)
        const normalizePeriod = (period: string): string => {
            // Try to parse as YYYY-MM format
            const yyyyMM = period.match(/^(\d{4})-(\d{1,2})$/);
            if (yyyyMM) {
                const year = yyyyMM[1];
                const month = String(yyyyMM[2]).padStart(2, '0');
                return `${year}-${month}`;
            }
            // Try to parse as MMM-YY format (e.g., "JAN-24")
            const mmmYY = period.match(/^([A-Z]{3})-(\d{2})$/);
            if (mmmYY) {
                const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
                const monthIndex = monthNames.indexOf(mmmYY[1]);
                if (monthIndex !== -1) {
                    const year = '20' + mmmYY[2];
                    const month = String(monthIndex + 1).padStart(2, '0');
                    return `${year}-${month}`;
                }
            }
            // Return as-is if can't parse
            return period;
        };

        // Group by userId + normalized period
        const grouped = new Map<string, typeof allRecords>();
        
        for (const record of allRecords) {
            const normalizedPeriod = normalizePeriod(record.period);
            const key = `${record.userId}-${normalizedPeriod}`;
            if (!grouped.has(key)) {
                grouped.set(key, []);
            }
            grouped.get(key)!.push(record);
        }
        
        // Show detailed statistics
        console.log(`\n📈 Statistics:`);
        const periodFormats = new Map<string, number>();
        allRecords.forEach(r => {
            const format = r.period;
            periodFormats.set(format, (periodFormats.get(format) || 0) + 1);
        });
        console.log(`   Period formats found:`);
        periodFormats.forEach((count, format) => {
            console.log(`     "${format}": ${count} records`);
        });

        // Show records per user
        const userRecords = new Map<number, typeof allRecords>();
        allRecords.forEach(r => {
            if (!userRecords.has(r.userId)) {
                userRecords.set(r.userId, []);
            }
            userRecords.get(r.userId)!.push(r);
        });

        console.log(`\n👥 Records per user:`);
        const usersWithMultiple = Array.from(userRecords.entries())
            .filter(([_, records]) => records.length > 1)
            .sort((a, b) => b[1].length - a[1].length);

        if (usersWithMultiple.length > 0) {
            console.log(`   Found ${usersWithMultiple.length} users with multiple records:`);
            for (const [userId, records] of usersWithMultiple.slice(0, 10)) {
                const periods = records.map(r => r.period).join(', ');
                console.log(`     User ID ${userId}: ${records.length} records (periods: ${periods})`);
            }
            if (usersWithMultiple.length > 10) {
                console.log(`     ... and ${usersWithMultiple.length - 10} more users`);
            }
        } else {
            console.log(`   All users have unique records per period`);
        }

        // Find duplicates (groups with more than 1 record)
        const duplicates: Array<{ key: string; records: typeof allRecords }> = [];
        let totalDuplicates = 0;

        for (const [key, records] of grouped.entries()) {
            if (records.length > 1) {
                duplicates.push({ key, records });
                totalDuplicates += records.length - 1; // -1 because we keep one
            }
        }

        console.log(`🔎 Found ${duplicates.length} duplicate groups`);
        console.log(`🗑️  Will delete ${totalDuplicates} duplicate records`);

        if (duplicates.length === 0) {
            console.log('✅ No duplicates found. Database is clean!');
            return;
        }

        // Delete old records, keep only the latest (highest ID)
        let deletedCount = 0;
        
        for (const { key, records } of duplicates) {
            // Sort by ID descending to get the latest first
            const sorted = records.sort((a, b) => b.id - a.id);
            const latestRecord = sorted[0];
            const oldRecords = sorted.slice(1);

            console.log(`\n📋 Group: ${key}`);
            console.log(`   Keeping record ID: ${latestRecord.id} (latest)`);
            console.log(`   Deleting ${oldRecords.length} old record(s): ${oldRecords.map(r => r.id).join(', ')}`);

            // Delete old records
            const idsToDelete = oldRecords.map(r => r.id);
            const result = await prisma.payrollRecord.deleteMany({
                where: {
                    id: { in: idsToDelete }
                }
            });

            deletedCount += result.count;
        }

        console.log(`\n✅ Cleanup completed!`);
        console.log(`   Deleted ${deletedCount} duplicate records`);
        console.log(`   Kept ${duplicates.length} latest records`);

        // Verify cleanup
        const remainingRecords = await prisma.payrollRecord.findMany();
        console.log(`\n📊 Remaining records: ${remainingRecords.length}`);

    } catch (error) {
        console.error('❌ Error during cleanup:', error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

// Run the cleanup
cleanupDuplicatePayrollRecords()
    .then(() => {
        console.log('\n✨ Script completed successfully!');
        process.exit(0);
    })
    .catch((error) => {
        console.error('\n💥 Script failed:', error);
        process.exit(1);
    });
