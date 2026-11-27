import { Request, Response } from 'express';
import { PrismaClient, ExpenseStatus } from '@prisma/client';
import { AuthRequest } from '../middlewares/auth.middleware';
import { checkExpenseFraud } from '../services/fraudDetection.service';
import { canAct, decide, startApproval } from '../services/approval.service';

const prisma = new PrismaClient();

// Create new expense request
export const createExpense = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        const { amount, date, category, description, lineItems } = req.body;
        const receiptFile = req.file;

        if (!userId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        if (!amount || !category) {
            return res.status(400).json({ message: 'Amount and category are required' });
        }

        const expenseAmount = parseFloat(amount);
        const expenseDate = date ? new Date(date) : new Date();

        // ตรวจสอบ fraud ก่อนสร้าง expense
        const fraudCheck = await checkExpenseFraud(
            userId,
            expenseAmount,
            expenseDate,
            category
        );

        let receiptUrl = null;
        if (receiptFile) {
            receiptUrl = `/uploads/${receiptFile.filename}`;
        }

        // Parse line items if provided
        let parsedLineItems: any[] = [];
        if (lineItems) {
            try {
                parsedLineItems = typeof lineItems === 'string' ? JSON.parse(lineItems) : lineItems;
            } catch (e) {
                console.error('Error parsing lineItems:', e);
            }
        }

        const expense = await prisma.expense.create({
            data: {
                userId,
                amount: expenseAmount,
                date: expenseDate,
                category,
                description: description || null,
                receiptUrl,
                status: ExpenseStatus.PENDING,
                lineItems: parsedLineItems.length > 0 ? {
                    create: parsedLineItems.map((item: any) => ({
                        itemName: item.itemName || '',
                        quantity: parseFloat(item.quantity) || 1,
                        unitPrice: parseFloat(item.unitPrice) || 0,
                        amount: parseFloat(item.amount) || 0,
                        category: item.category || category,
                        description: item.description || null
                    }))
                } : undefined
            },
            include: {
                lineItems: true
            }
        });

        // Fetch user data separately
        const user = await prisma.user.findUnique({
            where: { id: expense.userId },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                employeeId: true,
                department: true
            }
        });

        // เริ่ม multi-step workflow (ถ้าบริษัทตั้ง chain ไว้)
        await startApproval('EXPENSE', expense.id, userId, expenseAmount);

        res.status(201).json({
            ...expense,
            user: user || null,
            fraudCheck: {
                isFraud: fraudCheck.isFraud,
                warnings: fraudCheck.warnings,
                riskLevel: fraudCheck.riskLevel
            }
        });
    } catch (error: any) {
        console.error('Create expense error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            meta: error.meta,
            stack: error.stack
        });
        res.status(500).json({ 
            message: 'Error creating expense',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get expenses (Employee sees own, Manager/HR sees all or department's)
export const getExpenses = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        const role = req.user?.role;
        const { status, limit, offset } = req.query;

        if (!userId) return res.status(401).json({ message: 'Unauthorized' });

        const whereClause: any = {};
        if (status) whereClause.status = status;

        if (role === 'EMPLOYEE') {
            whereClause.userId = userId;
        } else {
            // HR/CEO/Manager can see all for now, or filter by params
            // If specific user filter requested
            if (req.query.userId) {
                whereClause.userId = parseInt(String(req.query.userId));
            }
        }

        const expenses = await prisma.expense.findMany({
            where: whereClause,
            orderBy: { createdAt: 'desc' },
            take: limit ? parseInt(String(limit)) : 50,
            skip: offset ? parseInt(String(offset)) : 0,
            include: {
                lineItems: true
            }
        });

        // Fetch user data separately
        const expensesWithUser = await Promise.all(
            expenses.map(async (expense) => {
                try {
                    const user = await prisma.user.findUnique({
                        where: { id: expense.userId },
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            employeeId: true,
                            department: true
                        }
                    });
                    return {
                        ...expense,
                        user: user || null
                    };
                } catch (err) {
                    console.error('Error fetching user for expense:', err);
                    return {
                        ...expense,
                        user: null
                    };
                }
            })
        );

        res.json(expensesWithUser || []);
    } catch (error: any) {
        console.error('Get expenses error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            meta: error.meta,
            stack: error.stack
        });
        res.status(500).json({ 
            message: 'Error fetching expenses',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Update expense status (Approve/Reject/Pay)
export const updateExpenseStatus = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { status, rejectionReason, paymentMethod, paymentNote } = req.body;
        const approverId = req.user?.id;

        if (!['APPROVED', 'REJECTED', 'PAID'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        // ถ้ามี workflow หลายขั้น ให้เดินผ่าน engine ก่อน (ขั้นสุดท้ายจะอัปเดต entity ให้เอง)
        if (status === 'APPROVED' || status === 'REJECTED') {
            const instance = await prisma.approvalInstance.findUnique({
                where: { entityType_entityId: { entityType: 'EXPENSE', entityId: parseInt(id) } },
            });

            if (instance && instance.status === 'PENDING') {
                const allowed = await canAct(instance, { id: req.user!.id, role: req.user!.role });
                if (!allowed) {
                    return res.status(403).json({ message: 'You are not the approver for this step', code: 'FORBIDDEN' });
                }

                const result = await decide(instance.id, { id: req.user!.id, role: req.user!.role }, status, rejectionReason);
                return res.json({ success: true, status: result.status, step: result.currentStep, finalized: result.finalized });
            }

            if (instance) {
                return res.status(409).json({ message: 'This request was already finalized', code: 'ALREADY_FINALIZED' });
            }
        }

        const updateData: any = {
            status,
            rejectionReason: status === 'REJECTED' ? rejectionReason : null,
            approverId
        };

        // If status is PAID, save payment information
        if (status === 'PAID') {
            updateData.paymentMethod = paymentMethod || 'TRANSFER';
            updateData.paymentNote = paymentNote || null;
            updateData.paidAt = new Date();
            updateData.paidBy = approverId;
        } else {
            // Clear payment info if status changes from PAID
            updateData.paymentMethod = null;
            updateData.paymentNote = null;
            updateData.paidAt = null;
            updateData.paidBy = null;
        }

        const expense = await prisma.expense.update({
            where: { id: parseInt(id) },
            data: updateData,
            include: {
                lineItems: true
            }
        });

        // Fetch user data separately
        const user = await prisma.user.findUnique({
            where: { id: expense.userId },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                employeeId: true,
                department: true
            }
        });

        res.json({
            ...expense,
            user: user || null
        });
    } catch (error: any) {
        console.error('Update expense error:', error);
        res.status(500).json({ 
            message: 'Error updating expense',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get summary stats (Total pending, Total approved this month)
export const getExpenseStats = async (req: AuthRequest, res: Response) => {
    try {
        // Implementation for dashboard stats
        const pendingCount = await prisma.expense.count({ where: { status: 'PENDING' } });
        const approvedSum = await prisma.expense.aggregate({
            _sum: { amount: true },
            where: { status: 'APPROVED' }
        });

        res.json({
            pendingCount,
            totalApprovedAmount: approvedSum._sum.amount || 0
        });
    } catch (error) {
        res.status(500).json({ message: 'Error getting stats' });
    }
}

// Get Logged In User's Expenses
export const getMyExpenses = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // First try without user relation to see if basic query works
        const expenses = await prisma.expense.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            include: {
                lineItems: true
            }
        });

        // Then fetch user data separately if needed
        const expensesWithUser = await Promise.all(
            expenses.map(async (expense) => {
                try {
                    const user = await prisma.user.findUnique({
                        where: { id: expense.userId },
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            employeeId: true,
                            department: true
                        }
                    });
                    return {
                        ...expense,
                        user: user || null
                    };
                } catch (err) {
                    console.error('Error fetching user for expense:', err);
                    return {
                        ...expense,
                        user: null
                    };
                }
            })
        );

        res.json(expensesWithUser || []);
    } catch (error: any) {
        console.error('Get my expenses error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            meta: error.meta,
            stack: error.stack
        });
        res.status(500).json({ 
            message: 'Error fetching my expenses',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get Logged In User's Stats
export const getMyStats = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const pendingCount = await prisma.expense.count({
            where: { userId, status: 'PENDING' }
        });

        const approvedSum = await prisma.expense.aggregate({
            _sum: { amount: true },
            where: { userId, status: 'APPROVED' }
        });

        const pendingSum = await prisma.expense.aggregate({
            _sum: { amount: true },
            where: { userId, status: 'PENDING' }
        });

        const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const paidSum = await prisma.expense.aggregate({
            _sum: { amount: true },
            where: { 
                userId, 
                status: 'PAID',
                createdAt: {
                    gte: firstDayOfMonth
                }
            }
        });

        const paidCount = await prisma.expense.count({
            where: { 
                userId, 
                status: 'PAID',
                createdAt: {
                    gte: firstDayOfMonth
                }
            }
        });

        const approvedCount = await prisma.expense.count({
            where: { userId, status: 'APPROVED' }
        });

        res.json({
            pendingCount: pendingCount || 0,
            pendingAmount: pendingSum._sum?.amount || 0,
            approvedCount: approvedCount || 0,
            approvedAmount: approvedSum._sum?.amount || 0,
            totalApprovedAmount: approvedSum._sum?.amount || 0,
            paidCount: paidCount || 0,
            paidAmount: paidSum._sum?.amount || 0
        });
    } catch (error: any) {
        console.error('Get my stats error:', error);
        console.error('Error details:', {
            message: error.message,
            code: error.code,
            meta: error.meta
        });
        res.status(500).json({ 
            message: 'Error fetching my stats',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};
