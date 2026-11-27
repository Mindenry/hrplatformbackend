import request from 'supertest';
import app from '../app';
import prisma from '../utils/prisma';

const login = async (email: string) => {
    const response = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'password123', platform: 'mobile' })
        .expect(200);
    return response.body.token as string;
};

describe('Approval workflow (multi-step)', () => {
    let chainId: number;
    let leaveId: number;
    let instanceId: number;
    let employeeToken: string;
    let managerToken: string;
    let adminToken: string;

    beforeAll(async () => {
        const chain = await prisma.approvalChain.create({
            data: {
                entityType: 'LEAVE',
                name: 'Test chain',
                minAmount: 0,
                isActive: true,
                steps: {
                    create: [
                        { order: 1, approverType: 'ROLE', role: 'MANAGER' },
                        { order: 2, approverType: 'ROLE', role: 'HR_ADMIN' },
                    ],
                },
            },
        });
        chainId = chain.id;

        employeeToken = await login('pim@takohr.com');
        managerToken = await login('malee@takohr.com');
        adminToken = await login('admin@takohr.com');
    });

    afterAll(async () => {
        if (instanceId) await prisma.approvalAction.deleteMany({ where: { instanceId } });
        if (instanceId) await prisma.approvalInstance.deleteMany({ where: { id: instanceId } });
        if (leaveId) await prisma.leaveRequest.deleteMany({ where: { id: leaveId } });
        if (chainId) await prisma.approvalChain.delete({ where: { id: chainId } });
    });

    it('routes a request through both steps before final approval', async () => {
        const created = await request(app)
            .post('/api/leaves')
            .set('Authorization', `Bearer ${employeeToken}`)
            .send({
                type: 'Annual Leave',
                startDate: '2026-12-20',
                endDate: '2026-12-21',
                reason: 'Workflow test',
            })
            .expect(200);

        leaveId = created.body.id;

        const instance = await prisma.approvalInstance.findUnique({
            where: { entityType_entityId: { entityType: 'LEAVE', entityId: leaveId } },
        });
        expect(instance).not.toBeNull();
        instanceId = instance!.id;
        expect(instance!.currentStep).toBe(1);

        // ผู้จัดการอนุมัติขั้นแรก
        const step1 = await request(app)
            .put(`/api/approvals/leave-${leaveId}/approve`)
            .set('Authorization', `Bearer ${managerToken}`)
            .send({})
            .expect(200);

        expect(step1.body.finalized).toBe(false);
        expect(step1.body.step).toBe(2);

        // ยังไม่อนุมัติจริง จนกว่า HR จะอนุมัติขั้นสอง
        const afterStep1 = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });
        expect(afterStep1!.status).toBe('PENDING');

        // HR อนุมัติขั้นสุดท้าย
        const step2 = await request(app)
            .put(`/api/approvals/leave-${leaveId}/approve`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({})
            .expect(200);

        expect(step2.body.finalized).toBe(true);
        expect(step2.body.status).toBe('APPROVED');

        const finalized = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });
        expect(finalized!.status).toBe('APPROVED');
    });

    it('rejects an approver who is not at the current step', async () => {
        await request(app)
            .put(`/api/approvals/leave-${leaveId}/approve`)
            .set('Authorization', `Bearer ${managerToken}`)
            .send({})
            .expect(409);
    });
});
