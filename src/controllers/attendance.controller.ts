import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import { startOfDay, endOfDay } from 'date-fns';
import { checkLocationWithinRadius } from '../utils/distance';
import logger from '../utils/logger';
import { validateCoordinates, validateRequired } from '../utils/validation';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.tz.setDefault('Asia/Bangkok');

export const clockIn = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { lat, lng, address, photoUrl } = req.body;
    const now = new Date();

    try {
        // Validate location data
        const validationErrors = validateRequired({ lat, lng }, ['lat', 'lng']);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Location is required',
                code: 'LOCATION_REQUIRED',
                errors: validationErrors
            });
        }

        const coordValidation = validateCoordinates(lat, lng);
        if (!coordValidation.valid) {
            return res.status(400).json({
                message: coordValidation.message || 'Invalid coordinates',
                code: 'INVALID_COORDINATES'
            });
        }

        // Check if already clocked in today
        // FIX: Use UTC date to align with Prisma @db.Date behavior
        const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
        const existing = await prisma.attendance.findFirst({
            where: {
                userId,
                date: today
            }
        });

        if (existing) {
            return res.status(400).json({
                message: 'Already clocked in today',
                code: 'ALREADY_CLOCKED_IN'
            });
        }

        // Get company location (active one)
        const companyLocation = await prisma.companyLocation.findFirst({
            where: { isActive: true }
        });

        if (!companyLocation) {
            return res.status(500).json({
                message: 'Company location not configured',
                code: 'COMPANY_LOCATION_NOT_SET'
            });
        }

        // Check if user is within allowed radius (1km = 1000m)
        const locationCheck = checkLocationWithinRadius(
            lat,
            lng,
            companyLocation.lat,
            companyLocation.lng,
            companyLocation.radius
        );

        if (!locationCheck.isWithinRadius) {
            return res.status(400).json({
                message: `You are ${locationCheck.distance}m away from the office. Please be within ${companyLocation.radius}m to clock in.`,
                code: 'LOCATION_OUT_OF_RANGE',
                distance: locationCheck.distance,
                maxRadius: companyLocation.radius
            });
        }

        // Determine status (e.g., late if after 9:00 AM)
        const isLate = now.getHours() >= 9 && now.getMinutes() > 0; // Simple logic

        const attendance = await prisma.attendance.create({
            data: {
                userId,
                date: today,
                clockIn: now,
                status: isLate ? 'LATE' : 'PRESENT',
                lat,
                lng,
                address,
                clockInPhoto: photoUrl || null
            }
        });


        res.json({
            ...attendance,
            clockIn: dayjs(attendance.clockIn).tz('Asia/Bangkok').format(),
            date: dayjs(attendance.date).tz('Asia/Bangkok').format('YYYY-MM-DD'),
            distance: locationCheck.distance
        });
    } catch (error: any) {
        logger.error('Clock in error:', {
            error: error.message,
            stack: error.stack,
            userId,
            lat,
            lng
        });
        res.status(500).json({
            message: 'Clock in failed',
            code: 'SERVER_ERROR'
        });
    }
};

export const clockOut = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { lat, lng, address, photoUrl } = req.body;
    const now = new Date();
    // FIX: Use UTC date to align with Prisma @db.Date behavior
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

    try {
        // Validate location data
        const validationErrors = validateRequired({ lat, lng }, ['lat', 'lng']);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Location is required',
                code: 'LOCATION_REQUIRED',
                errors: validationErrors
            });
        }

        const coordValidation = validateCoordinates(lat, lng);
        if (!coordValidation.valid) {
            return res.status(400).json({
                message: coordValidation.message || 'Invalid coordinates',
                code: 'INVALID_COORDINATES'
            });
        }

        const attendance = await prisma.attendance.findFirst({
            where: { userId, date: today }
        });

        if (!attendance) {
            return res.status(404).json({
                message: 'No clock-in record found for today',
                code: 'NO_CLOCK_IN_RECORD'
            });
        }

        if (attendance.clockOut) {
            return res.status(400).json({
                message: 'Already clocked out today',
                code: 'ALREADY_CLOCKED_OUT'
            });
        }

        // Get company location (active one)
        const companyLocation = await prisma.companyLocation.findFirst({
            where: { isActive: true }
        });

        if (!companyLocation) {
            return res.status(500).json({
                message: 'Company location not configured',
                code: 'COMPANY_LOCATION_NOT_SET'
            });
        }

        // Check if user is within allowed radius (1km = 1000m)
        const locationCheck = checkLocationWithinRadius(
            lat,
            lng,
            companyLocation.lat,
            companyLocation.lng,
            companyLocation.radius
        );

        if (!locationCheck.isWithinRadius) {
            return res.status(400).json({
                message: `You are ${locationCheck.distance}m away from the office. Please be within ${companyLocation.radius}m to clock out.`,
                code: 'LOCATION_OUT_OF_RANGE',
                distance: locationCheck.distance,
                maxRadius: companyLocation.radius
            });
        }

        // Calculate work hours
        const clockInTime = new Date(attendance.clockIn!);
        const hours = (now.getTime() - clockInTime.getTime()) / (1000 * 60 * 60);

        const updated = await prisma.attendance.update({
            where: { id: attendance.id },
            data: {
                clockOut: now,
                workHours: parseFloat(hours.toFixed(2)),
                // Update location for clock out
                lat: lat,
                lng: lng,
                address: address || attendance.address,
                clockOutPhoto: photoUrl || null
            }
        });

        // Log activity
        // Log activity
        logger.info('User Activity:', {
            action: 'UPDATE',
            module: 'Attendance',
            userId: req.user?.id,
            entityId: updated.id,
            description: `Clock out at ${now.toLocaleTimeString('th-TH')}`,
            details: { 
                workHours: updated.workHours,
                distance: locationCheck.distance 
            }
        });

        res.json({
            ...updated,
            clockIn: dayjs(updated.clockIn).tz('Asia/Bangkok').format(),
            clockOut: updated.clockOut ? dayjs(updated.clockOut).tz('Asia/Bangkok').format() : null,
            date: dayjs(updated.date).tz('Asia/Bangkok').format('YYYY-MM-DD'),
            distance: locationCheck.distance
        });
    } catch (error: any) {
        logger.error('Clock out error:', {
            error: error.message,
            stack: error.stack,
            userId,
            lat,
            lng
        });
        res.status(500).json({
            message: 'Clock out failed',
            code: 'SERVER_ERROR'
        });
    }
};

export const getHistory = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;

    try {
        const history = await prisma.attendance.findMany({
            where: { userId },
            orderBy: { date: 'desc' },
            take: 30
        });
        res.json(history);
    } catch (error: any) {
        logger.error('Get attendance history error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Failed to fetch history',
            code: 'SERVER_ERROR'
        });
    }
};

export const getTodayStatus = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const now = new Date();
    // FIX: Use UTC date to align with Prisma @db.Date behavior
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

    try {
        const record = await prisma.attendance.findFirst({
            where: { userId, date: today }
        });
        res.json(record);
    } catch (error: any) {
        logger.error('Get today status error:', {
            error: error.message,
            stack: error.stack,
            userId
        });
        res.status(500).json({
            message: 'Failed to fetch status',
            code: 'SERVER_ERROR'
        });
    }
};

export const getAllAttendance = async (req: AuthRequest, res: Response) => {
    try {
        const { date, startDate, endDate, userId } = req.query;

        const where: any = {};

        // Filter by specific date
        if (date) {
            // FIX: Parse YYYY-MM-DD directly to UTC midnight
            const targetDate = new Date(date as string);
            where.date = targetDate;
        }

        // Filter by date range
        if (startDate && endDate) {
            where.date = {
                gte: startOfDay(new Date(startDate as string)),
                lte: endOfDay(new Date(endDate as string))
            };
        }

        // Filter by user
        if (userId) {
            where.userId = parseInt(userId as string);
        }

        const attendance = await prisma.attendance.findMany({
            where,
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        employeeId: true,
                        department: true,
                        position: true,
                        departmentRef: {
                            select: {
                                name: true,
                                nameTh: true
                            }
                        }
                    }
                }
            },
            orderBy: { date: 'desc' },
            take: 1000 // Increased limit for better data coverage
        });

        logger.info('Successfully fetched all attendance', {
            count: attendance.length,
            filters: { date, startDate, endDate, userId },
            requestedBy: req.user?.id
        });

        res.json(attendance);
    } catch (error: any) {
        logger.error('Get all attendance error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Failed to fetch all attendance',
            code: 'SERVER_ERROR',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

/**
 * GET /api/attendance/export?month=&year=
 * ไฟล์ CSV สำหรับส่งบัญชี/ตรวจสอบรายเดือน (BOM มาด้วย เปิด Excel ได้เลย)
 */
export const exportMonthlyCsv = async (req: AuthRequest, res: Response) => {
    const year = Number(req.query.year ?? new Date().getFullYear());
    const month = Number(req.query.month ?? new Date().getMonth() + 1);

    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return res.status(400).json({ message: 'month and year are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const start = new Date(Date.UTC(year, month - 1, 1));
        const end = new Date(Date.UTC(year, month, 1));

        const rows = await prisma.attendance.findMany({
            where: { date: { gte: start, lt: end } },
            include: {
                user: { select: { employeeId: true, firstName: true, lastName: true, department: true } },
            },
            orderBy: [{ date: 'asc' }, { userId: 'asc' }],
        });

        const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
        const header = ['Employee ID', 'Name', 'Department', 'Date', 'Clock In', 'Clock Out', 'Work Hours', 'Status', 'Address'];
        const lines = [header.map(escape).join(',')];

        const time = (value: Date | null) =>
            value ? value.toISOString().slice(11, 16) : '';

        for (const row of rows) {
            lines.push(
                [
                    row.user.employeeId,
                    `${row.user.firstName} ${row.user.lastName}`.trim(),
                    row.user.department ?? '',
                    row.date.toISOString().slice(0, 10),
                    time(row.clockIn),
                    time(row.clockOut),
                    row.workHours ?? '',
                    row.status,
                    row.address ?? '',
                ]
                    .map(escape)
                    .join(',')
            );
        }

        const period = `${year}-${String(month).padStart(2, '0')}`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="attendance-${period}.csv"`);
        res.send(`\ufeff${lines.join('\r\n')}`);
    } catch (error: any) {
        logger.error('Export attendance error:', { error: error.message, year, month });
        res.status(500).json({ message: 'Error exporting attendance', code: 'SERVER_ERROR' });
    }
};
