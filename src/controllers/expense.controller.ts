import { Request, Response } from 'express';
import { PrismaClient, ExpenseStatus } from '@prisma/client';
import { AuthRequest } from '../middlewares/auth.middleware';

const prisma = new PrismaClient();

// Create new expense request
export const createExpense = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        const { amount, date, category, description } = req.body;
        const receiptFile = req.file;

        if (!userId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        if (!amount || !category) {
            return res.status(400).json({ message: 'Amount and category are required' });
        }

        let receiptUrl = null;
        if (receiptFile) {
            // In a real app, upload to S3/Cloud storage. Here we just use the local path if served statistically or assume logic handles it.
            // For now, assuming `uploadRoutes` or similar handles upload and we just get the URL or path.
            // But since we are using `multer` in routes, we have `req.file`.
            // Let's assume we save relative path or full URL.
            receiptUrl = `/uploads/${receiptFile.filename}`;
        }

        const expense = await prisma.expense.create({
            data: {
                userId,
                amount: parseFloat(amount),
                date: new Date(date),
                category,
                description,
                receiptUrl,
                status: ExpenseStatus.PENDING
            }
        });

        res.status(201).json(expense);
    } catch (error) {
        console.error('Create expense error:', error);
        res.status(500).json({ message: 'Error creating expense' });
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
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        employeeId: true,
                        department: true // Assuming department string or relation
                    }
                }
            },
            orderBy: { createdAt: 'desc' },
            take: limit ? parseInt(String(limit)) : 50,
            skip: offset ? parseInt(String(offset)) : 0
        });

        res.json(expenses);
    } catch (error) {
        console.error('Get expenses error:', error);
        res.status(500).json({ message: 'Error fetching expenses' });
    }
};

// Update expense status (Approve/Reject)
export const updateExpenseStatus = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { status, rejectionReason } = req.body;
        const approverId = req.user?.id;

        if (!['APPROVED', 'REJECTED', 'PAID'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const expense = await prisma.expense.update({
            where: { id: parseInt(id) },
            data: {
                status,
                rejectionReason: status === 'REJECTED' ? rejectionReason : null,
                approverId
            }
        });

        res.json(expense);
    } catch (error) {
        console.error('Update expense error:', error);
        res.status(500).json({ message: 'Error updating expense' });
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

        const expenses = await prisma.expense.findMany({
            where: { userId },
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        employeeId: true,
                        department: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(expenses);
    } catch (error) {
        console.error('Get my expenses error:', error);
        res.status(500).json({ message: 'Error fetching my expenses' });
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

        res.json({
            pendingCount,
            totalApprovedAmount: approvedSum._sum.amount || 0
        });
    } catch (error) {
        console.error('Get my stats error:', error);
        res.status(500).json({ message: 'Error fetching my stats' });
    }
};
