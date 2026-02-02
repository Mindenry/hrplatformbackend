import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

// Get all payroll records
export const getAllPayrollRecords = async (req: AuthRequest, res: Response) => {
    try {
        const records = await prisma.payrollRecord.findMany({
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        department: true,
                        position: true
                    }
                }
            },
            orderBy: { period: 'desc' }
        });
        res.json(records);
    } catch (error: any) {
        logger.error('Get all payroll records error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching payroll records',
            code: 'SERVER_ERROR'
        });
    }
};

// Create a payroll record
export const createPayrollRecord = async (req: AuthRequest, res: Response) => {
    try {
        const {
            userId,
            period,
            baseSalary,
            allowances,
            deductions,
            bonus,
            overtime,
            status
        } = req.body;

        // Get user to fetch baseSalary if not provided
        const user = await prisma.user.findUnique({
            where: { id: Number(userId) },
            select: { baseSalary: true }
        });

        if (!user) {
            return res.status(404).json({
                message: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        }

        // Use provided baseSalary or get from user's baseSalary
        const finalBaseSalary = baseSalary !== undefined && baseSalary !== null 
            ? Number(baseSalary) 
            : (user.baseSalary || 0);

        const finalAllowances = Number(allowances || 0);
        const finalDeductions = Number(deductions || 0);
        const finalBonus = Number(bonus || 0);
        const finalOvertime = Number(overtime || 0);
        const netSalary = finalBaseSalary + finalAllowances + finalBonus + finalOvertime - finalDeductions;

        // Check if record exists - find the latest one if multiple exist
        const existingRecords = await prisma.payrollRecord.findMany({
            where: {
                userId: Number(userId),
                period: period
            },
            orderBy: {
                id: 'desc' // Get the latest one
            }
        });

        const existingRecord = existingRecords.length > 0 ? existingRecords[0] : null;

        // If there are multiple records, delete the old ones and keep only the latest
        if (existingRecords.length > 1) {
            const idsToDelete = existingRecords.slice(1).map((r: any) => r.id);
            await prisma.payrollRecord.deleteMany({
                where: {
                    id: { in: idsToDelete }
                }
            });
        }

        let record;

        if (existingRecord) {
            // Update existing - if baseSalary not provided, get from User table (not from existing record)
            const updateBaseSalary = baseSalary !== undefined && baseSalary !== null 
                ? Number(baseSalary) 
                : (user.baseSalary || 0);
            const updateAllowances = allowances !== undefined ? Number(allowances) : existingRecord.allowances;
            const updateDeductions = deductions !== undefined ? Number(deductions) : existingRecord.deductions;
            const updateBonus = bonus !== undefined ? Number(bonus) : existingRecord.bonus;
            const updateOvertime = overtime !== undefined ? Number(overtime) : existingRecord.overtime;
            const updateNetSalary = updateBaseSalary + updateAllowances + updateBonus + updateOvertime - updateDeductions;

            record = await prisma.payrollRecord.update({
                where: { id: existingRecord.id },
                data: {
                    baseSalary: updateBaseSalary,
                    allowances: updateAllowances,
                    deductions: updateDeductions,
                    bonus: updateBonus,
                    overtime: updateOvertime,
                    netSalary: updateNetSalary,
                    status: status || existingRecord.status
                }
            });
        } else {
            // Create new
            record = await prisma.payrollRecord.create({
                data: {
                    userId: Number(userId),
                    period,
                    baseSalary: finalBaseSalary,
                    allowances: finalAllowances,
                    deductions: finalDeductions,
                    bonus: finalBonus,
                    overtime: finalOvertime,
                    netSalary,
                    status: status || 'Draft'
                }
            });
        }

        res.status(201).json(record);
    } catch (error: any) {
        logger.error('Create payroll record error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating payroll record',
            code: 'SERVER_ERROR'
        });
    }
};

// Update a payroll record
export const updatePayrollRecord = async (req: AuthRequest, res: Response) => {
    const id = parseInt(req.params.id);
    try {
        const {
            baseSalary,
            allowances,
            deductions,
            bonus,
            overtime,
            status
        } = req.body;

        const existing = await prisma.payrollRecord.findUnique({ where: { id } });
        if (!existing) {
            return res.status(404).json({ message: 'Record not found' });
        }

        // Recalculate net salary if any component changes
        const newBase = baseSalary !== undefined ? Number(baseSalary) : existing.baseSalary;
        const newAllow = allowances !== undefined ? Number(allowances) : existing.allowances;
        const newDeduct = deductions !== undefined ? Number(deductions) : existing.deductions;
        const newBonus = bonus !== undefined ? Number(bonus) : existing.bonus;
        const newOvertime = overtime !== undefined ? Number(overtime) : existing.overtime;

        const netSalary = newBase + newAllow + newBonus + newOvertime - newDeduct;

        const updated = await prisma.payrollRecord.update({
            where: { id },
            data: {
                baseSalary: newBase,
                allowances: newAllow,
                deductions: newDeduct,
                bonus: newBonus,
                overtime: newOvertime,
                netSalary,
                status: status || existing.status
            }
        });

        res.json(updated);
    } catch (error: any) {
        logger.error('Update payroll record error:', {
            error: error.message,
            stack: error.stack,
            recordId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating payroll record',
            code: 'SERVER_ERROR'
        });
    }
};

// Delete a payroll record
export const deletePayrollRecord = async (req: AuthRequest, res: Response) => {
    const id = parseInt(req.params.id);
    try {
        await prisma.payrollRecord.delete({ where: { id } });
        res.json({ message: 'Record deleted' });
    } catch (error: any) {
        logger.error('Delete payroll record error:', {
            error: error.message,
            stack: error.stack,
            recordId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting payroll record',
            code: 'SERVER_ERROR'
        });
    }
};
