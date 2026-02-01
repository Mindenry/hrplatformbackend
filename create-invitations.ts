import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

async function createInvitations() {
    try {
        console.log('Creating invitations...');
        
        // Find admin user
        const adminUser = await prisma.user.findFirst({
            where: { role: 'HR_ADMIN' }
        });
        
        if (!adminUser) {
            console.error('No HR_ADMIN user found! Please create an admin user first.');
            return;
        }
        
        console.log(`Using admin user: ${adminUser.email} (ID: ${adminUser.id})`);
        
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30); // Expires in 30 days

        const sampleInvitations = [
            { email: 'newemployee1@takohr.com' },
            { email: 'newemployee2@takohr.com' },
            { email: 'newemployee3@takohr.com' },
            { email: 'admin@dev.com' },
        ];

        let createdCount = 0;
        for (const invite of sampleInvitations) {
            try {
                // Check if invitation already exists
                const existingInvitation = await prisma.invitation.findFirst({
                    where: { 
                        email: invite.email,
                        status: 'PENDING'
                    }
                });

                if (existingInvitation) {
                    console.log(`⚠ Invitation for ${invite.email} already exists`);
                    continue;
                }

                // Check if user already exists
                const existingUser = await prisma.user.findUnique({
                    where: { email: invite.email }
                });

                if (existingUser) {
                    console.log(`⚠ User ${invite.email} already exists, skipping`);
                    continue;
                }

                const token = crypto.randomBytes(32).toString('hex');
                await prisma.invitation.create({
                    data: {
                        email: invite.email,
                        token,
                        invitedBy: adminUser.id,
                        status: 'PENDING',
                        expiresAt: futureDate
                    }
                });
                console.log(`✓ Created invitation for ${invite.email}`);
                createdCount++;
            } catch (error) {
                console.error(`✗ Error creating invitation for ${invite.email}:`, error);
            }
        }
        
        console.log(`\n✅ Successfully created ${createdCount} invitations`);
        
        // Show all pending invitations
        const allInvitations = await prisma.invitation.findMany({
            where: { status: 'PENDING' },
            select: {
                id: true,
                email: true,
                status: true,
                expiresAt: true,
                createdAt: true
            }
        });
        
        console.log(`\n📋 Total pending invitations: ${allInvitations.length}`);
        allInvitations.forEach(inv => {
            console.log(`  - ${inv.email} (expires: ${inv.expiresAt.toLocaleDateString()})`);
        });
        
    } catch (error) {
        console.error('Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

createInvitations();

