import { Response } from 'express';
import path from 'path';
import fs from 'fs';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import { calculatePayroll, calculateSeverance, DEFAULT_RULES, PayrollRules } from '../services/payroll.service';
import { generatePayslipPDF } from '../utils/pdfGenerator';
import jwt from 'jsonwebtoken';

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const parsePeriod = (monthRaw: unknown, yearRaw: unknown) => {
    const now = new Date();
    const month = Number(monthRaw ?? now.getMonth() + 1);
    const year = Number(yearRaw ?? now.getFullYear());

    if (!Number.isInteger(month) || month < 1 || month > 12) return null;
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return null;

    return { month, year, period: `${year}-${String(month).padStart(2, '0')}` };
};

const monthRange = (year: number, month: number) => ({
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
});

const loadRules = async (): Promise<PayrollRules> => {
    const settings =
        (await prisma.payrollSettings.findUnique({ where: { id: 1 } })) ??
        (await prisma.payrollSettings.create({ data: { id: 1 } }));

    return {
        socialSecurityRate: settings.socialSecurityRate,
        socialSecurityMaxBase: settings.socialSecurityMaxBase,
        socialSecurityMinBase: settings.socialSecurityMinBase,
        otRateWeekday: settings.otRateWeekday,
        otRateHoliday: settings.otRateHoliday,
        otRateRestDay: settings.otRateRestDay,
        workingDaysPerMonth: settings.workingDaysPerMonth,
        workingHoursPerDay: settings.workingHoursPerDay,
        wageDaysPerMonth: settings.wageDaysPerMonth,
        lateGraceMinutes: settings.lateGraceMinutes,
        lateDeductionPerMinute: settings.lateDeductionPerMinute,
        personalAllowance: settings.personalAllowance,
        expenseAllowanceRate: settings.expenseAllowanceRate,
        expenseAllowanceMax: settings.expenseAllowanceMax,
        providentFundRate: settings.providentFundRate,
    };
};

// GET /api/payroll/settings
export const getSettings = async (_req: AuthRequest, res: Response) => {
    try {
        const settings =
            (await prisma.payrollSettings.findUnique({ where: { id: 1 } })) ??
            (await prisma.payrollSettings.create({ data: { id: 1 } }));
        res.json(settings);
    } catch (error: any) {
        logger.error('Get payroll settings error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching payroll settings', code: 'SERVER_ERROR' });
    }
};

// PUT /api/payroll/settings
export const updateSettings = async (req: AuthRequest, res: Response) => {
    try {
        const allowed = [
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
            'providentFundRate',
        ] as const;

        const data: Record<string, number> = {};
        for (const key of allowed) {
            const value = Number(req.body?.[key]);
            if (req.body?.[key] !== undefined && Number.isFinite(value) && value >= 0) {
                data[key] = value;
            }
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ message: 'No valid settings provided', code: 'VALIDATION_ERROR' });
        }

        const settings = await prisma.payrollSettings.upsert({
            where: { id: 1 },
            create: { id: 1, ...data },
            update: data,
        });

        res.json(settings);
    } catch (error: any) {
        logger.error('Update payroll settings error:', { error: error.message });
        res.status(500).json({ message: 'Error updating payroll settings', code: 'SERVER_ERROR' });
    }
};

/**
 * POST /api/payroll/generate  { month, year, overwrite? }
 * คำนวณเงินเดือนทั้งบริษัทของงวดนั้น (สถานะ DRAFT) — รันซ้ำได้ถ้ายังไม่อนุมัติ
 */
export const generatePayroll = async (req: AuthRequest, res: Response) => {
    const periodInput = parsePeriod(req.body?.month, req.body?.year);
    if (!periodInput) {
        return res.status(400).json({ message: 'month (1-12) and year are required', code: 'VALIDATION_ERROR' });
    }

    const { month, year, period } = periodInput;
    const { start, end } = monthRange(year, month);

    try {
        const rules = await loadRules();
        const settings = await prisma.payrollSettings.findUnique({ where: { id: 1 } });

        const users = await prisma.user.findMany({
            select: {
                id: true,
                employeeId: true,
                firstName: true,
                lastName: true,
                baseSalary: true,
                taxDeductionsYearly: true,
                taxSpouse: true,
                taxChildren: true,
                taxParents: true,
                lifeInsurance: true,
                healthInsurance: true,
                mortgageInterest: true,
                timeGroup: { select: { shift: { select: { startTime: true } } } },
            },
        });

        const [overtimes, leaves, attendances, existing, holidays] = await Promise.all([
            prisma.oTRequest.findMany({
                where: { date: { gte: start, lt: end }, status: 'APPROVED' },
                select: { userId: true, hours: true, type: true, date: true },
            }),
            prisma.leaveRequest.findMany({
                where: { startDate: { lt: end }, endDate: { gte: start }, status: 'APPROVED' },
                select: { userId: true, type: true, days: true },
            }),
            prisma.attendance.findMany({
                where: { date: { gte: start, lt: end } },
                select: { userId: true, status: true, clockIn: true },
            }),
            prisma.payrollRecord.findMany({
                where: { year, month },
                select: { id: true, userId: true, status: true },
            }),
            prisma.holiday.findMany({
                where: { date: { gte: start, lt: end } },
                select: { date: true },
            }),
        ]);

        // วันหยุดในเดือนนี้ (ใช้แยกอัตรา OT)
        const holidayKeys = new Set(holidays.map((row) => row.date.toISOString().slice(0, 10)));

        const company = await prisma.company.findFirst({ select: { workStartTime: true } });

        // ยอดเงินได้/ภาษีที่หักไปแล้วของเดือนก่อน ๆ ในปีเดียวกัน (สำหรับภาษีแบบสะสม)
        const priorRecords = await prisma.payrollRecord.findMany({
            where: { year, month: { lt: month } },
            select: { userId: true, grossSalary: true, personalIncomeTax: true },
        });
        const ytdByUser = new Map<number, { gross: number; tax: number; months: number }>();
        for (const record of priorRecords) {
            const current = ytdByUser.get(record.userId) ?? { gross: 0, tax: 0, months: 0 };
            current.gross += record.grossSalary;
            current.tax += record.personalIncomeTax;
            current.months += 1;
            ytdByUser.set(record.userId, current);
        }

        const leaveTypes = await prisma.leaveType.findMany({ select: { name: true, nameTh: true, paidLeave: true } });
        const unpaidLeaveNames = new Set(
            leaveTypes.filter((type) => !type.paidLeave).flatMap((type) => [type.name, type.nameTh].filter(Boolean) as string[])
        );

        const existingByUser = new Map(existing.map((record) => [record.userId, record]));
        const results: Array<{ userId: number; employeeId: string; netSalary: number; skipped?: string }> = [];

        for (const user of users) {
            const current = existingByUser.get(user.id);
            if (current && current.status !== 'DRAFT' && !req.body?.overwrite) {
                results.push({ userId: user.id, employeeId: user.employeeId, netSalary: 0, skipped: 'ALREADY_FINALIZED' });
                continue;
            }

            const userOt = overtimes.filter((ot) => ot.userId === user.id);

            // แยกชั่วโมง OT ตามประเภทวัน (วันหยุดนักขัตฤกษ์ / วันหยุดพักผ่อน / วันทำงาน)
            let overtimeWeekdayHours = 0;
            let overtimeRestDayHours = 0;
            let overtimeHolidayHours = 0;

            for (const ot of userOt) {
                const dateKey = ot.date.toISOString().slice(0, 10);
                const dayOfWeek = ot.date.getUTCDay(); // 0 = อาทิตย์, 6 = เสาร์

                if (holidayKeys.has(dateKey)) {
                    overtimeHolidayHours += ot.hours;
                } else if (/holiday/i.test(ot.type)) {
                    overtimeHolidayHours += ot.hours;
                } else if (dayOfWeek === 0 || dayOfWeek === 6 || /weekend|rest/i.test(ot.type)) {
                    overtimeRestDayHours += ot.hours;
                } else {
                    overtimeWeekdayHours += ot.hours;
                }
            }

            const overtimeHours = round2(overtimeWeekdayHours + overtimeRestDayHours + overtimeHolidayHours);

            const unpaidLeaveDays = round2(
                leaves
                    .filter((leave) => leave.userId === user.id && unpaidLeaveNames.has(leave.type))
                    .reduce((sum, leave) => sum + leave.days, 0)
            );

            const absentDays = attendances.filter(
                (attendance) => attendance.userId === user.id && attendance.status === 'ABSENT'
            ).length;

            // นาทีสาย: เทียบเวลาเข้างานจริงกับเวลาเริ่มกะ (หรือเวลาเริ่มงานของบริษัท)
            const shiftStart = user.timeGroup?.shift?.startTime || company?.workStartTime || '09:00';
            const [shiftHour, shiftMinute] = shiftStart.split(':').map(Number);
            let lateMinutes = 0;

            for (const attendance of attendances) {
                if (attendance.userId !== user.id || attendance.status !== 'LATE' || !attendance.clockIn) continue;

                // clockIn เก็บเป็น UTC → แปลงเป็นเวลาไทย (UTC+7)
                const local = new Date(attendance.clockIn.getTime() + 7 * 60 * 60 * 1000);
                const minutes =
                    (local.getUTCHours() - (shiftHour || 9)) * 60 + (local.getUTCMinutes() - (shiftMinute || 0));
                if (minutes > 0) lateMinutes += minutes;
            }

            // ยอดสะสมต้นปีสำหรับภาษีแบบสะสม
            const ytdRows = ytdByUser.get(user.id) ?? { gross: 0, tax: 0, months: 0 };

            const calculated = calculatePayroll(
                {
                    baseSalary: user.baseSalary || 0,
                    overtimeWeekdayHours,
                    overtimeRestDayHours,
                    overtimeHolidayHours,
                    unpaidLeaveDays,
                    absentDays,
                    lateMinutes,
                    taxProfile: {
                        spouse: user.taxSpouse,
                        children: user.taxChildren,
                        parents: user.taxParents,
                        lifeInsurance: user.lifeInsurance,
                        healthInsurance: user.healthInsurance,
                        mortgageInterest: user.mortgageInterest,
                        declared: user.taxDeductionsYearly || 0,
                    },
                    yearToDate:
                        ytdRows.months > 0
                            ? {
                                  gross: ytdRows.gross,
                                  taxWithheld: ytdRows.tax,
                                  monthsElapsed: Math.min(12, ytdRows.months + 1),
                              }
                            : { gross: 0, taxWithheld: 0, monthsElapsed: Math.min(12, month) },
                },
                rules
            );

            const record = await prisma.payrollRecord.upsert({
                where: { userId_year_month: { userId: user.id, year, month } },
                create: {
                    userId: user.id,
                    period,
                    month,
                    year,
                    baseSalary: calculated.baseSalary,
                    allowances: calculated.allowances,
                    bonus: calculated.bonus,
                    overtime: calculated.overtimePay,
                    overtimeHours: overtimeHours,
                    unpaidLeaveDays: calculated.breakdown.unpaidLeaveDays,
                    unpaidLeaveDeduction: calculated.unpaidLeaveDeduction,
                    absentDays: calculated.breakdown.absentDays,
                    lateDeduction: calculated.lateDeduction,
                    grossSalary: calculated.grossSalary,
                    socialSecurity: calculated.socialSecurity,
                    providentFund: calculated.providentFund,
                    personalIncomeTax: calculated.personalIncomeTax,
                    netSalary: calculated.netSalary,
                    deductions: round2(calculated.socialSecurity + calculated.providentFund + calculated.personalIncomeTax),
                    breakdown: calculated.breakdown as any,
                    status: 'DRAFT',
                },
                update: {
                    period,
                    baseSalary: calculated.baseSalary,
                    allowances: calculated.allowances,
                    bonus: calculated.bonus,
                    overtime: calculated.overtimePay,
                    overtimeHours: overtimeHours,
                    unpaidLeaveDays: calculated.breakdown.unpaidLeaveDays,
                    unpaidLeaveDeduction: calculated.unpaidLeaveDeduction,
                    absentDays: calculated.breakdown.absentDays,
                    lateDeduction: calculated.lateDeduction,
                    grossSalary: calculated.grossSalary,
                    socialSecurity: calculated.socialSecurity,
                    providentFund: calculated.providentFund,
                    personalIncomeTax: calculated.personalIncomeTax,
                    netSalary: calculated.netSalary,
                    deductions: round2(calculated.socialSecurity + calculated.providentFund + calculated.personalIncomeTax),
                    breakdown: calculated.breakdown as any,
                    status: 'DRAFT',
                    approvedAt: null,
                    approvedById: null,
                },
            });

            results.push({ userId: user.id, employeeId: user.employeeId, netSalary: record.netSalary });
        }

        logger.info('Payroll generated', { period, count: results.length, by: req.user?.id });

        res.json({
            period,
            month,
            year,
            generated: results.filter((row) => !row.skipped).length,
            skipped: results.filter((row) => row.skipped).length,
            records: results,
        });
    } catch (error: any) {
        logger.error('Generate payroll error:', { error: error.message, period });
        res.status(500).json({ message: 'Error generating payroll', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll?month=&year=
export const listPayroll = async (req: AuthRequest, res: Response) => {
    const periodInput = parsePeriod(req.query.month, req.query.year);
    if (!periodInput) {
        return res.status(400).json({ message: 'month and year are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const records = await prisma.payrollRecord.findMany({
            where: { year: periodInput.year, month: periodInput.month },
            include: {
                user: {
                    select: {
                        id: true,
                        employeeId: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        department: true,
                        position: true,
                    },
                },
            },
            orderBy: { user: { employeeId: 'asc' } },
        });

        const totals = records.reduce(
            (sum, record) => ({
                gross: round2(sum.gross + record.grossSalary),
                net: round2(sum.net + record.netSalary),
                sso: round2(sum.sso + record.socialSecurity),
                tax: round2(sum.tax + record.personalIncomeTax),
            }),
            { gross: 0, net: 0, sso: 0, tax: 0 }
        );

        res.json({ period: periodInput.period, month: periodInput.month, year: periodInput.year, totals, records });
    } catch (error: any) {
        logger.error('List payroll error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching payroll', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/my
export const getMyPayroll = async (req: AuthRequest, res: Response) => {
    try {
        const records = await prisma.payrollRecord.findMany({
            where: { userId: req.user!.id, status: { in: ['APPROVED', 'PAID'] } },
            orderBy: [{ year: 'desc' }, { month: 'desc' }],
        });
        res.json(records);
    } catch (error: any) {
        logger.error('Get my payroll error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching payslips', code: 'SERVER_ERROR' });
    }
};

const transition = async (req: AuthRequest, res: Response, to: 'APPROVED' | 'PAID') => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid payroll id', code: 'VALIDATION_ERROR' });
    }

    try {
        const record = await prisma.payrollRecord.findUnique({ where: { id } });
        if (!record) {
            return res.status(404).json({ message: 'Payroll record not found', code: 'NOT_FOUND' });
        }

        if (to === 'APPROVED' && record.status !== 'DRAFT') {
            return res.status(409).json({ message: 'Only draft payroll can be approved', code: 'INVALID_STATE' });
        }

        const updated = await prisma.payrollRecord.update({
            where: { id },
            data:
                to === 'APPROVED'
                    ? { status: 'APPROVED', approvedAt: new Date(), approvedById: req.user!.id }
                    : { status: 'PAID', paidAt: new Date() },
        });

        await prisma.notification.create({
            data: {
                userId: record.userId,
                type: 'payroll',
                title: to === 'APPROVED' ? 'สลิปเงินเดือนพร้อมแล้ว' : 'เงินเดือนถูกจ่ายแล้ว',
                message:
                    to === 'APPROVED'
                        ? `สลิปเงินเดือนงวด ${record.period} ของคุณพร้อมให้ดูแล้ว`
                        : `เงินเดือนงวด ${record.period} ถูกโอนแล้ว`,
                relatedId: record.id.toString(),
            },
        });

        res.json(updated);
    } catch (error: any) {
        logger.error('Payroll transition error:', { error: error.message, id, to });
        res.status(500).json({ message: 'Error updating payroll', code: 'SERVER_ERROR' });
    }
};

export const approvePayroll = (req: AuthRequest, res: Response) => transition(req, res, 'APPROVED');
export const payPayroll = (req: AuthRequest, res: Response) => transition(req, res, 'PAID');

// GET /api/payroll/:id/payslip.pdf
// POST /api/payroll/:id/share-link — ออกลิงก์อายุสั้นสำหรับมือถือ/แชร์ให้พนักงาน
export const createPayslipLink = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid payroll id', code: 'VALIDATION_ERROR' });
    }

    try {
        const record = await prisma.payrollRecord.findUnique({
            where: { id },
            select: { id: true, userId: true, status: true },
        });

        if (!record) {
            return res.status(404).json({ message: 'Payroll record not found', code: 'NOT_FOUND' });
        }

        const isOwner = record.userId === req.user!.id;
        const canManage = ['HR_ADMIN', 'CEO'].includes(req.user!.role);
        if (!isOwner && !canManage) {
            return res.status(403).json({ message: 'Forbidden', code: 'FORBIDDEN' });
        }
        if (isOwner && record.status === 'DRAFT') {
            return res.status(409).json({ message: 'Payslip is not published yet', code: 'INVALID_STATE' });
        }

        const token = jwt.sign(
            { payrollId: id, userId: req.user!.id, role: req.user!.role, purpose: 'payslip' },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '10m' }
        );

        const baseUrl = `${req.protocol}://${req.get('host')}`;
        res.json({
            url: `${baseUrl}/api/payroll/payslip/${id}?token=${encodeURIComponent(token)}`,
            expiresIn: 600,
        });
    } catch (error: any) {
        logger.error('Create payslip link error:', { error: error.message, id });
        res.status(500).json({ message: 'Error creating payslip link', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/payslip/:id?token=… — ดาวน์โหลดโดยไม่ต้องมี header (ใช้กับมือถือ/เบราว์เซอร์)
export const downloadPayslipByToken = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    const token = typeof req.query.token === 'string' ? req.query.token : '';

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
        if (decoded.purpose !== 'payslip' || Number(decoded.payrollId) !== id) {
            return res.status(401).json({ message: 'Invalid payslip token', code: 'INVALID_TOKEN' });
        }
        req.user = { id: decoded.userId, role: decoded.role };
    } catch {
        return res.status(401).json({ message: 'Payslip link expired', code: 'TOKEN_EXPIRED' });
    }

    return downloadPayslip(req, res);
};

export const downloadPayslip = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid payroll id', code: 'VALIDATION_ERROR' });
    }

    try {
        const record = await prisma.payrollRecord.findUnique({
            where: { id },
            include: {
                user: {
                    select: {
                        employeeId: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        department: true,
                        position: true,
                        bankAccountNo: true,
                    },
                },
            },
        });

        if (!record) {
            return res.status(404).json({ message: 'Payroll record not found', code: 'NOT_FOUND' });
        }

        const isOwner = record.userId === req.user!.id;
        const canManage = ['HR_ADMIN', 'CEO'].includes(req.user!.role);
        if (!isOwner && !canManage) {
            return res.status(403).json({ message: 'Forbidden', code: 'FORBIDDEN' });
        }

        if (isOwner && record.status === 'DRAFT') {
            return res.status(409).json({ message: 'Payslip is not published yet', code: 'INVALID_STATE' });
        }

        const company = await prisma.company.findFirst();
        const outputDir = path.join(__dirname, '../../uploads/payslips');
        fs.mkdirSync(outputDir, { recursive: true });
        const outputPath = path.join(outputDir, `payslip-${record.user.employeeId}-${record.period}-${record.id}.pdf`);

        await generatePayslipPDF(
            {
                employeeName: `${record.user.firstName} ${record.user.lastName}`.trim(),
                employeeNameTh: `${record.user.firstNameTh ?? ''} ${record.user.lastNameTh ?? ''}`.trim(),
                employeeId: record.user.employeeId,
                department: record.user.department ?? undefined,
                position: record.user.position ?? undefined,
                period: record.period,
                month: record.month,
                year: record.year,
                baseSalary: record.baseSalary,
                allowances: record.allowances,
                deductions: record.deductions,
                overtime: record.overtime,
                bonus: record.bonus,
                netSalary: record.netSalary,
                companyName: company?.companyName ?? undefined,
                socialSecurity: record.socialSecurity,
                providentFund: record.providentFund,
                tax: record.personalIncomeTax,
                bankAccount: record.user.bankAccountNo ?? undefined,
            },
            outputPath
        );

        res.download(outputPath, `payslip-${record.period}.pdf`);
    } catch (error: any) {
        logger.error('Download payslip error:', { error: error.message, id });
        res.status(500).json({ message: 'Error generating payslip', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/export/bank?month=&year=  → CSV สำหรับโอนเงิน
export const exportBankFile = async (req: AuthRequest, res: Response) => {
    const periodInput = parsePeriod(req.query.month, req.query.year);
    if (!periodInput) {
        return res.status(400).json({ message: 'month and year are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const records = await prisma.payrollRecord.findMany({
            where: { year: periodInput.year, month: periodInput.month, status: { in: ['APPROVED', 'PAID'] } },
            include: {
                user: { select: { employeeId: true, firstName: true, lastName: true, bankName: true, bankAccountNo: true } },
            },
            orderBy: { user: { employeeId: 'asc' } },
        });

        const escape = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
        const header = ['Employee ID', 'Name', 'Bank', 'Account No', 'Amount', 'Reference'];
        const lines = [header.map(escape).join(',')];

        for (const record of records) {
            lines.push(
                [
                    record.user.employeeId,
                    `${record.user.firstName} ${record.user.lastName}`.trim(),
                    record.user.bankName ?? '',
                    record.user.bankAccountNo ?? '',
                    record.netSalary.toFixed(2),
                    `PAY-${record.period}`,
                ]
                    .map(escape)
                    .join(',')
            );
        }

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="payroll-${periodInput.period}.csv"`);
        res.send(`\ufeff${lines.join('\r\n')}`);
    } catch (error: any) {
        logger.error('Export bank file error:', { error: error.message });
        res.status(500).json({ message: 'Error exporting payroll', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/export/pnd1?month=&year= — ข้อมูลสำหรับกรอก ภ.ง.ด.1
export const exportPnd1 = async (req: AuthRequest, res: Response) => {
    const periodInput = parsePeriod(req.query.month, req.query.year);
    if (!periodInput) {
        return res.status(400).json({ message: 'month and year are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const records = await prisma.payrollRecord.findMany({
            where: { year: periodInput.year, month: periodInput.month },
            include: {
                user: {
                    select: { employeeId: true, citizenId: true, firstName: true, lastName: true, firstNameTh: true, lastNameTh: true },
                },
            },
            orderBy: { user: { employeeId: 'asc' } },
        });

        const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
        const header = ['เลขประจำตัวผู้เสียภาษี', 'ชื่อ-นามสกุล', 'เงินได้พึงประเมิน', 'ภาษีหัก ณ ที่จ่าย', 'ประกันสังคม'];
        const lines = [header.map(escape).join(',')];

        for (const record of records) {
            const nameTh = `${record.user.firstNameTh ?? ''} ${record.user.lastNameTh ?? ''}`.trim();
            lines.push(
                [
                    record.user.citizenId ?? '',
                    nameTh || `${record.user.firstName} ${record.user.lastName}`.trim(),
                    record.grossSalary.toFixed(2),
                    record.personalIncomeTax.toFixed(2),
                    record.socialSecurity.toFixed(2),
                ]
                    .map(escape)
                    .join(',')
            );
        }

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="pnd1-${periodInput.period}.csv"`);
        res.send(`\ufeff${lines.join('\r\n')}`);
    } catch (error: any) {
        logger.error('Export PND1 error:', { error: error.message });
        res.status(500).json({ message: 'Error exporting PND1', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/export/sso?month=&year= — ข้อมูลนำส่ง สปส.1-10
export const exportSso = async (req: AuthRequest, res: Response) => {
    const periodInput = parsePeriod(req.query.month, req.query.year);
    if (!periodInput) {
        return res.status(400).json({ message: 'month and year are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const [records, settings] = await Promise.all([
            prisma.payrollRecord.findMany({
                where: { year: periodInput.year, month: periodInput.month },
                include: {
                    user: { select: { employeeId: true, citizenId: true, firstName: true, lastName: true, firstNameTh: true, lastNameTh: true } },
                },
                orderBy: { user: { employeeId: 'asc' } },
            }),
            prisma.payrollSettings.findUnique({ where: { id: 1 } }),
        ]);

        const rate = settings?.socialSecurityRate ?? 0.05;
        const maxBase = settings?.socialSecurityMaxBase ?? 15000;
        const minBase = settings?.socialSecurityMinBase ?? 1650;

        const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
        const header = ['เลขประจำตัวประชาชน', 'ชื่อ-นามสกุล', 'ค่าจ้าง', 'ลูกจ้าง 5%', 'นายจ้าง 5%', 'รัฐบาล 2.5%', 'รวมนำส่ง'];
        const lines = [header.map(escape).join(',')];

        for (const record of records) {
            const base = Math.min(Math.max(record.baseSalary, minBase), maxBase);
            const employee = Math.round(base * rate * 100) / 100;
            const employer = employee;
            const government = Math.round(base * (rate / 2) * 100) / 100;
            const nameTh = `${record.user.firstNameTh ?? ''} ${record.user.lastNameTh ?? ''}`.trim();

            lines.push(
                [
                    record.user.citizenId ?? '',
                    nameTh || `${record.user.firstName} ${record.user.lastName}`.trim(),
                    base.toFixed(2),
                    employee.toFixed(2),
                    employer.toFixed(2),
                    government.toFixed(2),
                    (employee + employer + government).toFixed(2),
                ]
                    .map(escape)
                    .join(',')
            );
        }

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="sso-${periodInput.period}.csv"`);
        res.send(`\ufeff${lines.join('\r\n')}`);
    } catch (error: any) {
        logger.error('Export SSO error:', { error: error.message });
        res.status(500).json({ message: 'Error exporting SSO', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/severance/:userId?endDate=YYYY-MM-DD — ค่าชดเชยตามมาตรา 118
export const getSeverance = async (req: AuthRequest, res: Response) => {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId)) {
        return res.status(400).json({ message: 'Invalid user id', code: 'VALIDATION_ERROR' });
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, employeeId: true, firstName: true, lastName: true, baseSalary: true, startDate: true },
        });
        if (!user) {
            return res.status(404).json({ message: 'User not found', code: 'NOT_FOUND' });
        }

        const endDate = req.query.endDate ? new Date(String(req.query.endDate)) : new Date();
        if (Number.isNaN(endDate.getTime())) {
            return res.status(400).json({ message: 'Invalid endDate', code: 'VALIDATION_ERROR' });
        }

        const severance = calculateSeverance(user.baseSalary || 0, user.startDate, endDate);

        res.json({
            employeeId: user.employeeId,
            name: `${user.firstName} ${user.lastName}`.trim(),
            startDate: user.startDate,
            endDate,
            lastSalary: user.baseSalary,
            ...severance,
        });
    } catch (error: any) {
        logger.error('Severance calculation error:', { error: error.message, userId });
        res.status(500).json({ message: 'Error calculating severance', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/export/50tawi?year= — หนังสือรับรองการหักภาษี (50 ทวิ) รายปี
export const export50Tawi = async (req: AuthRequest, res: Response) => {
    const year = Number(req.query.year ?? new Date().getFullYear());
    if (!Number.isInteger(year)) {
        return res.status(400).json({ message: 'year is required', code: 'VALIDATION_ERROR' });
    }

    try {
        const records = await prisma.payrollRecord.findMany({
            where: { year, status: { in: ['APPROVED', 'PAID'] } },
            include: {
                user: {
                    select: {
                        employeeId: true,
                        citizenId: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
            },
                },
            },
            orderBy: [{ userId: 'asc' }, { month: 'asc' }],
        });

        const byUser = new Map<
            number,
            { employeeId: string; citizenId: string; name: string; gross: number; sso: number; pf: number; tax: number }
        >();

        for (const record of records) {
            const current =
                byUser.get(record.userId) ??
                {
                    employeeId: record.user.employeeId,
                    citizenId: record.user.citizenId ?? '',
                    name:
                        `${record.user.firstNameTh ?? ''} ${record.user.lastNameTh ?? ''}`.trim() ||
                        `${record.user.firstName} ${record.user.lastName}`.trim(),
                    gross: 0,
                    sso: 0,
                    pf: 0,
                    tax: 0,
                };

            current.gross += record.grossSalary;
            current.sso += record.socialSecurity;
            current.pf += record.providentFund;
            current.tax += record.personalIncomeTax;
            byUser.set(record.userId, current);
        }

        const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
        const header = ['เลขประจำตัวผู้เสียภาษี', 'ชื่อ-นามสกุล', 'เงินได้ทั้งปี', 'ประกันสังคม', 'กองทุนสำรองฯ', 'ภาษีหักทั้งปี'];
        const lines = [header.map(escape).join(',')];

        for (const row of byUser.values()) {
            lines.push(
                [row.citizenId, row.name, row.gross.toFixed(2), row.sso.toFixed(2), row.pf.toFixed(2), row.tax.toFixed(2)]
                    .map(escape)
                    .join(',')
            );
        }

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="50tawi-${year}.csv"`);
        res.send(`\ufeff${lines.join('\r\n')}`);
    } catch (error: any) {
        logger.error('Export 50 Tawi error:', { error: error.message, year });
        res.status(500).json({ message: 'Error exporting 50 Tawi', code: 'SERVER_ERROR' });
    }
};

// GET /api/payroll/summary?year=2026 — สรุปรายเดือนเพื่อดูต้นทุนบุคลากรทั้งปี
export const getYearlySummary = async (req: AuthRequest, res: Response) => {
    const year = Number(req.query.year ?? new Date().getFullYear());
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        return res.status(400).json({ message: 'year is required', code: 'VALIDATION_ERROR' });
    }

    try {
        const grouped = await prisma.payrollRecord.groupBy({
            by: ['month'],
            where: { year },
            _count: { id: true },
            _sum: {
                grossSalary: true,
                socialSecurity: true,
                personalIncomeTax: true,
                netSalary: true,
                overtime: true,
            },
            orderBy: { month: 'asc' },
        });

        const months = grouped.map((row) => ({
            month: row.month,
            employees: row._count.id,
            gross: round2(row._sum.grossSalary ?? 0),
            overtime: round2(row._sum.overtime ?? 0),
            socialSecurity: round2(row._sum.socialSecurity ?? 0),
            tax: round2(row._sum.personalIncomeTax ?? 0),
            net: round2(row._sum.netSalary ?? 0),
        }));

        const totals = months.reduce(
            (sum, row) => ({
                employees: Math.max(sum.employees, row.employees),
                gross: round2(sum.gross + row.gross),
                overtime: round2(sum.overtime + row.overtime),
                socialSecurity: round2(sum.socialSecurity + row.socialSecurity),
                tax: round2(sum.tax + row.tax),
                net: round2(sum.net + row.net),
            }),
            { employees: 0, gross: 0, overtime: 0, socialSecurity: 0, tax: 0, net: 0 }
        );

        res.json({ year, months, totals });
    } catch (error: any) {
        logger.error('Payroll yearly summary error:', { error: error.message, year });
        res.status(500).json({ message: 'Error building payroll summary', code: 'SERVER_ERROR' });
    }
};
