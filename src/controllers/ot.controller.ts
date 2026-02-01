import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

export const submitOT = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { date, startTime, endTime, hours, type, reason } = req.body;

    try {
        const ot = await prisma.oTRequest.create({
            data: {
                userId,
                date: new Date(date),
                startTime,
                endTime,
                hours: Number(hours),
                type, // Weekday/Weekend
                reason,
                status: 'PENDING'
            }
        });
        logger.info('OT request submitted', {
            otId: ot.id,
            userId
        });
        res.json(ot);
    } catch (error: any) {
        logger.error('Submit OT error:', {
            error: error.message,
            stack: error.stack,
            userId
        });
        res.status(500).json({
            message: 'Failed to submit OT',
            code: 'SERVER_ERROR'
        });
    }
};

export const getMyOTs = async (req: AuthRequest, res: Response) => {
    try {
        const ots = await prisma.oTRequest.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' }
        });
        res.json(ots);
    } catch (error: any) {
        logger.error('Get my OTs error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching OT',
            code: 'SERVER_ERROR'
        });
    }
};

export const getAllOTs = async (req: AuthRequest, res: Response) => {
    try {
        const ots = await prisma.oTRequest.findMany({
            include: { user: { select: { firstName: true, lastName: true, department: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(ots);
    } catch (error: any) {
        logger.error('Get all OTs error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching OTs',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateStatus = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;

    try {
        const updated = await prisma.oTRequest.update({
            where: { id: Number(id) },
            data: { status, approverId: req.user.id }
        });

        // Notify
        await prisma.notification.create({
            data: {
                userId: updated.userId,
                type: 'ot',
                title: `OT Request ${status}`,
                message: `Your OT request has been ${status.toLowerCase()}.`,
                relatedId: updated.id.toString()
            }
        });

        logger.info('OT status updated', {
            otId: Number(id),
            status,
            updatedBy: req.user.id
        });
        res.json(updated);
    } catch (error: any) {
        logger.error('Update OT status error:', {
            error: error.message,
            stack: error.stack,
            otId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating OT status',
            code: 'SERVER_ERROR'
        });
    }
};
