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

export const deleteNotification = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        // Check if notification exists and belongs to user
        const notification = await prisma.notification.findUnique({
            where: { id: Number(id) }
        });

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        // Only allow users to delete their own notifications
        if (notification.userId !== req.user.id) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Delete notification
        await prisma.notification.delete({
            where: { id: Number(id) }
        });

        logger.info('Notification deleted successfully', { 
            notificationId: id, 
            userId: req.user.id 
        });

        res.json({ message: 'Notification deleted successfully' });
    } catch (error: any) {
        logger.error('Delete notification error:', {
            error: error.message,
            stack: error.stack,
            notificationId: id,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error deleting notification',
            code: 'SERVER_ERROR'
        });
    }
};
