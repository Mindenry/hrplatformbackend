import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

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
    } catch (error) {
        res.status(500).json({ message: 'Error fetching payroll records', error });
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

        const netSalary = (baseSalary || 0) + (allowances || 0) + (bonus || 0) + (overtime || 0) - (deductions || 0);

        const record = await prisma.payrollRecord.create({
            data: {
                userId: Number(userId),
                period,
                baseSalary: Number(baseSalary),
                allowances: Number(allowances || 0),
                deductions: Number(deductions || 0),
                bonus: Number(bonus || 0),
                overtime: Number(overtime || 0),
                netSalary,
                status: status || 'Draft'
            }
        });

        res.status(201).json(record);
    } catch (error) {
        res.status(500).json({ message: 'Error creating payroll record', error });
    }
};

// Update a payroll record
export const updatePayrollRecord = async (req: AuthRequest, res: Response) => {
    try {
        const id = parseInt(req.params.id);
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
    } catch (error) {
        res.status(500).json({ message: 'Error updating payroll record', error });
    }
};

// Delete a payroll record
export const deletePayrollRecord = async (req: AuthRequest, res: Response) => {
    try {
        const id = parseInt(req.params.id);
        await prisma.payrollRecord.delete({ where: { id } });
        res.json({ message: 'Record deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting payroll record', error });
    }
};
