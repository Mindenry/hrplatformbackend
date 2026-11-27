import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

async function main() {
    console.log('Start seeding...');
    const password = await bcrypt.hash('password123', 10);

    // 1. Clean Database
    console.log('Cleaning existing data...');
    try {
        await prisma.payrollRecord.deleteMany();
        await prisma.payroll.deleteMany();
        await prisma.probation.deleteMany();
        await prisma.resignation.deleteMany();
        await prisma.leaveRequest.deleteMany();
        await prisma.attendance.deleteMany();
        await prisma.oTRequest.deleteMany();
        await prisma.notification.deleteMany();
        await prisma.news.deleteMany();

        await prisma.shift.deleteMany();
        await prisma.invitation.deleteMany();
        await prisma.company.deleteMany();
        await prisma.expenseLineItem.deleteMany();
        await prisma.expense.deleteMany();

        await prisma.companyLocation.deleteMany();

        await prisma.leaveQuota.deleteMany();
        await prisma.positionLevel.deleteMany();
        await prisma.retroactivePolicy.deleteMany();

        await prisma.user.deleteMany();
        await prisma.position.deleteMany();
        await prisma.department.deleteMany();
        await prisma.leaveType.deleteMany();
    } catch (e) {
        console.warn("Some tables might not exist yet, continuing...", e);
    }

    // 1.1 Create Position Levels
    console.log('Creating Position Levels...');
    await prisma.positionLevel.createMany({
        data: [
            { level: 1, name: "Staff", nameTh: "พนักงานทั่วไป" },
            { level: 2, name: "Senior Staff", nameTh: "พนักงานอาวุโส" },
            { level: 3, name: "Supervisor", nameTh: "หัวหน้างาน" },
            { level: 4, name: "Manager", nameTh: "ผู้จัดการ" },
            { level: 5, name: "Director", nameTh: "ผู้อำนวยการ" }
        ]
    });

    // 1.2 Create Retroactive Policy
    console.log('Creating Retroactive Policy...');
    await prisma.retroactivePolicy.create({
        data: {
            isFrequencyLimitEnabled: true,
            frequencyLimit: 3,
            isDaysLimitEnabled: true,
            daysLimit: 3
        }
    });

    // 2. Create Departments
    console.log('Creating Departments & Positions...');
    const deptDev = await prisma.department.create({ data: { name: 'Engineering', nameTh: 'วิศวกรรม' } });
    const deptHR = await prisma.department.create({ data: { name: 'Human Resources', nameTh: 'ทรัพยากรบุคคล' } });
    const deptSales = await prisma.department.create({ data: { name: 'Sales', nameTh: 'ฝ่ายขาย' } });
    const deptMkt = await prisma.department.create({ data: { name: 'Marketing', nameTh: 'การตลาด' } });
    const deptAcc = await prisma.department.create({ data: { name: 'Accounting', nameTh: 'บัญชี' } });

    // Map for easy lookup
    const deptMap = new Map([
        ['Engineering', deptDev.id],
        ['Human Resources', deptHR.id],
        ['Sales', deptSales.id],
        ['Marketing', deptMkt.id],
        ['Accounting', deptAcc.id]
    ]);

    // 3. Create Positions
    const posDevMgr = await prisma.position.create({ data: { name: 'Engineering Manager', nameTh: 'ผู้จัดการฝ่ายวิศวกรรม', departmentId: deptDev.id, level: 4 } });
    const posDevSen = await prisma.position.create({ data: { name: 'Senior Developer', nameTh: 'นักพัฒนาอาวุโส', departmentId: deptDev.id, level: 3 } });
    const posDevJun = await prisma.position.create({ data: { name: 'Junior Developer', nameTh: 'นักพัฒนา', departmentId: deptDev.id, level: 2 } });
    const posDevOps = await prisma.position.create({ data: { name: 'DevOps Engineer', nameTh: 'วิศวกร DevOps', departmentId: deptDev.id, level: 3 } });
    const posQA = await prisma.position.create({ data: { name: 'QA Engineer', nameTh: 'วิศวกร QA', departmentId: deptDev.id, level: 2 } });

    const posHRMgr = await prisma.position.create({ data: { name: 'HR Manager', nameTh: 'ผู้จัดการฝ่ายบุคคล', departmentId: deptHR.id, level: 4 } });
    const posRecruiter = await prisma.position.create({ data: { name: 'Recruiter', nameTh: 'สรรหาบุคลากร', departmentId: deptHR.id, level: 2 } });

    const posSalesMgr = await prisma.position.create({ data: { name: 'Sales Manager', nameTh: 'ผู้จัดการฝ่ายขาย', departmentId: deptSales.id, level: 4 } });
    const posSalesExec = await prisma.position.create({ data: { name: 'Sales Executive', nameTh: 'ผู้บริหารงานขาย', departmentId: deptSales.id, level: 2 } });
    const posSalesSup = await prisma.position.create({ data: { name: 'Sales Support', nameTh: 'ธุรการฝ่ายขาย', departmentId: deptSales.id, level: 1 } });

    const posMktMgr = await prisma.position.create({ data: { name: 'Marketing Manager', nameTh: 'ผู้จัดการการตลาด', departmentId: deptMkt.id, level: 4 } });
    const posMktOff = await prisma.position.create({ data: { name: 'Marketing Officer', nameTh: 'เจ้าหน้าที่การตลาด', departmentId: deptMkt.id, level: 2 } });
    const posGraphic = await prisma.position.create({ data: { name: 'Graphic Designer', nameTh: 'กราฟิกดีไซเนอร์', departmentId: deptMkt.id, level: 2 } });

    const posAcc = await prisma.position.create({ data: { name: 'Accountant', nameTh: 'นักบัญชี', departmentId: deptAcc.id, level: 2 } });
    const posFin = await prisma.position.create({ data: { name: 'Finance Officer', nameTh: 'เจ้าหน้าที่การเงิน', departmentId: deptAcc.id, level: 2 } });

    const posMap = new Map([
        ['Engineering Manager', posDevMgr.id],
        ['Senior Developer', posDevSen.id],
        ['Junior Developer', posDevJun.id],
        ['DevOps Engineer', posDevOps.id],
        ['QA Engineer', posQA.id],
        ['HR Manager', posHRMgr.id],
        ['Recruiter', posRecruiter.id],
        ['Sales Manager', posSalesMgr.id],
        ['Sales Executive', posSalesExec.id],
        ['Sales Support', posSalesSup.id],
        ['Marketing Manager', posMktMgr.id],
        ['Marketing Officer', posMktOff.id],
        ['Graphic Designer', posGraphic.id],
        ['Accountant', posAcc.id],
        ['Finance Officer', posFin.id]
    ]);

    // 4. Create Leave Types
    await prisma.leaveType.createMany({
        data: [
            { name: 'Annual Leave', nameTh: 'ลาพักร้อน', quota: 10, carryOver: true },
            { name: 'Sick Leave', nameTh: 'ลาป่วย', quota: 30, carryOver: false },
            { name: 'Personal Leave', nameTh: 'ลากิจ', quota: 6, carryOver: false },
            { name: 'Maternity Leave', nameTh: 'ลาคลอด', quota: 98, carryOver: false },
        ]
    });

    // 5. Create Users (Realistic Data)
    console.log('Creating Users...');
    const employees = [
        // CEO - no managerId
        { empId: 'EMP-CEO', first: 'Tanakorn', last: 'Pracharat', firstTh: 'ธนากร', lastTh: 'ประชารัฐ', email: 'ceo@takohr.com', role: 'CEO', dept: 'Human Resources', pos: 'HR Manager', phone: '081-CEO-0000', salary: 250000, managerId: null },
        // HR Department - report to CEO
        { empId: 'EMP-000', first: 'Admin', last: 'User', firstTh: 'แอดมิน', lastTh: 'ผู้ดูแลระบบ', email: 'admin@takohr.com', role: 'HR_ADMIN', dept: 'Human Resources', pos: 'HR Manager', phone: '081-000-0000', salary: 100000, managerId: 'CEO' },
        { empId: 'EMP-001', first: 'Somsak', last: 'Jaidee', firstTh: 'สมศักดิ์', lastTh: 'ใจดี', email: 'somsak@takohr.com', role: 'HR_ADMIN', dept: 'Human Resources', pos: 'HR Manager', phone: '081-111-1234', salary: 85000, managerId: 'CEO' },
        { empId: 'EMP-010', first: 'Pim', last: 'Suayngam', firstTh: 'พิม', lastTh: 'สวยงาม', email: 'pim@takohr.com', role: 'EMPLOYEE', dept: 'Human Resources', pos: 'Recruiter', phone: '081-000-1122', salary: 38000, managerId: 'EMP-001' },
        // Engineering Department - Malee is manager, reports to CEO
        { empId: 'EMP-002', first: 'Malee', last: 'Rakthai', firstTh: 'มาลี', lastTh: 'รักไทย', email: 'malee@takohr.com', role: 'MANAGER', dept: 'Engineering', pos: 'Engineering Manager', phone: '089-222-3456', salary: 120000, managerId: 'CEO' },
        { empId: 'EMP-003', first: 'Prasit', last: 'Jobdee', firstTh: 'ประสิทธิ์', lastTh: 'จบดี', email: 'prasit@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'Senior Developer', phone: '086-333-4567', salary: 75000, managerId: 'EMP-002' },
        { empId: 'EMP-004', first: 'Ratana', last: 'Maneerat', firstTh: 'รัตนา', lastTh: 'มณีรัตน์', email: 'ratana@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'Junior Developer', phone: '081-444-5678', salary: 35000, managerId: 'EMP-002' },
        { empId: 'EMP-009', first: 'Thongchai', last: 'Meechok', firstTh: 'ธงชัย', lastTh: 'มีโชค', email: 'thongchai@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'DevOps Engineer', phone: '090-999-0123', salary: 80000, managerId: 'EMP-002' },
        { empId: 'EMP-013', first: 'Nawat', last: 'Kaewta', firstTh: 'ณวัฒน์', lastTh: 'แก้วตา', email: 'nawat@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'QA Engineer', phone: '090-333-4455', salary: 55000, managerId: 'EMP-002' },
        // Sales Department - Wichai is manager, reports to CEO
        { empId: 'EMP-007', first: 'Wichai', last: 'Kengmak', firstTh: 'วิชัย', lastTh: 'เก่งมาก', email: 'wichai@takohr.com', role: 'MANAGER', dept: 'Sales', pos: 'Sales Manager', phone: '081-777-8901', salary: 95000, managerId: 'CEO' },
        { empId: 'EMP-005', first: 'Somchai', last: 'Khayan', firstTh: 'สมชาย', lastTh: 'ขยัน', email: 'somchai@takohr.com', role: 'EMPLOYEE', dept: 'Sales', pos: 'Sales Executive', phone: '090-555-6789', salary: 45000, managerId: 'EMP-007' },
        { empId: 'EMP-014', first: 'Chaba', last: 'Dokmai', firstTh: 'ชบา', lastTh: 'ดอกไม้', email: 'chaba@takohr.com', role: 'EMPLOYEE', dept: 'Sales', pos: 'Sales Support', phone: '081-444-5566', salary: 30000, managerId: 'EMP-007' },
        // Marketing Department - Vikrom is manager, reports to CEO
        { empId: 'EMP-015', first: 'Vikrom', last: 'Wongpetch', firstTh: 'วิกรม', lastTh: 'วงศ์เพชร', email: 'vikrom@takohr.com', role: 'MANAGER', dept: 'Marketing', pos: 'Marketing Manager', phone: '089-555-6677', salary: 90000, managerId: 'CEO' },
        { empId: 'EMP-006', first: 'Nipa', last: 'Srisuk', firstTh: 'นิภา', lastTh: 'ศรีสุข', email: 'nipa@takohr.com', role: 'EMPLOYEE', dept: 'Marketing', pos: 'Marketing Officer', phone: '089-666-7890', salary: 40000, managerId: 'EMP-015' },
        { empId: 'EMP-011', first: 'Arthit', last: 'Tawan', firstTh: 'อาทิตย์', lastTh: 'ตะวัน', email: 'arthit@takohr.com', role: 'EMPLOYEE', dept: 'Marketing', pos: 'Graphic Designer', phone: '089-111-2233', salary: 42000, managerId: 'EMP-015' },
        // Accounting Department - reports to CEO (no manager)
        { empId: 'EMP-008', first: 'Kanya', last: 'Jingjai', firstTh: 'กัญญา', lastTh: 'จริงใจ', email: 'kanya@takohr.com', role: 'EMPLOYEE', dept: 'Accounting', pos: 'Accountant', phone: '086-888-9012', salary: 50000, managerId: 'CEO' },
        { empId: 'EMP-012', first: 'Siriporn', last: 'Wongsa', firstTh: 'ศิริพร', lastTh: 'วงษา', email: 'siriporn@takohr.com', role: 'EMPLOYEE', dept: 'Accounting', pos: 'Finance Officer', phone: '086-222-3344', salary: 48000, managerId: 'CEO' }
    ];

    const mockUsers: any[] = [];
    const userMap = new Map<string, number>(); // Map employeeId to userId for managerId lookup

    // First pass: Create all users without managerId
    for (const emp of employees) {
        const deptId = deptMap.get(emp.dept);
        const posId = posMap.get(emp.pos);

        if (!deptId || !posId) {
            console.error(`Missing Dept/Pos for ${emp.first}: ${emp.dept}/${emp.pos}`);
            continue;
        }

        try {
            const user = await prisma.user.upsert({
                where: { email: emp.email },
                update: {
                    firstName: emp.first,
                    lastName: emp.last,
                    firstNameTh: emp.firstTh,
                    lastNameTh: emp.lastTh,
                    employeeId: emp.empId,
                    role: emp.role as any,
                    departmentId: deptId,
                    positionId: posId,
                    department: emp.dept,
                    position: emp.pos,
                    startDate: new Date('2023-01-01'),
                    phone: emp.phone,
                    baseSalary: emp.salary,
                    managerId: null, // Set to null first, will update in second pass
                },
                create: {
                    employeeId: emp.empId,
                    email: emp.email,
                    password: password,
                    firstName: emp.first,
                    lastName: emp.last,
                    firstNameTh: emp.firstTh,
                    lastNameTh: emp.lastTh,
                    role: emp.role as any,
                    departmentId: deptId,
                    positionId: posId,
                    department: emp.dept,
                    position: emp.pos,
                    startDate: new Date('2023-01-01'),
                    phone: emp.phone,
                    baseSalary: emp.salary,
                    managerId: null, // Set to null first, will update in second pass
                }
            });
            mockUsers.push(user);
            userMap.set(emp.empId, user.id);
            console.log(`Created user: ${emp.first} (${emp.empId})`);
        } catch (e) {
            console.error(`Error creating ${emp.first}`, e);
        }
    }

    // Second pass: Update managerId relationships
    console.log('Setting up manager relationships...');
    for (const emp of employees) {
        if (!emp.managerId) continue; // CEO has no manager

        const userId = userMap.get(emp.empId);
        const managerId = emp.managerId === 'CEO'
            ? userMap.get('EMP-CEO')
            : userMap.get(emp.managerId);

        if (!userId || !managerId) {
            console.warn(`Cannot set manager for ${emp.empId}: userId=${userId}, managerId=${managerId}`);
            continue;
        }

        try {
            await prisma.user.update({
                where: { id: userId },
                data: { managerId: managerId }
            });
            const managerName = emp.managerId === 'CEO'
                ? 'CEO'
                : employees.find(e => e.empId === emp.managerId)?.first || emp.managerId;
            console.log(`  ✓ ${emp.first} reports to ${managerName}`);
        } catch (e) {
            console.error(`Error setting manager for ${emp.first}`, e);
        }
    }

    // 6. News
    await prisma.news.createMany({
        data: [
            { title: "Annual Company Retreat", titleTh: "ทริปประจำปีบริษัท", content: "Meeting at Phuket...", type: "Important", pinned: true, author: "HR" },
            { title: "New Policy", titleTh: "นโยบายใหม่", content: "Hybrid working is now permanent.", type: "General", pinned: false, author: "Admin" },
        ]
    });

    // 7. Create Leave Requests & Quotas (Before Attendance for consistency)
    console.log('Creating Leave Requests & Quotas...');
    const leaveTypes = await prisma.leaveType.findMany();
    const annualLeave = leaveTypes.find(lt => lt.name === 'Annual Leave');
    const sickLeave = leaveTypes.find(lt => lt.name === 'Sick Leave');

    // Track leaves for attendance generation
    const userLeaves: { userId: number, date: string, type: string }[] = [];

    const today = new Date();

    if (mockUsers.length > 0 && annualLeave && sickLeave) {
        // ... (Leave creation logic populated below)

        // Helper to add leave and track it
        const addLeave = async (userId: number, typeId: number, typeName: string, typeNameTh: string | null, startDaysFromNow: number, endDaysFromNow: number, status: 'PENDING' | 'APPROVED' | 'REJECTED') => {
            const start = new Date(today); start.setDate(start.getDate() + startDaysFromNow);
            const end = new Date(today); end.setDate(end.getDate() + endDaysFromNow);

            await prisma.leaveRequest.create({
                data: {
                    userId, type: typeName, typeTh: typeNameTh, startDate: start, endDate: end, days: (endDaysFromNow - startDaysFromNow) + 1,
                    reason: 'Seed Data Leave', status, approverId: status !== 'PENDING' ? mockUsers[0].id : undefined
                }
            });

            if (status === 'APPROVED') {
                for (let d = startDaysFromNow; d <= endDaysFromNow; d++) {
                    const lDate = new Date(today); lDate.setDate(lDate.getDate() + d);
                    userLeaves.push({ userId, date: lDate.toISOString().split('T')[0], type: 'LEAVE' });
                }
            }
        };

        // Past Approved Sick Leave (Malee)
        await addLeave(mockUsers[2].id, sickLeave.id, sickLeave.name, sickLeave.nameTh, -5, -4, 'APPROVED');

        // Future Pending Annual Leave (Admin)
        await addLeave(mockUsers[0].id, annualLeave.id, annualLeave.name, annualLeave.nameTh, 5, 7, 'PENDING');
    }

    // Create Quotas
    console.log('Creating Leave Quotas...');
    const currentYear = today.getFullYear();
    for (const user of mockUsers) {
        for (const lt of leaveTypes) {
            await prisma.leaveQuota.create({
                data: {
                    userId: user.id,
                    leaveTypeId: lt.id,
                    year: currentYear,
                    quota: lt.quota,
                    used: 0, // In a real app we'd calculate this, but 0 is safe for now or we update based on above leaves
                    remaining: lt.quota
                }
            });
        }
    }

    // 8. Generate Attendance & Payroll
    console.log('Generating Attendance & Payroll...');
    // const today = new Date(); // Already defined
    for (const user of mockUsers) {
        // Payroll (Documents)
        await prisma.payroll.create({
            data: {
                userId: user.id,
                period: "JAN-24",
                month: 1,
                year: 2024,
                fileName: `payslip_jan2024_${user.employeeId}.pdf`,
                fileUrl: "https://example.com/payslip.pdf",
                documentType: "PAYSLIP"
            }
        });

        // Payroll Record
        await prisma.payrollRecord.create({
            data: {
                userId: user.id,
                period: "2024-01",
                month: 1,
                year: 2024,
                baseSalary: 25000 + Math.random() * 50000,
                netSalary: 24000 + Math.random() * 45000,
                status: "PAID"
            }
        });

        // Attendance (30 days)
        for (let d = 30; d >= 0; d--) {
            const date = new Date(today);
            date.setDate(date.getDate() - d);
            if (date.getDay() === 0 || date.getDay() === 6) continue;

            const dateStr = date.toISOString().split('T')[0];
            const isLeave = userLeaves.find(l => l.userId === user.id && l.date === dateStr);

            if (isLeave) {
                await prisma.attendance.create({
                    data: {
                        userId: user.id,
                        date: new Date(date.setHours(0, 0, 0, 0)), // Ensure time is 00:00:00
                        status: 'LEAVE',
                        workHours: 0
                    }
                });
                continue;
            }

            const isAbsent = Math.random() < 0.05;
            if (isAbsent) continue;

            const clockInHour = 8 + (Math.random() * 0.5); // Arrive 08:00-08:30 usually
            const clockIn = new Date(date);
            clockIn.setHours(Math.floor(clockInHour), Math.floor((clockInHour % 1) * 60), 0);

            const clockOutHour = 17 + (Math.random() * 1.0); // Leave 17:00-18:00
            const clockOut = new Date(date);
            clockOut.setHours(Math.floor(clockOutHour), Math.floor((clockOutHour % 1) * 60), 0);

            const recordDate = new Date(date);
            recordDate.setHours(0, 0, 0, 0);

            await prisma.attendance.create({
                data: {
                    userId: user.id,
                    date: recordDate,
                    clockIn,
                    clockOut,
                    status: clockInHour > 9 ? 'LATE' : 'PRESENT',
                    workHours: 8
                }
            });
        }
    }

    // 8. Probation & Resignation (Sample)
    const probUser = mockUsers.find(u => u.firstName === 'Ratana'); // Junior Dev
    if (probUser) {
        await prisma.probation.create({
            data: {
                userId: probUser.id,
                startDate: new Date('2024-01-01'),
                endDate: new Date('2024-04-01'),
                status: 'In Progress'
            }
        });
    }

    const resigUser = mockUsers.find(u => u.firstName === 'Somchai'); // Sales
    if (resigUser) {
        await prisma.resignation.create({
            data: {
                userId: resigUser.id,
                lastWorkingDay: new Date('2024-02-28'),
                reason: 'Moving to new company',
                status: 'Pending'
            }
        });
    }

    // 9. Shifts & TimeGroups
    console.log('Creating Shifts...');
    const morningShift = await prisma.shift.create({
        data: {
            name: "Morning Shift",
            startTime: "08:00",
            endTime: "17:00"
        }
    });



    // 9. Shifts & TimeGroups (Existing code...)


    // 10. Overtime Rules
    console.log('Creating Overtime Rules...');
    await prisma.overtimeRule.createMany({
        data: [
            { title: "Normal Overtime", type: "Normal", description: "1.5x Hourly Rate for weekdays" },
            { title: "Weekend Overtime", type: "Weekend", description: "2.0x Hourly Rate for weekends" },
            { title: "Holiday Overtime", type: "Holiday", description: "3.0x Hourly Rate for public holidays" }
        ]
    });

    // 11. Create Sample Invitations
    console.log('Creating Sample Invitations...');

    // Find admin user from database (not from mockUsers array)
    const adminUser = await prisma.user.findFirst({
        where: { role: 'HR_ADMIN' }
    });

    if (!adminUser) {
        console.warn('No HR_ADMIN user found, skipping invitation creation');
    } else {
        console.log(`Found admin user: ${adminUser.email} (ID: ${adminUser.id})`);

        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30); // Expires in 30 days

        // Sample invitations for new employees
        const sampleInvitations = [
            { email: 'newemployee1@takohr.com' },
            { email: 'newemployee2@takohr.com' },
            { email: 'newemployee3@takohr.com' },
            { email: 'admin@dev.com' }, // Add the email from the image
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
                    console.log(`Invitation for ${invite.email} already exists, skipping`);
                    continue;
                }

                // Check if user already exists
                const existingUser = await prisma.user.findUnique({
                    where: { email: invite.email }
                });

                if (existingUser) {
                    console.log(`User ${invite.email} already exists, skipping invitation`);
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
                console.error(`Error creating invitation for ${invite.email}:`, error);
            }
        }
        console.log(`Created ${createdCount} invitations`);
    }

    // 7. Create Company Location (Default: Bangkok, Thailand)
    console.log('Creating Company Location...');
    await prisma.companyLocation.create({
        data: {
            name: 'Main Office',
            nameTh: 'สำนักงานใหญ่',
            address: 'Bangkok, Thailand',
            lat: 13.7563, // Bangkok coordinates (can be changed to actual office location)
            lng: 100.5018,
            radius: 1000, // 1km radius
            isActive: true
        }
    });
    console.log('✓ Created company location');

    // 12. Create Company Info
    console.log('Creating Company Info...');
    await prisma.company.create({
        data: {
            companyName: 'TakoHR Co., Ltd.',
            currency: 'THB',
            workStartTime: '09:00',
            workEndTime: '18:00',
            timezone: 'Asia/Bangkok',
            // 默认关闭人脸识别，采用「GPS + 自拍」被动验证模式
            faceVerificationEnabled: false,
            businessType: 'Technology',
            businessSize: 'Medium',
            taxPayerName: 'TakoHR Co., Ltd.',
            taxIdNumber: '0123456789012',
            // seed ถือว่าตั้งค่าครบแล้ว เพื่อไม่ให้เด้งเข้า setup wizard
            setupCompletedAt: new Date()
        }
    });
    console.log('✓ Created company info');

    // 14. Create Sample Expenses with Line Items
    console.log('Creating Sample Expenses...');
    if (mockUsers.length > 0) {
        // Sample expense 1: 7-11 receipt with multiple items
        const expense1 = await prisma.expense.create({
            data: {
                userId: mockUsers[3].id, // Prasit
                amount: 145.00,
                date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 3),
                category: 'FOOD',
                description: 'ซื้อของที่ 7-11',
                status: 'APPROVED',
                approverId: mockUsers[2].id, // Malee
                lineItems: {
                    create: [
                        {
                            itemName: 'น้ำดื่ม',
                            quantity: 2,
                            unitPrice: 12.00,
                            amount: 24.00,
                            category: 'FOOD'
                        },
                        {
                            itemName: 'ขนมปัง',
                            quantity: 1,
                            unitPrice: 25.00,
                            amount: 25.00,
                            category: 'FOOD'
                        },
                        {
                            itemName: 'กาแฟ',
                            quantity: 1,
                            unitPrice: 35.00,
                            amount: 35.00,
                            category: 'FOOD'
                        },
                        {
                            itemName: 'ขนม',
                            quantity: 2,
                            unitPrice: 20.50,
                            amount: 41.00,
                            category: 'FOOD'
                        },
                        {
                            itemName: 'นม',
                            quantity: 1,
                            unitPrice: 20.00,
                            amount: 20.00,
                            category: 'FOOD'
                        }
                    ]
                }
            }
        });
        console.log(`✓ Created expense with ${expense1.id} with 5 line items`);

        // Sample expense 2: Travel expense
        const expense2 = await prisma.expense.create({
            data: {
                userId: mockUsers[5].id, // Somchai
                amount: 150.00,
                date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2),
                category: 'TRAVEL',
                description: 'ค่าแท็กซี่',
                status: 'PENDING',
                lineItems: {
                    create: [
                        {
                            itemName: 'ค่าแท็กซี่',
                            quantity: 1,
                            unitPrice: 150.00,
                            amount: 150.00,
                            category: 'TRAVEL'
                        }
                    ]
                }
            }
        });
        console.log(`✓ Created expense ${expense2.id} with 1 line item`);

        // Sample expense 3: Office supplies
        const expense3 = await prisma.expense.create({
            data: {
                userId: mockUsers[4].id, // Ratana
                amount: 350.00,
                date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1),
                category: 'OFFICE_SUPPLIES',
                description: 'ซื้ออุปกรณ์สำนักงาน',
                status: 'APPROVED',
                approverId: mockUsers[2].id,
                lineItems: {
                    create: [
                        {
                            itemName: 'ปากกา',
                            quantity: 5,
                            unitPrice: 15.00,
                            amount: 75.00,
                            category: 'OFFICE_SUPPLIES'
                        },
                        {
                            itemName: 'กระดาษ A4',
                            quantity: 2,
                            unitPrice: 120.00,
                            amount: 240.00,
                            category: 'OFFICE_SUPPLIES'
                        },
                        {
                            itemName: 'คลิปหนีบกระดาษ',
                            quantity: 1,
                            unitPrice: 35.00,
                            amount: 35.00,
                            category: 'OFFICE_SUPPLIES'
                        }
                    ]
                }
            }
        });
        console.log(`✓ Created expense ${expense3.id} with 3 line items`);
    }

    // 15. Duplicate removed


    if (mockUsers.length > 0 && annualLeave && sickLeave) {
        // Pending Request
        await prisma.leaveRequest.create({
            data: {
                userId: mockUsers[0].id, // Admin
                type: annualLeave.name,
                typeTh: annualLeave.nameTh,
                startDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5),
                endDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7),
                days: 3,
                reason: 'Family Vacation',
                status: 'PENDING'
            }
        });

        // Approved Request
        await prisma.leaveRequest.create({
            data: {
                userId: mockUsers[2].id, // Malee
                type: sickLeave.name,
                typeTh: sickLeave.nameTh,
                startDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 5),
                endDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 4),
                days: 2,
                reason: 'Fever',
                status: 'APPROVED',
                approverId: mockUsers[0].id
            }
        });

        // Rejected Request
        await prisma.leaveRequest.create({
            data: {
                userId: mockUsers[4].id, // Ratana
                type: annualLeave.name,
                typeTh: annualLeave.nameTh,
                startDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 10),
                endDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 10),
                days: 1,
                reason: 'Personal errands',
                status: 'REJECTED',
                approverId: mockUsers[2].id
            }
        });
    }

    // 14. Create OT Requests
    console.log('Creating OT Requests...');
    if (mockUsers.length > 0) {
        await prisma.oTRequest.create({
            data: {
                userId: mockUsers[3].id, // Prasit
                date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 2),
                startTime: "18:00",
                endTime: "20:00",
                hours: 2,
                type: "Normal",
                reason: "Urgent project deadline",
                status: 'APPROVED',
                approverId: mockUsers[2].id
            }
        });

        await prisma.oTRequest.create({
            data: {
                userId: mockUsers[4].id, // Ratana
                date: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
                startTime: "18:00",
                endTime: "21:00",
                hours: 3,
                type: "Normal",
                reason: "Server maintenance",
                status: 'PENDING'
            }
        });
    }


    console.log('Creating Notifications...');
    if (mockUsers.length > 0) {
        await prisma.notification.createMany({
            data: [
                {
                    userId: mockUsers[0].id,
                    type: "leave",
                    title: "New Leave Request",
                    message: "Ratana requested Annual Leave",
                    read: false
                },
                {
                    userId: mockUsers[3].id,
                    type: "announcement",
                    title: "Happy New Year!",
                    message: "Company party on Friday",
                    read: true
                }
            ]
        });
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
