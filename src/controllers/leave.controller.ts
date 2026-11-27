import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import { canAct, decide, startApproval } from '../services/approval.service';

// Employee: Submit Leave
export const submitLeave = async (req: AuthRequest, res: Response) => {
    const userId = req.user.id;
    const { type, typeTh, startDate, endDate, days, reason } = req.body;

    if (!type || !startDate || !endDate) {
        return res.status(400).json({
            message: 'type, startDate and endDate are required',
            code: 'VALIDATION_ERROR'
        });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return res.status(400).json({
            message: 'startDate and endDate must be valid dates',
            code: 'VALIDATION_ERROR'
        });
    }

    if (end < start) {
        return res.status(400).json({
            message: 'endDate must be after startDate',
            code: 'VALIDATION_ERROR'
        });
    }

    // Mobile ไม่ได้ส่ง days มา (และบาง client ส่งมาเป็น string) จึงคำนวณจากช่วงวันที่ให้เอง
    const oneDay = 24 * 60 * 60 * 1000;
    const computedDays = Math.floor((Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
        - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / oneDay) + 1;
    const requestedDays = Number(days);
    const totalDays = Number.isFinite(requestedDays) && requestedDays > 0 ? requestedDays : computedDays;

    try {
        const leave = await prisma.leaveRequest.create({
            data: {
                userId,
                type,
                typeTh,
                startDate: start,
                endDate: end,
                days: totalDays,
                reason,
                status: 'PENDING'
            }
        });

        // Create Notification for Manager/HR
        // (Here we might find the manager and notify them, simpler for now)

        logger.info('Leave request submitted', {
            leaveId: leave.id,
            userId,
            type: leave.type,
            days: leave.days
        });

        // เริ่ม multi-step workflow (ถ้าบริษัทตั้ง chain ไว้)
        await startApproval('LEAVE', leave.id, userId, 0);

        res.json(leave);
    } catch (error: any) {
        logger.error('Submit leave error:', {
            error: error.message,
            stack: error.stack,
            userId
        });
        res.status(500).json({
            message: 'Failed to submit leave',
            code: 'SERVER_ERROR'
        });
    }
};

// Employee: Get My Leave Balances
export const getMyBalances = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user.id;
        const currentYear = new Date().getFullYear();

        // Get all leave types
        const leaveTypes = await prisma.leaveType.findMany({
            orderBy: { id: 'asc' }
        });

        // Get user's leave quotas for current year
        const quotas = await prisma.leaveQuota.findMany({
            where: {
                userId,
                year: currentYear
            },
            include: {
                leaveType: true
            }
        });

        // Get approved leaves for current year to calculate used days
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: {
                userId,
                status: 'APPROVED',
                startDate: {
                    gte: new Date(`${currentYear}-01-01`),
                    lt: new Date(`${currentYear + 1}-01-01`)
                }
            }
        });

        // Calculate balances for each leave type
        const balances = leaveTypes.map((leaveType: any) => {
            // Find quota for this leave type
            const quota = quotas.find((q: any) => q.leaveTypeId === leaveType.id);

            // Calculate used days from approved leaves of this type
            const used = approvedLeaves
                .filter((leave: any) => leave.type === leaveType.name || leave.typeTh === leaveType.nameTh)
                .reduce((sum: number, leave: any) => sum + (leave.days || 0), 0);

            // If no quota record exists for user, show 0 (user hasn't been assigned quota yet)
            // Only show quota if user has a LeaveQuota record assigned
            let quotaValue = 0;
            if (quota) {
                quotaValue = quota.quota || 0;
            }
            // If no quota record, quotaValue stays 0

            const remaining = Math.max(0, quotaValue - used);

            return {
                id: leaveType.id.toString(),
                name: leaveType.name,
                nameTh: leaveType.nameTh,
                quota: quotaValue,
                used: used,
                remaining: remaining,
                color: getLeaveTypeColor(leaveType.name),
            };
        });

        res.json(balances);
    } catch (error: any) {
        logger.error('Get balances error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching leave balances',
            code: 'SERVER_ERROR'
        });
    }
};

// Helper function to get color for leave type
const getLeaveTypeColor = (typeName: string): string => {
    const name = typeName.toLowerCase();
    if (name.includes('sick')) return '#FFB74D'; // Orange
    if (name.includes('business') || name.includes('personal')) return '#4FC3F7'; // Light Blue
    if (name.includes('annual') || name.includes('vacation') || name.includes('holiday')) return '#81C784'; // Light Green
    return '#9E9E9E'; // Gray default
};

// Employee: Get My History
export const getMyLeaves = async (req: AuthRequest, res: Response) => {
    try {
        const leaves = await prisma.leaveRequest.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' }
        });
        res.json(leaves);
    } catch (error: any) {
        logger.error('Get my leaves error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching leaves',
            code: 'SERVER_ERROR'
        });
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
        logger.info('Leave cancelled', { leaveId: Number(id), userId: req.user.id });
        res.json(updated);
    } catch (error: any) {
        logger.error('Cancel leave error:', {
            error: error.message,
            stack: error.stack,
            leaveId: id,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error cancelling leave',
            code: 'SERVER_ERROR'
        });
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
    } catch (error: any) {
        logger.error('Get all leaves error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching leaves',
            code: 'SERVER_ERROR'
        });
    }
};

// HR/Manager: Approve/Reject
export const updateStatus = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    let { status } = req.body; // APPROVED or REJECTED
    const comment: string | undefined = req.body?.reason;

    // Convert status to uppercase enum format if needed
    if (status) {
        status = status.toUpperCase();
    }

    try {
        // มี workflow หลายขั้น → เดินผ่าน engine (ขั้นสุดท้ายจะอัปเดต entity ให้เอง)
        if (status === 'APPROVED' || status === 'REJECTED') {
            const instance = await prisma.approvalInstance.findUnique({
                where: { entityType_entityId: { entityType: 'LEAVE', entityId: Number(id) } },
            });

            if (instance && instance.status === 'PENDING') {
                const allowed = await canAct(instance, { id: req.user!.id, role: req.user!.role });
                if (!allowed) {
                    return res.status(403).json({ message: 'You are not the approver for this step', code: 'FORBIDDEN' });
                }

                const result = await decide(instance.id, { id: req.user!.id, role: req.user!.role }, status, comment);
                return res.json({ success: true, status: result.status, step: result.currentStep, finalized: result.finalized });
            }

            if (instance) {
                return res.status(409).json({ message: 'This request was already finalized', code: 'ALREADY_FINALIZED' });
            }
        }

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
    } catch (error: any) {
        logger.error('Update leave status error:', {
            error: error.message,
            stack: error.stack,
            leaveId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating status',
            code: 'SERVER_ERROR'
        });
    }
};
