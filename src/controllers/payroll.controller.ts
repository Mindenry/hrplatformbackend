import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

export const getMyPayroll = async (req: AuthRequest, res: Response) => {
    try {
        const payrolls = await prisma.payroll.findMany({
            where: { userId: req.user.id },
            orderBy: { generatedAt: 'desc' }
        });
        res.json(payrolls);
    } catch (error: any) {
        logger.error('Get my payroll error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching payroll',
            code: 'SERVER_ERROR'
        });
    }
};

export const uploadPayroll = async (req: AuthRequest, res: Response) => {
    const { userId, period, month, year, type } = req.body;
    const file = req.file;

    if (!file) {
        return res.status(400).json({ message: 'No file uploaded' });
    }

    try {
        const payroll = await prisma.payroll.create({
            data: {
                userId: Number(userId),
                period,
                month: Number(month),
                year: Number(year),
                fileName: file.originalname,
                fileUrl: `/uploads/documents/${file.filename}`, // Relative path
                documentType: type || 'PAYSLIP'
            }
        });

        res.json(payroll);
    } catch (error: any) {
        logger.error('Upload payroll error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Upload failed',
            code: 'SERVER_ERROR'
        });
    }
};

export const getAllPayrolls = async (req: AuthRequest, res: Response) => {
    try {
        const payrolls = await prisma.payroll.findMany({
            include: { user: { select: { firstName: true, lastName: true, employeeId: true } } },
            orderBy: { generatedAt: 'desc' }
        });
        res.json(payrolls);
    } catch (error: any) {
        logger.error('Get all payrolls error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching all payrolls',
            code: 'SERVER_ERROR'
        });
    }
};
