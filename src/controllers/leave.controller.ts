import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

// Employee: Submit Leave
export const submitLeave = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { type, typeTh, startDate, endDate, days, reason } = req.body;

    try {
        const leave = await prisma.leaveRequest.create({
            data: {
                userId,
                type,
                typeTh,
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                days: Number(days),
                reason,
                status: 'PENDING'
            }
        });

        // Create Notification for Manager/HR
        // (Here we might find the manager and notify them, simpler for now)

        res.json(leave);
    } catch (error) {
        res.status(500).json({ message: 'Failed to submit leave', error });
    }
};

// Employee: Get My History
export const getMyLeaves = async (req: AuthRequest, res: Response) => {
    try {
        const leaves = await prisma.leaveRequest.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' }
        });
        res.json(leaves);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching leaves', error });
    }
};

// Employee: Cancel Leave
export const cancelLeave = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const leave = await prisma.leaveRequest.findUnique({ where: { id: Number(id) } });
        if (!leave || leave.userId !== req.user.id) {
            return res.status(403).json({ message: 'Not authorized' });
        }
        if (leave.status !== 'PENDING') {
            return res.status(400).json({ message: 'Cannot cancel processed leave' });
        }

        const updated = await prisma.leaveRequest.update({
            where: { id: Number(id) },
            data: { status: 'CANCELLED' }
        });
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Error cancelling leave', error });
    }
};

// HR/Manager: Get All function (for Approval Screen)
export const getAllLeaves = async (req: AuthRequest, res: Response) => {
    try {
        // Should filter by role, but assuming authorized
        const leaves = await prisma.leaveRequest.findMany({
            include: { user: { select: { firstName: true, lastName: true, department: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(leaves);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

// HR/Manager: Approve/Reject
export const updateStatus = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { status } = req.body; // APPROVED or REJECTED

    try {
        const updated = await prisma.leaveRequest.update({
            where: { id: Number(id) },
            data: {
                status,
                approverId: req.user.id
            }
        });

        // Notify Employee
        await prisma.notification.create({
            data: {
                userId: updated.userId,
                type: 'leave',
                title: `Leave Request ${status}`,
                message: `Your leave request has been ${status.toLowerCase()}.`,
                relatedId: updated.id.toString()
            }
        });

        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: 'Error updating status', error });
    }
};
