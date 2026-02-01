import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    const email = 'admin@takohr.com';
    const password = 'password123';

    console.log(`Checking user: ${email}`);

    // Check if user exists
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
        console.log(`User found: ID=${user.id}, Role=${user.role}`);
        const match = await bcrypt.compare(password, user.password);
        console.log(`Password match: ${match}`);

        if (!match) {
            console.log('Resetting password...');
            const newHash = await bcrypt.hash(password, 10);
            await prisma.user.update({
                where: { id: user.id },
                data: { password: newHash }
            });
            console.log('Password reset.');
        }
    } else {
        console.log('User NOT FOUND. Creating...');
        const dept = await prisma.department.findFirst({ where: { name: 'Human Resources' } });
        const pos = await prisma.position.findFirst({ where: { name: 'HR Manager' } });

        if (dept && pos) {
            const hashedPassword = await bcrypt.hash(password, 10);
            await prisma.user.create({
                data: {
                    email,
                    password: hashedPassword,
                    firstName: 'Admin',
                    lastName: 'User',
                    employeeId: 'EMP-000',
                    role: 'HR_ADMIN',
                    departmentId: dept.id,
                    positionId: pos.id,
                    department: 'Human Resources',
                    position: 'HR Manager',
                    startDate: new Date(),
                    phone: '081-000-0000'
                }
            });
            console.log('Admin user created.');
        } else {
            console.error('Missing Department/Position to create user.');
        }
    }
}

main()
    .catch(e => console.error(e))
    .finally(() => prisma.$disconnect());
