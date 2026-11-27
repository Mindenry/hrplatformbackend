import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import { canAct, decide, parseApprovalId, startApproval } from '../services/approval.service';

type UnifiedStatus = 'Pending' | 'Approved' | 'Rejected';
type ApprovalType = 'Leave' | 'OT' | 'Expense';

interface ApprovalItem {
    id: string;
    type: ApprovalType;
    typeTh: string;
    applicationType: string;
    employeeId: string;
    employeeName: string;
    department: string | null;
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    startSession?: string;
    endSession?: string;
    submittedAt: string;
    status: UnifiedStatus;
    leaveType?: string;
    amount?: number;
    currentStep?: number;
    totalSteps?: number;
    awaitingMe?: boolean;
}

const toUnifiedStatus = (status: string): UnifiedStatus => {
    switch (status.toUpperCase()) {
        case 'APPROVED':
        case 'PAID':
            return 'Approved';
        case 'REJECTED':
            return 'Rejected';
        default:
            return 'Pending';
    }
};

const employeeName = (user: { firstName: string; lastName: string }) =>
    `${user.firstName} ${user.lastName}`.trim();

// GET /api/approvals?status=Pending&type=Leave
export const getApprovals = async (req: AuthRequest, res: Response) => {
    try {
        // workflow ใหม่ตัดสินสิทธิ์จากขั้นอนุมัติ ไม่ใช่จาก managerId อีกต่อไป
        // จึงดึงทั้งหมดของบริษัทแล้วกรองด้วย canAct (ส่วนรายการที่ไม่มี workflow ยังใช้ managerId)
        const [leaves, ots, expenses, chains] = await Promise.all([
            prisma.leaveRequest.findMany({
                include: {
                    user: { select: { employeeId: true, firstName: true, lastName: true, department: true, managerId: true } },
                },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.oTRequest.findMany({
                include: {
                    user: { select: { employeeId: true, firstName: true, lastName: true, department: true, managerId: true } },
                },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.expense.findMany({
                include: {
                    user: { select: { employeeId: true, firstName: true, lastName: true, department: true, managerId: true } },
                },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.approvalChain.findMany({
                where: { isActive: true },
                include: { steps: { orderBy: { order: 'asc' } } },
            }),
        ]);

        const instances = await prisma.approvalInstance.findMany({
            where: { status: 'PENDING' },
        });
        const instanceByKey = new Map(instances.map((row) => [`${row.entityType}:${row.entityId}`, row]));

        const totalStepsFor = (entityType: string) => {
            const chain = chains.find((row) => row.entityType === entityType);
            return chain?.steps.length ?? 0;
        };

        const items: ApprovalItem[] = [
            ...leaves.map((leave) => ({
                id: `leave-${leave.id}`,
                type: 'Leave' as const,
                typeTh: leave.typeTh || leave.type,
                applicationType: 'Leave Application',
                employeeId: leave.user.employeeId,
                employeeName: employeeName(leave.user),
                department: leave.user.department,
                title: leave.typeTh || leave.type,
                description: leave.reason || '',
                startDate: leave.startDate.toISOString(),
                endDate: leave.endDate.toISOString(),
                submittedAt: leave.createdAt.toISOString(),
                status: toUnifiedStatus(leave.status),
                leaveType: leave.type,
                ...stepInfo(instanceByKey.get(`LEAVE:${leave.id}`), totalStepsFor('LEAVE')),
            })),
            ...ots.map((ot) => ({
                id: `ot-${ot.id}`,
                type: 'OT' as const,
                typeTh: 'ล่วงเวลา',
                applicationType: 'Overtime Application',
                employeeId: ot.user.employeeId,
                employeeName: employeeName(ot.user),
                department: ot.user.department,
                title: `OT ${ot.hours} ชั่วโมง`,
                description: ot.reason || '',
                startDate: ot.date.toISOString(),
                endDate: ot.date.toISOString(),
                startSession: ot.startTime,
                endSession: ot.endTime,
                submittedAt: ot.createdAt.toISOString(),
                status: toUnifiedStatus(ot.status),
                ...stepInfo(instanceByKey.get(`OT:${ot.id}`), totalStepsFor('OT')),
            })),
            ...expenses.map((expense) => ({
                id: `expense-${expense.id}`,
                type: 'Expense' as const,
                typeTh: 'ค่าใช้จ่าย',
                applicationType: 'Expense Claim',
                employeeId: expense.user.employeeId,
                employeeName: employeeName(expense.user),
                department: expense.user.department,
                title: expense.category,
                description: expense.description || '',
                startDate: expense.date.toISOString(),
                endDate: expense.date.toISOString(),
                submittedAt: expense.createdAt.toISOString(),
                status: toUnifiedStatus(expense.status),
                amount: expense.amount,
                ...stepInfo(instanceByKey.get(`EXPENSE:${expense.id}`), totalStepsFor('EXPENSE')),
            })),
        ];

        // ถ้ามี workflow: แสดงเฉพาะที่ผู้ใช้เป็นผู้อนุมัติขั้นปัจจุบัน (หรือมีคนมอบอำนาจให้)
        const withPermission = await Promise.all(
            items
                .filter((item) => item.status === 'Pending')
                .map(async (item) => {
                    const instance = instanceByKey.get(`${item.type === 'Leave' ? 'LEAVE' : item.type === 'OT' ? 'OT' : 'EXPENSE'}:${item.id.split('-')[1]}`);
                    if (!instance) return { item, allowed: null as boolean | null };
                    const allowed = await canAct(instance, { id: req.user!.id, role: req.user!.role });
                    return { item, allowed };
                })
        );

        const pendingById = new Map(withPermission.map((row) => [row.item.id, row.allowed]));

        const statusFilter = req.query.status ? toUnifiedStatus(String(req.query.status)) : null;
        const typeFilter = req.query.type ? String(req.query.type).toLowerCase() : null;

        const filtered = items
            .map((item) => {
                const allowed = pendingById.get(item.id);
                return { ...item, awaitingMe: allowed === true };
            })
            .filter((item) => {
                if (item.status !== 'Pending') return true;
                const allowed = pendingById.get(item.id);
                return allowed === null || allowed === true;
            })
            .filter((item) => (statusFilter ? item.status === statusFilter : true))
            .filter((item) => (typeFilter ? item.type.toLowerCase() === typeFilter : true))
            .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

        // รายการที่ยังไม่มี workflow: MANAGER เห็นเฉพาะลูกน้องของตัวเอง
        const isManagerOnly = req.user?.role === 'MANAGER';
        if (isManagerOnly) {
            const managerIdByEmployee = new Map<string, number | null>();
            leaves.forEach((leave) => managerIdByEmployee.set(`leave-${leave.id}`, leave.user.managerId));
            ots.forEach((ot) => managerIdByEmployee.set(`ot-${ot.id}`, ot.user.managerId));
            expenses.forEach((expense) => managerIdByEmployee.set(`expense-${expense.id}`, expense.user.managerId));

            const visible = filtered.filter((item) => {
                const hasWorkflow = pendingById.has(item.id) && pendingById.get(item.id) !== null;
                if (hasWorkflow) return true;
                return managerIdByEmployee.get(item.id) === req.user!.id;
            });

            return res.json(visible);
        }

        res.json(filtered);
    } catch (error: any) {
        logger.error('Get approvals error:', { error: error.message, userId: req.user?.id });
        res.status(500).json({ message: 'Error fetching approvals', code: 'SERVER_ERROR' });
    }
};

const stepInfo = (instance: { currentStep: number } | undefined, totalSteps: number) =>
    instance
        ? { currentStep: instance.currentStep, totalSteps: totalSteps || undefined }
        : {};

const applyDecisionFallback = async (
    req: AuthRequest,
    res: Response,
    parsed: { type: 'LEAVE' | 'OT' | 'EXPENSE'; id: number },
    decision: 'APPROVED' | 'REJECTED'
) => {
    const approverId = req.user!.id;
    const reason: string | undefined = req.body?.reason;

    if (parsed.type === 'LEAVE') {
        const updated = await prisma.leaveRequest.update({
            where: { id: parsed.id },
            data: { status: decision, approverId },
        });
        await prisma.notification.create({
            data: {
                userId: updated.userId,
                type: 'leave',
                title: `Leave Request ${decision}`,
                message:
                    decision === 'APPROVED'
                        ? 'คำขอลาของคุณได้รับอนุมัติแล้ว'
                        : `คำขอลาของคุณถูกปฏิเสธ${reason ? `: ${reason}` : ''}`,
                relatedId: updated.id.toString(),
            },
        });
        return res.json({ success: true, id: `leave-${updated.id}`, status: toUnifiedStatus(updated.status) });
    }

    if (parsed.type === 'OT') {
        const updated = await prisma.oTRequest.update({
            where: { id: parsed.id },
            data: { status: decision, approverId },
        });
        await prisma.notification.create({
            data: {
                userId: updated.userId,
                type: 'ot',
                title: `OT Request ${decision}`,
                message:
                    decision === 'APPROVED'
                        ? 'คำขอ OT ของคุณได้รับอนุมัติแล้ว'
                        : `คำขอ OT ของคุณถูกปฏิเสธ${reason ? `: ${reason}` : ''}`,
                relatedId: updated.id.toString(),
            },
        });
        return res.json({ success: true, id: `ot-${updated.id}`, status: toUnifiedStatus(updated.status) });
    }

    const updated = await prisma.expense.update({
        where: { id: parsed.id },
        data: {
            status: decision,
            approverId,
            rejectionReason: decision === 'REJECTED' ? reason || null : null,
        },
    });
    await prisma.notification.create({
        data: {
            userId: updated.userId,
            type: 'expense',
            title: `Expense Claim ${decision}`,
            message:
                decision === 'APPROVED'
                    ? 'เบิกค่าใช้จ่ายของคุณได้รับอนุมัติแล้ว'
                    : `เบิกค่าใช้จ่ายของคุณถูกปฏิเสธ${reason ? `: ${reason}` : ''}`,
            relatedId: updated.id.toString(),
        },
    });
    return res.json({ success: true, id: `expense-${updated.id}`, status: toUnifiedStatus(updated.status) });
};

const handleDecision = async (req: AuthRequest, res: Response, decision: 'APPROVED' | 'REJECTED') => {
    const parsed = parseApprovalId(req.params.id);
    if (!parsed) {
        return res.status(400).json({
            message: 'Approval id must look like leave-1, ot-2 or expense-3',
            code: 'INVALID_APPROVAL_ID',
        });
    }

    try {
        const instance = await prisma.approvalInstance.findUnique({
            where: { entityType_entityId: { entityType: parsed.type, entityId: parsed.id } },
        });

        // ไม่มี workflow → ใช้พฤติกรรมเดิม (role-based)
        if (!instance) {
            return applyDecisionFallback(req, res, parsed, decision);
        }

        if (instance.status !== 'PENDING') {
            return res.status(409).json({ message: 'This request was already finalized', code: 'ALREADY_FINALIZED' });
        }

        const allowed = await canAct(instance, { id: req.user!.id, role: req.user!.role });
        if (!allowed) {
            return res.status(403).json({ message: 'You are not the approver for this step', code: 'FORBIDDEN' });
        }

        const result = await decide(instance.id, { id: req.user!.id, role: req.user!.role }, decision, req.body?.reason);

        res.json({
            success: true,
            id: req.params.id,
            status: result.status,
            step: result.currentStep,
            finalized: result.finalized,
        });
    } catch (error: any) {
        if (error.code === 'ALREADY_FINALIZED') {
            return res.status(409).json({ message: 'This request was already finalized', code: 'ALREADY_FINALIZED' });
        }
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Approval not found', code: 'NOT_FOUND' });
        }
        logger.error('Update approval error:', { error: error.message, approvalId: req.params.id });
        res.status(500).json({ message: 'Error updating approval', code: 'SERVER_ERROR' });
    }
};

export const approve = (req: AuthRequest, res: Response) => handleDecision(req, res, 'APPROVED');
export const reject = (req: AuthRequest, res: Response) => handleDecision(req, res, 'REJECTED');

// ============================================
// Chain configuration
// ============================================

export const listChains = async (_req: AuthRequest, res: Response) => {
    try {
        const chains = await prisma.approvalChain.findMany({
            include: { steps: { orderBy: { order: 'asc' } } },
            orderBy: [{ entityType: 'asc' }, { minAmount: 'asc' }],
        });
        res.json(chains);
    } catch (error: any) {
        logger.error('List approval chains error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching chains', code: 'SERVER_ERROR' });
    }
};

export const createChain = async (req: AuthRequest, res: Response) => {
    const entityType = String(req.body?.entityType ?? '').toUpperCase();
    const name = String(req.body?.name ?? '').trim();
    const steps = Array.isArray(req.body?.steps) ? req.body.steps : [];

    if (!['LEAVE', 'OT', 'EXPENSE'].includes(entityType)) {
        return res.status(400).json({ message: 'entityType must be LEAVE, OT or EXPENSE', code: 'VALIDATION_ERROR' });
    }
    if (!name || steps.length === 0) {
        return res.status(400).json({ message: 'name and at least one step are required', code: 'VALIDATION_ERROR' });
    }

    try {
        const chain = await prisma.approvalChain.create({
            data: {
                entityType: entityType as any,
                name,
                minAmount: Number(req.body?.minAmount ?? 0) || 0,
                steps: {
                    create: steps.map((step: any, index: number) => ({
                        order: index + 1,
                        approverType: String(step.approverType ?? 'ROLE').toUpperCase(),
                        role: step.role ? String(step.role).toUpperCase() : null,
                        userId: step.userId ? Number(step.userId) : null,
                    })),
                },
            },
            include: { steps: { orderBy: { order: 'asc' } } },
        });

        res.status(201).json(chain);
    } catch (error: any) {
        logger.error('Create approval chain error:', { error: error.message });
        res.status(500).json({ message: 'Error creating chain', code: 'SERVER_ERROR' });
    }
};

export const updateChain = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid chain id', code: 'VALIDATION_ERROR' });
    }

    try {
        const data: Record<string, unknown> = {};
        if (req.body?.name !== undefined) data.name = String(req.body.name);
        if (req.body?.minAmount !== undefined) data.minAmount = Number(req.body.minAmount) || 0;
        if (req.body?.isActive !== undefined) data.isActive = req.body.isActive === true;

        if (Array.isArray(req.body?.steps)) {
            data.steps = {
                deleteMany: {},
                create: req.body.steps.map((step: any, index: number) => ({
                    order: index + 1,
                    approverType: String(step.approverType ?? 'ROLE').toUpperCase(),
                    role: step.role ? String(step.role).toUpperCase() : null,
                    userId: step.userId ? Number(step.userId) : null,
                })),
            };
        }

        const chain = await prisma.approvalChain.update({
            where: { id },
            data: data as any,
            include: { steps: { orderBy: { order: 'asc' } } },
        });
        res.json(chain);
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Chain not found', code: 'NOT_FOUND' });
        }
        logger.error('Update approval chain error:', { error: error.message, id });
        res.status(500).json({ message: 'Error updating chain', code: 'SERVER_ERROR' });
    }
};

export const deleteChain = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid chain id', code: 'VALIDATION_ERROR' });
    }

    try {
        await prisma.approvalChain.update({ where: { id }, data: { isActive: false } });
        res.json({ success: true });
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Chain not found', code: 'NOT_FOUND' });
        }
        logger.error('Delete approval chain error:', { error: error.message, id });
        res.status(500).json({ message: 'Error deleting chain', code: 'SERVER_ERROR' });
    }
};

// ============================================
// Delegation
// ============================================

export const listDelegations = async (req: AuthRequest, res: Response) => {
    try {
        const rows = await prisma.approvalDelegate.findMany({
            where: { delegatorId: req.user!.id },
            orderBy: { createdAt: 'desc' },
        });

        const delegateIds = rows.map((row) => row.delegateId);
        const users = await prisma.user.findMany({
            where: { id: { in: delegateIds } },
            select: { id: true, firstName: true, lastName: true, role: true },
        });
        const userMap = new Map(users.map((user) => [user.id, user]));

        res.json(
            rows.map((row) => ({
                ...row,
                delegateName: userMap.get(row.delegateId)
                    ? `${userMap.get(row.delegateId)!.firstName} ${userMap.get(row.delegateId)!.lastName}`.trim()
                    : null,
            }))
        );
    } catch (error: any) {
        logger.error('List delegations error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching delegations', code: 'SERVER_ERROR' });
    }
};

export const createDelegation = async (req: AuthRequest, res: Response) => {
    const delegateEmail = String(req.body?.delegateEmail ?? '').trim().toLowerCase();
    const startDate = new Date(String(req.body?.startDate ?? ''));
    const endDate = new Date(String(req.body?.endDate ?? ''));

    if (!delegateEmail || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return res.status(400).json({ message: 'delegateEmail, startDate and endDate are required', code: 'VALIDATION_ERROR' });
    }
    if (endDate < startDate) {
        return res.status(400).json({ message: 'endDate must be after startDate', code: 'VALIDATION_ERROR' });
    }

    try {
        const delegate = await prisma.user.findUnique({ where: { email: delegateEmail }, select: { id: true } });
        if (!delegate) {
            return res.status(404).json({ message: 'Delegate user not found', code: 'NOT_FOUND' });
        }
        if (delegate.id === req.user!.id) {
            return res.status(400).json({ message: 'Cannot delegate to yourself', code: 'VALIDATION_ERROR' });
        }

        const row = await prisma.approvalDelegate.create({
            data: {
                delegatorId: req.user!.id,
                delegateId: delegate.id,
                startDate,
                endDate,
            },
        });
        res.status(201).json(row);
    } catch (error: any) {
        logger.error('Create delegation error:', { error: error.message });
        res.status(500).json({ message: 'Error creating delegation', code: 'SERVER_ERROR' });
    }
};

export const deleteDelegation = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid delegation id', code: 'VALIDATION_ERROR' });
    }

    try {
        await prisma.approvalDelegate.update({ where: { id }, data: { isActive: false } });
        res.json({ success: true });
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Delegation not found', code: 'NOT_FOUND' });
        }
        logger.error('Delete delegation error:', { error: error.message, id });
        res.status(500).json({ message: 'Error deleting delegation', code: 'SERVER_ERROR' });
    }
};

/** GET /api/approvals/delegated-to-me */
export const delegatedToMe = async (req: AuthRequest, res: Response) => {
    try {
        const rows = await prisma.approvalDelegate.findMany({
            where: { delegateId: req.user!.id, isActive: true, startDate: { lte: new Date() }, endDate: { gte: new Date() } },
        });
        const delegatorIds = rows.map((row) => row.delegatorId);
        const users = await prisma.user.findMany({
            where: { id: { in: delegatorIds } },
            select: { id: true, firstName: true, lastName: true, role: true },
        });
        res.json(users);
    } catch (error: any) {
        logger.error('Delegated-to-me error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching delegations', code: 'SERVER_ERROR' });
    }
};

export { startApproval };
