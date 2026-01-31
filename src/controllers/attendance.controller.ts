import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import { startOfDay, endOfDay } from 'date-fns';

export const clockIn = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { lat, lng, address } = req.body;
    const now = new Date();

    try {
        // Check if already clocked in today
        const today = startOfDay(now);
        const existing = await prisma.attendance.findFirst({
            where: {
                userId,
                date: today
            }
        });

        if (existing) {
            return res.status(400).json({ message: 'Already clocked in today' });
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
                address
            }
        });

        res.json(attendance);
    } catch (error) {
        res.status(500).json({ message: 'Clock in failed', error });
    }
};

export const clockOut = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const now = new Date();
    const today = startOfDay(now);

    try {
        const attendance = await prisma.attendance.findFirst({
            where: { userId, date: today }
        });

        if (!attendance) {
            return res.status(404).json({ message: 'No clock-in record found for today' });
        }

        // Calculate work hours
        const clockInTime = new Date(attendance.clockIn!);
        const hours = (now.getTime() - clockInTime.getTime()) / (1000 * 60 * 60);

        const updated = await prisma.attendance.update({
            where: { id: attendance.id },
            data: {
                clockOut: now,
                workHours: parseFloat(hours.toFixed(2))
            }
        });

        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Clock out failed', error });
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
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch history', error });
    }
};

export const getTodayStatus = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const today = startOfDay(new Date());

    try {
        const record = await prisma.attendance.findFirst({
            where: { userId, date: today }
        });
        res.json(record);
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch status', error });
    }
};

export const getAllAttendance = async (req: AuthRequest, res: Response) => {
    try {
        const attendance = await prisma.attendance.findMany({
            include: { user: { select: { firstName: true, lastName: true, employeeId: true } } },
            orderBy: { date: 'desc' },
            take: 100 // Limit for performance
        });
        res.json(attendance);
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch all attendance', error });
    }
};
