import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

export const submitOT = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { date, startTime, endTime, hours, type, reason } = req.body;

    try {
        // Get user info for notification
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                employeeId: true
            }
        });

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
            },
            include: {
                user: {
                    select: {
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true
                    }
                }
            }
        });

        // Create notifications for all HR_ADMIN users
        try {
            const hrAdmins = await prisma.user.findMany({
                where: {
                    role: 'HR_ADMIN'
                },
                select: {
                    id: true
                }
            });

            const employeeName = user?.firstNameTh && user?.lastNameTh
                ? `${user.firstNameTh} ${user.lastNameTh}`
                : `${user?.firstName || ''} ${user?.lastName || ''}`.trim();

            const dateStr = new Date(date).toLocaleDateString('th-TH', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });

            // Create notification for each HR admin
            await prisma.notification.createMany({
                data: hrAdmins.map((hr: any) => ({
                    userId: hr.id,
                    type: 'approval',
                    title: 'คำขอ OT ใหม่',
                    message: `${employeeName} ส่งคำขอ OT สำหรับวันที่ ${dateStr} (${hours} ชม.)`,
                    relatedId: ot.id.toString()
                }))
            });

            logger.info('OT notifications created for HR admins', {
                otId: ot.id,
                hrAdminCount: hrAdmins.length
            });
        } catch (notifError: any) {
            logger.error('Failed to create OT notifications', {
                error: notifError.message,
                otId: ot.id
            });
            // Continue even if notification creation fails
        }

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
    let { status } = req.body;

    try {
        // Normalize status to uppercase
        if (typeof status === 'string') {
            status = status.toUpperCase();
        }

        // Validate status
        const validStatuses = ['PENDING', 'APPROVED', 'REJECTED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
                code: 'INVALID_STATUS'
            });
        }

        // Check if OT request exists
        const existingOT = await prisma.oTRequest.findUnique({
            where: { id: Number(id) },
            include: {
                user: {
                    select: {
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true
                    }
                }
            }
        });

        if (!existingOT) {
            return res.status(404).json({
                message: 'OT request not found',
                code: 'NOT_FOUND'
            });
        }

        // Update status
        const updated = await prisma.oTRequest.update({
            where: { id: Number(id) },
            data: {
                status: status as any,
                approverId: req.user.id
            }
        });

        // Create notification for employee
        try {
            const employeeName = existingOT.user.firstNameTh && existingOT.user.lastNameTh
                ? `${existingOT.user.firstNameTh} ${existingOT.user.lastNameTh}`
                : `${existingOT.user.firstName} ${existingOT.user.lastName}`;

            const statusText = status === 'APPROVED' ? 'อนุมัติแล้ว' : 'ไม่อนุมัติ';
            const dateStr = new Date(existingOT.date).toLocaleDateString('th-TH', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });

            await prisma.notification.create({
                data: {
                    userId: updated.userId,
                    type: 'ot',
                    title: status === 'APPROVED' ? 'คำขอ OT อนุมัติแล้ว' : 'คำขอ OT ไม่อนุมัติ',
                    message: `คำขอ OT ของคุณสำหรับวันที่ ${dateStr} (${existingOT.hours} ชม.) ถูก${statusText}`,
                    relatedId: updated.id.toString()
                }
            });

            logger.info('OT notification created', {
                otId: updated.id,
                userId: updated.userId
            });
        } catch (notifError: any) {
            logger.error('Failed to create OT notification', {
                error: notifError.message,
                otId: updated.id
            });
            // Continue even if notification creation fails
        }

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
