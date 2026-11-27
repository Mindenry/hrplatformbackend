import prisma from '../utils/prisma';
import logger from '../utils/logger';

export type ApprovalEntityType = 'LEAVE' | 'OT' | 'EXPENSE';
export type Decision = 'APPROVED' | 'REJECTED';

interface ActingUser {
    id: number;
    role: string;
}

const now = () => new Date();

/** แปลง id แบบ "leave-3" เป็น entity + id */
export const parseApprovalId = (rawId: string): { type: ApprovalEntityType; id: number } | null => {
    const match = /^(leave|ot|expense)-(\d+)$/i.exec(rawId);
    if (!match) return null;

    const map: Record<string, ApprovalEntityType> = { leave: 'LEAVE', ot: 'OT', expense: 'EXPENSE' };
    return { type: map[match[1].toLowerCase()], id: Number(match[2]) };
};

/**
 * เริ่ม workflow ให้คำขอ — ถ้าไม่มี chain ที่ตั้งไว้ จะคืน null
 * และระบบจะใช้พฤติกรรมเดิม (role-based) ต่อไป
 */
export const startApproval = async (
    entityType: ApprovalEntityType,
    entityId: number,
    requesterId: number,
    amount = 0
) => {
    const existing = await prisma.approvalInstance.findUnique({
        where: { entityType_entityId: { entityType, entityId } },
    });
    if (existing) return existing;

    const chain = await prisma.approvalChain.findFirst({
        where: { entityType, isActive: true, minAmount: { lte: amount } },
        orderBy: { minAmount: 'desc' },
        include: { steps: { orderBy: { order: 'asc' } } },
    });

    if (!chain || chain.steps.length === 0) return null;

    const instance = await prisma.approvalInstance.create({
        data: {
            entityType,
            entityId,
            requesterId,
            chainId: chain.id,
            currentStep: chain.steps[0].order,
            status: 'PENDING',
        },
    });

    logger.info('Approval started', { entityType, entityId, chainId: chain.id, steps: chain.steps.length });
    return instance;
};

const isStepApprover = (step: { approverType: string; role: string | null; userId: number | null }, userId: number, role: string, requesterManagerId: number | null) => {
    if (step.approverType === 'ROLE') return role === step.role;
    if (step.approverType === 'USER') return userId === step.userId;
    if (step.approverType === 'MANAGER') return requesterManagerId === userId;
    return false;
};

const activeDelegateFor = async (userId: number): Promise<number[]> => {
    const rows = await prisma.approvalDelegate.findMany({
        where: { delegateId: userId, isActive: true, startDate: { lte: now() }, endDate: { gte: now() } },
        select: { delegatorId: true },
    });
    return rows.map((row) => row.delegatorId);
};

/**
 * ตรวจว่าผู้ใช้คนนี้เป็นผู้อนุมัติของขั้นปัจจุบันหรือไม่
 * (รวมกรณีได้รับมอบอำนาจจากผู้อนุมัติตัวจริง)
 */
export const canAct = async (
    instance: { requesterId: number; currentStep: number; chainId: number | null },
    user: ActingUser
): Promise<boolean> => {
    if (!instance.chainId) return false;

    const [chain, requester] = await Promise.all([
        prisma.approvalChain.findUnique({ where: { id: instance.chainId }, include: { steps: true } }),
        prisma.user.findUnique({ where: { id: instance.requesterId }, select: { managerId: true } }),
    ]);

    const step = chain?.steps.find((row) => row.order === instance.currentStep);
    if (!step) return false;

    if (isStepApprover(step, user.id, user.role, requester?.managerId ?? null)) return true;

    // ผู้รับมอบอำนาจ: ถ้าผู้ที่มอบสิทธิ์เป็นผู้อนุมัติของขั้นนี้ ให้ผู้รับทำแทนได้
    const delegators = await activeDelegateFor(user.id);
    return delegators.some((delegatorId) => isStepApprover(step, delegatorId, user.role, requester?.managerId ?? null));
};

/** อัปเดตสถานะของ entity จริง + แจ้งเตือนผู้ขอ */
const applyDecision = async (
    entityType: ApprovalEntityType,
    entityId: number,
    decision: Decision,
    reason?: string
) => {
    if (entityType === 'LEAVE') {
        const updated = await prisma.leaveRequest.update({
            where: { id: entityId },
            data: { status: decision },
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
        return;
    }

    if (entityType === 'OT') {
        const updated = await prisma.oTRequest.update({
            where: { id: entityId },
            data: { status: decision },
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
        return;
    }

    const updated = await prisma.expense.update({
        where: { id: entityId },
        data: {
            status: decision,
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
};

export interface DecideResult {
    finalized: boolean;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    currentStep: number;
}

/** บันทึกผลอนุมัติขั้นปัจจุบัน แล้วเลื่อนไปขั้นถัดไปหรือปิดงาน */
export const decide = async (
    instanceId: number,
    actor: ActingUser,
    decision: Decision,
    comment?: string
): Promise<DecideResult> => {
    const instance = await prisma.approvalInstance.findUnique({ where: { id: instanceId } });
    if (!instance) throw Object.assign(new Error('Approval not found'), { code: 'NOT_FOUND' });
    if (instance.status !== 'PENDING') {
        throw Object.assign(new Error('Approval already finalized'), { code: 'ALREADY_FINALIZED' });
    }

    await prisma.approvalAction.create({
        data: {
            instanceId,
            step: instance.currentStep,
            actorId: actor.id,
            decision,
            comment: comment ?? null,
        },
    });

    if (decision === 'REJECTED') {
        await prisma.approvalInstance.update({
            where: { id: instanceId },
            data: { status: 'REJECTED' },
        });
        await applyDecision(instance.entityType, instance.entityId, 'REJECTED', comment);
        return { finalized: true, status: 'REJECTED', currentStep: instance.currentStep };
    }

    const chain = instance.chainId
        ? await prisma.approvalChain.findUnique({
              where: { id: instance.chainId },
              include: { steps: { orderBy: { order: 'asc' } } },
          })
        : null;

    const nextStep = chain?.steps.find((step) => step.order > instance.currentStep);

    if (nextStep) {
        await prisma.approvalInstance.update({
            where: { id: instanceId },
            data: { currentStep: nextStep.order },
        });
        logger.info('Approval advanced', { instanceId, from: instance.currentStep, to: nextStep.order });
        return { finalized: false, status: 'PENDING', currentStep: nextStep.order };
    }

    await prisma.approvalInstance.update({
        where: { id: instanceId },
        data: { status: 'APPROVED' },
    });
    await applyDecision(instance.entityType, instance.entityId, 'APPROVED');
    return { finalized: true, status: 'APPROVED', currentStep: instance.currentStep };
};

/** รายชื่อผู้ที่มอบอำนาจให้ฉันตอนนี้ (ใช้แสดงใน UI) */
export const myDelegators = async (userId: number) => {
    const delegators = await activeDelegateFor(userId);
    if (!delegators.length) return [];

    return prisma.user.findMany({
        where: { id: { in: delegators } },
        select: { id: true, firstName: true, lastName: true, role: true },
    });
};
