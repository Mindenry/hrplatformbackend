import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

export const getNotifications = async (req: AuthRequest, res: Response) => {
    try {
        const notifications = await prisma.notification.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' }
        });
        res.json(notifications);
    } catch (error: any) {
        logger.error('Get notifications error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching notifications',
            code: 'SERVER_ERROR'
        });
    }
};

export const markRead = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const updated = await prisma.notification.update({
            where: { id: Number(id) },
            data: { read: true }
        });
        res.json(updated);
    } catch (error: any) {
        logger.error('Mark notification read error:', {
            error: error.message,
            stack: error.stack,
            notificationId: id,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error marking notification as read',
            code: 'SERVER_ERROR'
        });
    }
};
