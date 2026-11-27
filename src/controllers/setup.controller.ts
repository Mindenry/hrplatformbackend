import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

const parseDateOnly = (value: unknown): Date | null => {
    if (typeof value !== 'string' || !value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

// GET /api/setup/status
export const getSetupStatus = async (_req: AuthRequest, res: Response) => {
    try {
        const [company, location, departments, positions, leaveTypes, employees, holidays, payrollSettings] =
            await Promise.all([
                prisma.company.findFirst(),
                prisma.companyLocation.findFirst({ where: { isActive: true } }),
                prisma.department.count(),
                prisma.position.count(),
                prisma.leaveType.count(),
                prisma.user.count(),
                prisma.holiday.count(),
                prisma.payrollSettings.findUnique({ where: { id: 1 } }),
            ]);

        const hasCompanyProfile = Boolean(company?.companyName && company?.taxIdNumber);

        res.json({
            completed: Boolean(company?.setupCompletedAt),
            hasCompanyProfile,
            company: company
                ? {
                      id: company.id,
                      companyName: company.companyName,
                      taxIdNumber: company.taxIdNumber,
                      phone: company.phone,
                      address: company.address,
                      workStartTime: company.workStartTime,
                      workEndTime: company.workEndTime,
                      timezone: company.timezone,
                      faceVerificationEnabled: company.faceVerificationEnabled,
                  }
                : null,
            location,
            counts: {
                departments,
                positions,
                leaveTypes,
                employees,
                holidays,
            },
            payrollSettings,
        });
    } catch (error: any) {
        logger.error('Get setup status error:', { error: error.message });
        res.status(500).json({ message: 'Error reading setup status', code: 'SERVER_ERROR' });
    }
};

/**
 * POST /api/setup/bootstrap
 * สร้างข้อมูลตั้งต้นทั้งหมดในครั้งเดียว (ใช้ตอนติดตั้งใหม่)
 * ปลอดภัยต่อการกดซ้ำ: ของที่มีอยู่แล้วจะถูกข้าม เว้นแต่ส่ง overwrite=true มาที่ company
 */
export const bootstrap = async (req: AuthRequest, res: Response) => {
    const body = req.body ?? {};
    const companyInput = body.company ?? {};
    const locationInput = body.location ?? {};
    const payrollInput = body.payroll ?? {};

    if (!companyInput.companyName || String(companyInput.companyName).trim().length < 2) {
        return res.status(400).json({
            message: 'company.companyName is required',
            code: 'VALIDATION_ERROR',
        });
    }

    const created = {
        company: false,
        location: false,
        departments: 0,
        positions: 0,
        leaveTypes: 0,
        holidays: 0,
        payrollSettings: false,
    };

    try {
        const company = await prisma.$transaction(async (tx) => {
            const existing = await tx.company.findFirst();

            const companyData = {
                companyName: String(companyInput.companyName).trim(),
                taxIdNumber: companyInput.taxIdNumber ? String(companyInput.taxIdNumber) : undefined,
                taxPayerName: companyInput.taxPayerName ? String(companyInput.taxPayerName) : undefined,
                phone: companyInput.phone ? String(companyInput.phone) : undefined,
                address: companyInput.address ? String(companyInput.address) : undefined,
                workStartTime: companyInput.workStartTime ? String(companyInput.workStartTime) : undefined,
                workEndTime: companyInput.workEndTime ? String(companyInput.workEndTime) : undefined,
                timezone: companyInput.timezone ? String(companyInput.timezone) : undefined,
                faceVerificationEnabled:
                    typeof companyInput.faceVerificationEnabled === 'boolean'
                        ? companyInput.faceVerificationEnabled
                        : undefined,
            };

            const saved = existing
                ? await tx.company.update({ where: { id: existing.id }, data: companyData })
                : await tx.company.create({ data: companyData });
            created.company = !existing;

            // ที่ตั้งสำนักงาน (ใช้ตรวจ geofence ตอนลงเวลา)
            if (locationInput.lat !== undefined && locationInput.lng !== undefined) {
                const lat = Number(locationInput.lat);
                const lng = Number(locationInput.lng);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    const activeLocation = await tx.companyLocation.findFirst({ where: { isActive: true } });
                    const locationData = {
                        name: String(locationInput.name ?? 'Main Office'),
                        nameTh: locationInput.nameTh ? String(locationInput.nameTh) : undefined,
                        address: String(locationInput.address ?? ''),
                        lat,
                        lng,
                        radius: Number(locationInput.radius ?? 500) || 500,
                        isActive: true,
                    };

                    if (activeLocation) {
                        await tx.companyLocation.update({ where: { id: activeLocation.id }, data: locationData });
                    } else {
                        await tx.companyLocation.create({ data: locationData });
                    }
                    created.location = true;
                }
            }

            const departmentIdByName = new Map<string, number>();
            for (const department of asArray<Record<string, unknown>>(body.departments)) {
                const name = String(department.name ?? '').trim();
                if (!name) continue;
                const exists = await tx.department.findFirst({ where: { name } });
                if (exists) {
                    departmentIdByName.set(name, exists.id);
                    continue;
                }
                const savedDepartment = await tx.department.create({
                    data: { name, nameTh: department.nameTh ? String(department.nameTh) : undefined },
                });
                departmentIdByName.set(name, savedDepartment.id);
                created.departments += 1;
            }

            // แผนกที่มีอยู่เดิมก็ต้องอยู่ใน map ด้วย (กรณี bootstrap ซ้ำ)
            for (const department of await tx.department.findMany({ select: { id: true, name: true } })) {
                if (!departmentIdByName.has(department.name)) {
                    departmentIdByName.set(department.name, department.id);
                }
            }

            const fallbackDepartmentId = departmentIdByName.values().next().value as number | undefined;

            for (const position of asArray<Record<string, unknown>>(body.positions)) {
                const name = String(position.name ?? '').trim();
                if (!name) continue;
                const exists = await tx.position.findFirst({ where: { name } });
                if (exists) continue;

                const departmentName = position.department ? String(position.department) : '';
                const departmentId =
                    (departmentName ? departmentIdByName.get(departmentName) : undefined) ?? fallbackDepartmentId;

                if (!departmentId) {
                    // ยังไม่มีแผนกเลย ข้ามตำแหน่งไปก่อน (wizard บังคับสร้างแผนกขั้นต่ำหนึ่งแผนก)
                    continue;
                }

                await tx.position.create({
                    data: {
                        name,
                        nameTh: position.nameTh ? String(position.nameTh) : undefined,
                        level: Number(position.level ?? 1) || 1,
                        departmentId,
                    },
                });
                created.positions += 1;
            }

            for (const leaveType of asArray<Record<string, unknown>>(body.leaveTypes)) {                const name = String(leaveType.name ?? '').trim();
                if (!name) continue;
                const exists = await tx.leaveType.findFirst({ where: { name } });
                if (exists) continue;
                await tx.leaveType.create({
                    data: {
                        name,
                        nameTh: leaveType.nameTh ? String(leaveType.nameTh) : undefined,
                        quota: Number(leaveType.quota ?? 0) || 0,
                        paidLeave: leaveType.paidLeave !== false,
                        carryOver: leaveType.carryOver === true,
                    },
                });
                created.leaveTypes += 1;
            }

            // กะทำงานเริ่มต้น 1 กะ + กลุ่มเวลา ให้ระบบตารางงานใช้งานได้ทันที
            if (body.createDefaultShift !== false) {
                const existingShift = await tx.shift.findFirst();
                if (!existingShift) {
                    const shift = await tx.shift.create({
                        data: {
                            name: 'Morning Shift',
                            startTime: String(companyInput.workStartTime ?? '09:00'),
                            endTime: String(companyInput.workEndTime ?? '18:00'),
                        },
                    });
                    await tx.timeGroup.create({
                        data: { name: 'Standard', nameTh: 'เวลาทำงานมาตรฐาน', shiftId: shift.id },
                    });
                }
            }

            for (const holiday of asArray<Record<string, unknown>>(body.holidays)) {
                const date = parseDateOnly(holiday.date);
                if (!date) continue;
                const exists = await tx.holiday.findUnique({ where: { date } });
                if (exists) continue;
                await tx.holiday.create({
                    data: {
                        date,
                        name: String(holiday.name ?? 'Holiday'),
                        nameTh: holiday.nameTh ? String(holiday.nameTh) : undefined,
                        isRecurring: holiday.isRecurring === true,
                    },
                });
                created.holidays += 1;
            }

            // ค่าตั้งเงินเดือน: สร้างแถวเดียวถ้ายังไม่มี (ใช้ค่า default ของ schema)
            const existingSettings = await tx.payrollSettings.findUnique({ where: { id: 1 } });
            if (!existingSettings) {
                const numeric: Record<string, number> = {};
                for (const key of [
                    'socialSecurityRate',
                    'socialSecurityMaxBase',
                    'socialSecurityMinBase',
                    'otRateWeekday',
                    'otRateHoliday',
                    'otRateRestDay',
                    'wageDaysPerMonth',
                    'workingDaysPerMonth',
                    'workingHoursPerDay',
                    'lateGraceMinutes',
                    'lateDeductionPerMinute',
                    'personalAllowance',
                    'expenseAllowanceRate',
                    'expenseAllowanceMax',
                ]) {
                    const value = Number(payrollInput[key]);
                    if (Number.isFinite(value) && value >= 0) numeric[key] = value;
                }
                await tx.payrollSettings.create({ data: { id: 1, ...numeric } });
                created.payrollSettings = true;
            }

            return saved;
        });

        logger.info('Setup bootstrap completed', { companyId: company.id, by: req.user?.id, created });

        res.status(201).json({ success: true, companyId: company.id, created });
    } catch (error: any) {
        logger.error('Setup bootstrap error:', { error: error.message, stack: error.stack });
        res.status(500).json({ message: 'Setup failed', code: 'SERVER_ERROR' });
    }
};

// POST /api/setup/complete
export const completeSetup = async (req: AuthRequest, res: Response) => {
    try {
        const company = await prisma.company.findFirst();
        if (!company) {
            return res.status(400).json({ message: 'Company profile not found', code: 'NOT_SETUP' });
        }

        const updated = await prisma.company.update({
            where: { id: company.id },
            data: { setupCompletedAt: new Date() },
        });

        res.json({ success: true, setupCompletedAt: updated.setupCompletedAt });
    } catch (error: any) {
        logger.error('Complete setup error:', { error: error.message });
        res.status(500).json({ message: 'Error completing setup', code: 'SERVER_ERROR' });
    }
};

// GET /api/setup/public — ใช้ตอนติดตั้งใหม่ ยังไม่มีใครล็อกอินได้
export const getPublicStatus = async (_req: AuthRequest, res: Response) => {
    try {
        const [users, company] = await Promise.all([prisma.user.count(), prisma.company.findFirst()]);
        res.json({
            hasUsers: users > 0,
            completed: Boolean(company?.setupCompletedAt),
        });
    } catch (error: any) {
        logger.error('Get public setup status error:', { error: error.message });
        res.status(500).json({ message: 'Error reading setup status', code: 'SERVER_ERROR' });
    }
};

// POST /api/setup/first-admin — สร้างผู้ดูแลคนแรกได้เฉพาะเมื่อยังไม่มีผู้ใช้ในระบบ
export const createFirstAdmin = async (req: AuthRequest, res: Response) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const firstName = String(req.body?.firstName ?? '').trim();
    const lastName = String(req.body?.lastName ?? '').trim();

    if (!email || !email.includes('@')) {
        return res.status(400).json({ message: 'Valid email is required', code: 'VALIDATION_ERROR' });
    }
    if (password.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters', code: 'VALIDATION_ERROR' });
    }

    try {
        const users = await prisma.user.count();
        if (users > 0) {
            return res.status(403).json({ message: 'System already has users', code: 'ALREADY_INITIALIZED' });
        }

        const bcrypt = await import('bcryptjs');
        const hashed = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                employeeId: req.body?.employeeId ? String(req.body.employeeId) : 'EMP-001',
                email,
                password: hashed,
                firstName: firstName || 'Admin',
                lastName: lastName || 'User',
                role: 'HR_ADMIN',
            },
            select: { id: true, email: true, firstName: true, lastName: true, role: true },
        });

        logger.info('First admin created', { userId: user.id, email });

        res.status(201).json({ success: true, user });
    } catch (error: any) {
        logger.error('Create first admin error:', { error: error.message, email });
        res.status(500).json({ message: 'Error creating admin', code: 'SERVER_ERROR' });
    }
};
