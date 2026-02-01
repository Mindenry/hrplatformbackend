"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
function main() {
    return __awaiter(this, void 0, void 0, function* () {
        console.log('Start seeding...');
        const password = yield bcryptjs_1.default.hash('password123', 10);
        // 1. Clean Database
        console.log('Cleaning existing data...');
        try {
            yield prisma.payrollRecord.deleteMany();
            yield prisma.payroll.deleteMany();
            yield prisma.probation.deleteMany();
            yield prisma.resignation.deleteMany();
            yield prisma.leaveRequest.deleteMany();
            yield prisma.attendance.deleteMany();
            yield prisma.oTRequest.deleteMany();
            yield prisma.notification.deleteMany();
            yield prisma.news.deleteMany();
            yield prisma.timeGroup.deleteMany(); // Delete Child first
            yield prisma.shift.deleteMany();
            yield prisma.user.deleteMany();
            yield prisma.position.deleteMany();
            yield prisma.department.deleteMany();
            yield prisma.leaveType.deleteMany();
        }
        catch (e) {
            console.warn("Some tables might not exist yet, continuing...", e);
        }
        // 2. Create Departments
        console.log('Creating Departments & Positions...');
        const deptDev = yield prisma.department.create({ data: { name: 'Engineering', nameTh: 'วิศวกรรม' } });
        const deptHR = yield prisma.department.create({ data: { name: 'Human Resources', nameTh: 'ทรัพยากรบุคคล' } });
        const deptSales = yield prisma.department.create({ data: { name: 'Sales', nameTh: 'ฝ่ายขาย' } });
        const deptMkt = yield prisma.department.create({ data: { name: 'Marketing', nameTh: 'การตลาด' } });
        const deptAcc = yield prisma.department.create({ data: { name: 'Accounting', nameTh: 'บัญชี' } });
        // Map for easy lookup
        const deptMap = new Map([
            ['Engineering', deptDev.id],
            ['Human Resources', deptHR.id],
            ['Sales', deptSales.id],
            ['Marketing', deptMkt.id],
            ['Accounting', deptAcc.id]
        ]);
        // 3. Create Positions
        const posDevMgr = yield prisma.position.create({ data: { name: 'Engineering Manager', nameTh: 'ผู้จัดการฝ่ายวิศวกรรม', departmentId: deptDev.id, level: 4 } });
        const posDevSen = yield prisma.position.create({ data: { name: 'Senior Developer', nameTh: 'นักพัฒนาอาวุโส', departmentId: deptDev.id, level: 3 } });
        const posDevJun = yield prisma.position.create({ data: { name: 'Junior Developer', nameTh: 'นักพัฒนา', departmentId: deptDev.id, level: 2 } });
        const posDevOps = yield prisma.position.create({ data: { name: 'DevOps Engineer', nameTh: 'วิศวกร DevOps', departmentId: deptDev.id, level: 3 } });
        const posQA = yield prisma.position.create({ data: { name: 'QA Engineer', nameTh: 'วิศวกร QA', departmentId: deptDev.id, level: 2 } });
        const posHRMgr = yield prisma.position.create({ data: { name: 'HR Manager', nameTh: 'ผู้จัดการฝ่ายบุคคล', departmentId: deptHR.id, level: 4 } });
        const posRecruiter = yield prisma.position.create({ data: { name: 'Recruiter', nameTh: 'สรรหาบุคลากร', departmentId: deptHR.id, level: 2 } });
        const posSalesMgr = yield prisma.position.create({ data: { name: 'Sales Manager', nameTh: 'ผู้จัดการฝ่ายขาย', departmentId: deptSales.id, level: 4 } });
        const posSalesExec = yield prisma.position.create({ data: { name: 'Sales Executive', nameTh: 'ผู้บริหารงานขาย', departmentId: deptSales.id, level: 2 } });
        const posSalesSup = yield prisma.position.create({ data: { name: 'Sales Support', nameTh: 'ธุรการฝ่ายขาย', departmentId: deptSales.id, level: 1 } });
        const posMktMgr = yield prisma.position.create({ data: { name: 'Marketing Manager', nameTh: 'ผู้จัดการการตลาด', departmentId: deptMkt.id, level: 4 } });
        const posMktOff = yield prisma.position.create({ data: { name: 'Marketing Officer', nameTh: 'เจ้าหน้าที่การตลาด', departmentId: deptMkt.id, level: 2 } });
        const posGraphic = yield prisma.position.create({ data: { name: 'Graphic Designer', nameTh: 'กราฟิกดีไซเนอร์', departmentId: deptMkt.id, level: 2 } });
        const posAcc = yield prisma.position.create({ data: { name: 'Accountant', nameTh: 'นักบัญชี', departmentId: deptAcc.id, level: 2 } });
        const posFin = yield prisma.position.create({ data: { name: 'Finance Officer', nameTh: 'เจ้าหน้าที่การเงิน', departmentId: deptAcc.id, level: 2 } });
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
        yield prisma.leaveType.createMany({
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
            { empId: 'EMP-000', first: 'Admin', last: 'User', firstTh: 'แอดมิน', lastTh: 'ผู้ดูแลระบบ', email: 'admin@takohr.com', role: 'HR_ADMIN', dept: 'Human Resources', pos: 'HR Manager', phone: '081-000-0000', salary: 100000 },
            { empId: 'EMP-001', first: 'Somsak', last: 'Jaidee', firstTh: 'สมศักดิ์', lastTh: 'ใจดี', email: 'somsak@takohr.com', role: 'HR_ADMIN', dept: 'Human Resources', pos: 'HR Manager', phone: '081-111-1234', salary: 85000 },
            { empId: 'EMP-002', first: 'Malee', last: 'Rakthai', firstTh: 'มาลี', lastTh: 'รักไทย', email: 'malee@takohr.com', role: 'MANAGER', dept: 'Engineering', pos: 'Engineering Manager', phone: '089-222-3456', salary: 120000 },
            { empId: 'EMP-003', first: 'Prasit', last: 'Jobdee', firstTh: 'ประสิทธิ์', lastTh: 'จบดี', email: 'prasit@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'Senior Developer', phone: '086-333-4567', salary: 75000 },
            { empId: 'EMP-004', first: 'Ratana', last: 'Maneerat', firstTh: 'รัตนา', lastTh: 'มณีรัตน์', email: 'ratana@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'Junior Developer', phone: '081-444-5678', salary: 35000 },
            { empId: 'EMP-005', first: 'Somchai', last: 'Khayan', firstTh: 'สมชาย', lastTh: 'ขยัน', email: 'somchai@takohr.com', role: 'EMPLOYEE', dept: 'Sales', pos: 'Sales Executive', phone: '090-555-6789', salary: 45000 },
            { empId: 'EMP-006', first: 'Nipa', last: 'Srisuk', firstTh: 'นิภา', lastTh: 'ศรีสุข', email: 'nipa@takohr.com', role: 'EMPLOYEE', dept: 'Marketing', pos: 'Marketing Officer', phone: '089-666-7890', salary: 40000 },
            { empId: 'EMP-007', first: 'Wichai', last: 'Kengmak', firstTh: 'วิชัย', lastTh: 'เก่งมาก', email: 'wichai@takohr.com', role: 'MANAGER', dept: 'Sales', pos: 'Sales Manager', phone: '081-777-8901', salary: 95000 },
            { empId: 'EMP-008', first: 'Kanya', last: 'Jingjai', firstTh: 'กัญญา', lastTh: 'จริงใจ', email: 'kanya@takohr.com', role: 'EMPLOYEE', dept: 'Accounting', pos: 'Accountant', phone: '086-888-9012', salary: 50000 },
            { empId: 'EMP-009', first: 'Thongchai', last: 'Meechok', firstTh: 'ธงชัย', lastTh: 'มีโชค', email: 'thongchai@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'DevOps Engineer', phone: '090-999-0123', salary: 80000 },
            { empId: 'EMP-010', first: 'Pim', last: 'Suayngam', firstTh: 'พิม', lastTh: 'สวยงาม', email: 'pim@takohr.com', role: 'EMPLOYEE', dept: 'Human Resources', pos: 'Recruiter', phone: '081-000-1122', salary: 38000 },
            { empId: 'EMP-011', first: 'Arthit', last: 'Tawan', firstTh: 'อาทิตย์', lastTh: 'ตะวัน', email: 'arthit@takohr.com', role: 'EMPLOYEE', dept: 'Marketing', pos: 'Graphic Designer', phone: '089-111-2233', salary: 42000 },
            { empId: 'EMP-012', first: 'Siriporn', last: 'Wongsa', firstTh: 'ศิริพร', lastTh: 'วงษา', email: 'siriporn@takohr.com', role: 'EMPLOYEE', dept: 'Accounting', pos: 'Finance Officer', phone: '086-222-3344', salary: 48000 },
            { empId: 'EMP-013', first: 'Nawat', last: 'Kaewta', firstTh: 'ณวัฒน์', lastTh: 'แก้วตา', email: 'nawat@takohr.com', role: 'EMPLOYEE', dept: 'Engineering', pos: 'QA Engineer', phone: '090-333-4455', salary: 55000 },
            { empId: 'EMP-014', first: 'Chaba', last: 'Dokmai', firstTh: 'ชบา', lastTh: 'ดอกไม้', email: 'chaba@takohr.com', role: 'EMPLOYEE', dept: 'Sales', pos: 'Sales Support', phone: '081-444-5566', salary: 30000 },
            { empId: 'EMP-015', first: 'Vikrom', last: 'Wongpetch', firstTh: 'วิกรม', lastTh: 'วงศ์เพชร', email: 'vikrom@takohr.com', role: 'MANAGER', dept: 'Marketing', pos: 'Marketing Manager', phone: '089-555-6677', salary: 90000 }
        ];
        const mockUsers = [];
        for (const emp of employees) {
            const deptId = deptMap.get(emp.dept);
            const posId = posMap.get(emp.pos);
            if (!deptId || !posId) {
                console.error(`Missing Dept/Pos for ${emp.first}: ${emp.dept}/${emp.pos}`);
                continue;
            }
            try {
                const user = yield prisma.user.upsert({
                    where: { email: emp.email },
                    update: {
                        firstName: emp.first,
                        lastName: emp.last,
                        firstNameTh: emp.firstTh,
                        lastNameTh: emp.lastTh,
                        employeeId: emp.empId,
                        role: emp.role,
                        departmentId: deptId,
                        positionId: posId,
                        department: emp.dept,
                        position: emp.pos,
                        startDate: new Date('2023-01-01'),
                        phone: emp.phone,
                    },
                    create: {
                        employeeId: emp.empId,
                        email: emp.email,
                        password: password,
                        firstName: emp.first,
                        lastName: emp.last,
                        firstNameTh: emp.firstTh,
                        lastNameTh: emp.lastTh,
                        role: emp.role,
                        departmentId: deptId,
                        positionId: posId,
                        department: emp.dept,
                        position: emp.pos,
                        startDate: new Date('2023-01-01'),
                        phone: emp.phone,
                    }
                });
                mockUsers.push(user);
                console.log(`Created user: ${emp.first}`);
            }
            catch (e) {
                console.error(`Error creating ${emp.first}`, e);
            }
        }
        // 6. News
        yield prisma.news.createMany({
            data: [
                { title: "Annual Company Retreat", titleTh: "ทริปประจำปีบริษัท", content: "Meeting at Phuket...", type: "Important", pinned: true, author: "HR" },
                { title: "New Policy", titleTh: "นโยบายใหม่", content: "Hybrid working is now permanent.", type: "General", pinned: false, author: "Admin" },
            ]
        });
        // 7. Generate Attendance & Payroll
        console.log('Generating Attendance & Payroll...');
        const today = new Date();
        for (const user of mockUsers) {
            // Payroll (Last Month)
            yield prisma.payrollRecord.create({
                data: {
                    userId: user.id,
                    period: "2024-01",
                    baseSalary: 25000 + Math.random() * 50000,
                    netSalary: 24000 + Math.random() * 45000,
                    status: "Paid"
                }
            });
            // Attendance (30 days)
            for (let d = 30; d >= 0; d--) {
                const date = new Date(today);
                date.setDate(date.getDate() - d);
                if (date.getDay() === 0 || date.getDay() === 6)
                    continue;
                const isAbsent = Math.random() < 0.05;
                if (isAbsent)
                    continue;
                const clockInHour = 8 + (Math.random() * 0.5); // Arrive 08:00-08:30 usually
                const clockIn = new Date(date);
                clockIn.setHours(Math.floor(clockInHour), Math.floor((clockInHour % 1) * 60), 0);
                const clockOutHour = 17 + (Math.random() * 1.0); // Leave 17:00-18:00
                const clockOut = new Date(date);
                clockOut.setHours(Math.floor(clockOutHour), Math.floor((clockOutHour % 1) * 60), 0);
                const recordDate = new Date(date);
                recordDate.setHours(0, 0, 0, 0);
                yield prisma.attendance.create({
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
            yield prisma.probation.create({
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
            yield prisma.resignation.create({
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
        const morningShift = yield prisma.shift.create({
            data: {
                name: "Morning Shift",
                nameTh: "กะเช้า",
                startTime: "08:00",
                endTime: "17:00",
                breakStart: "12:00",
                breakEnd: "13:00",
                workDays: [1, 2, 3, 4, 5],
                isDefault: true
            }
        });
        const timeGroupA = yield prisma.timeGroup.create({
            data: {
                name: "Group A",
                nameTh: "กลุ่ม A",
                description: "Standard Office Hours",
                shiftId: morningShift.id
            }
        });
        // Assign everyone to Time Group A
        const userIds = mockUsers.map(u => u.id);
        if (userIds.length > 0) {
            yield prisma.user.updateMany({
                where: { id: { in: userIds } },
                data: { timeGroupId: timeGroupA.id }
            });
        }
        console.log('Seeding complete');
    });
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(() => __awaiter(void 0, void 0, void 0, function* () {
    yield prisma.$disconnect();
}));
