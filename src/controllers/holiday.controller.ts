import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

const parseDateOnly = (value: unknown): Date | null => {
    if (typeof value !== 'string' || !value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

// GET /api/holidays?year=2026
export const listHolidays = async (req: AuthRequest, res: Response) => {
    try {
        const year = Number(req.query.year);
        const where = Number.isInteger(year)
            ? {
                  date: {
                      gte: new Date(Date.UTC(year, 0, 1)),
                      lt: new Date(Date.UTC(year + 1, 0, 1)),
                  },
              }
            : undefined;

        const holidays = await prisma.holiday.findMany({ where, orderBy: { date: 'asc' } });
        res.json(holidays);
    } catch (error: any) {
        logger.error('List holidays error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching holidays', code: 'SERVER_ERROR' });
    }
};

// POST /api/holidays
export const createHoliday = async (req: AuthRequest, res: Response) => {
    const date = parseDateOnly(req.body?.date);
    const name = String(req.body?.name ?? '').trim();

    if (!date || !name) {
        return res.status(400).json({ message: 'date and name are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const existing = await prisma.holiday.findUnique({ where: { date } });
        if (existing) {
            return res.status(409).json({ message: 'Holiday already exists on this date', code: 'DUPLICATE_ENTRY' });
        }

        const holiday = await prisma.holiday.create({
            data: {
                date,
                name,
                nameTh: req.body?.nameTh ? String(req.body.nameTh) : undefined,
                isRecurring: req.body?.isRecurring === true,
            },
        });

        res.status(201).json(holiday);
    } catch (error: any) {
        logger.error('Create holiday error:', { error: error.message });
        res.status(500).json({ message: 'Error creating holiday', code: 'SERVER_ERROR' });
    }
};

// PUT /api/holidays/:id
export const updateHoliday = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid holiday id', code: 'VALIDATION_ERROR' });
    }

    try {
        const data: Record<string, unknown> = {};
        if (req.body?.name !== undefined) data.name = String(req.body.name);
        if (req.body?.nameTh !== undefined) data.nameTh = req.body.nameTh ? String(req.body.nameTh) : null;
        if (req.body?.isRecurring !== undefined) data.isRecurring = req.body.isRecurring === true;
        if (req.body?.date !== undefined) {
            const date = parseDateOnly(req.body.date);
            if (!date) {
                return res.status(400).json({ message: 'Invalid date', code: 'VALIDATION_ERROR' });
            }
            data.date = date;
        }

        const holiday = await prisma.holiday.update({ where: { id }, data });
        res.json(holiday);
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Holiday not found', code: 'NOT_FOUND' });
        }
        logger.error('Update holiday error:', { error: error.message, id });
        res.status(500).json({ message: 'Error updating holiday', code: 'SERVER_ERROR' });
    }
};

// DELETE /api/holidays/:id
export const deleteHoliday = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid holiday id', code: 'VALIDATION_ERROR' });
    }

    try {
        await prisma.holiday.delete({ where: { id } });
        res.json({ success: true });
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Holiday not found', code: 'NOT_FOUND' });
        }
        logger.error('Delete holiday error:', { error: error.message, id });
        res.status(500).json({ message: 'Error deleting holiday', code: 'SERVER_ERROR' });
    }
};
