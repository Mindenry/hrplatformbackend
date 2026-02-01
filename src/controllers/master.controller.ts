import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

// ==================== DEPARTMENTS ====================
export const getDepartments = async (req: Request, res: Response) => {
    try {
        const data = await prisma.department.findMany({
            include: { 
                positions: true,
                manager: { select: { id: true, firstName: true, lastName: true, employeeId: true, profileImage: true } },
                _count: { select: { users: true } }
            }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createDepartment = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, managerId } = req.body;
        const data = await prisma.department.create({
            data: { name, nameTh, managerId: managerId ? Number(managerId) : null }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating department', error });
    }
};

export const updateDepartment = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, nameTh, managerId } = req.body;
        const data = await prisma.department.update({
            where: { id: Number(id) },
            data: { name, nameTh, managerId: managerId ? Number(managerId) : null }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating department', error });
    }
};

export const deleteDepartment = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.department.delete({ where: { id: Number(id) } });
        res.json({ message: 'Department deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting department', error });
    }
};

// ==================== POSITIONS ====================
export const getPositions = async (req: Request, res: Response) => {
    try {
        const data = await prisma.position.findMany({ include: { department: true } });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createPosition = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, departmentId, level } = req.body;
        const data = await prisma.position.create({
            data: { name, nameTh, departmentId: Number(departmentId), level: level || 1 }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating position', error });
    }
};

export const updatePosition = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, nameTh, departmentId, level } = req.body;
        const data = await prisma.position.update({
            where: { id: Number(id) },
            data: { name, nameTh, departmentId: departmentId ? Number(departmentId) : undefined, level }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating position', error });
    }
};

export const deletePosition = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.position.delete({ where: { id: Number(id) } });
        res.json({ message: 'Position deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting position', error });
    }
};

// ==================== NEWS ====================
export const getNews = async (req: Request, res: Response) => {
    try {
        const data = await prisma.news.findMany({ orderBy: { date: 'desc' } });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const updateNews = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { title, titleTh, content, type, pinned, image } = req.body;
        const data = await prisma.news.update({
            where: { id: Number(id) },
            data: { title, titleTh, content, type, pinned, image }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating news', error });
    }
};

export const deleteNews = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.news.delete({ where: { id: Number(id) } });
        res.json({ message: 'News deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting news', error });
    }
};

// ==================== LEAVE TYPES ====================
export const getLeaveTypes = async (req: Request, res: Response) => {
    try {
        const data = await prisma.leaveType.findMany();
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createLeaveType = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, quota, carryOver, paidLeave } = req.body;
        const data = await prisma.leaveType.create({
            data: { name, nameTh, quota: Number(quota), carryOver: carryOver || false, paidLeave: paidLeave !== false }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating leave type', error });
    }
};

export const updateLeaveType = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, nameTh, quota, carryOver, paidLeave } = req.body;
        const data = await prisma.leaveType.update({
            where: { id: Number(id) },
            data: { name, nameTh, quota: quota ? Number(quota) : undefined, carryOver, paidLeave }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating leave type', error });
    }
};

export const deleteLeaveType = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.leaveType.delete({ where: { id: Number(id) } });
        res.json({ message: 'Leave type deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting leave type', error });
    }
};

// ==================== PAYROLL RECORDS ====================
export const getPayrollRecords = async (req: Request, res: Response) => {
    try {
        const data = await prisma.payrollRecord.findMany({
            include: { user: { select: { firstName: true, lastName: true, employeeId: true } } },
            orderBy: { period: 'desc' }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createPayrollRecord = async (req: AuthRequest, res: Response) => {
    try {
        const { userId, period, baseSalary, allowances, deductions, overtime, bonus, netSalary, status } = req.body;
        const data = await prisma.payrollRecord.create({
            data: {
                userId: Number(userId),
                period,
                baseSalary: Number(baseSalary),
                allowances: Number(allowances) || 0,
                deductions: Number(deductions) || 0,
                overtime: Number(overtime) || 0,
                bonus: Number(bonus) || 0,
                netSalary: Number(netSalary),
                status: status || 'Draft'
            }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating payroll record', error });
    }
};

export const updatePayrollRecord = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { baseSalary, allowances, deductions, overtime, bonus, netSalary, status, paidAt } = req.body;
        const data = await prisma.payrollRecord.update({
            where: { id: Number(id) },
            data: {
                baseSalary: baseSalary ? Number(baseSalary) : undefined,
                allowances: allowances !== undefined ? Number(allowances) : undefined,
                deductions: deductions !== undefined ? Number(deductions) : undefined,
                overtime: overtime !== undefined ? Number(overtime) : undefined,
                bonus: bonus !== undefined ? Number(bonus) : undefined,
                netSalary: netSalary ? Number(netSalary) : undefined,
                status,
                paidAt: paidAt ? new Date(paidAt) : undefined
            }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating payroll record', error });
    }
};

// ==================== PROBATIONS ====================
export const getProbations = async (req: Request, res: Response) => {
    try {
        const data = await prisma.probation.findMany({
            include: { user: true }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createProbation = async (req: AuthRequest, res: Response) => {
    try {
        const { userId, startDate, endDate, status } = req.body;
        const data = await prisma.probation.create({
            data: {
                userId: Number(userId),
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                status: status || 'In Progress'
            }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating probation', error });
    }
};

export const updateProbation = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { startDate, endDate, evaluationDate, status, score, notes } = req.body;
        const data = await prisma.probation.update({
            where: { id: Number(id) },
            data: {
                startDate: startDate ? new Date(startDate) : undefined,
                endDate: endDate ? new Date(endDate) : undefined,
                evaluationDate: evaluationDate ? new Date(evaluationDate) : undefined,
                status,
                score: score ? Number(score) : undefined,
                notes
            }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating probation', error });
    }
};

export const deleteProbation = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.probation.delete({ where: { id: Number(id) } });
        res.json({ message: 'Probation deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting probation', error });
    }
};

// ==================== RESIGNATIONS ====================
export const getResignations = async (req: Request, res: Response) => {
    try {
        const data = await prisma.resignation.findMany({
            include: { user: true }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createResignation = async (req: AuthRequest, res: Response) => {
    try {
        const { userId, lastWorkingDay, reason, status } = req.body;
        const data = await prisma.resignation.create({
            data: {
                userId: Number(userId),
                lastWorkingDay: new Date(lastWorkingDay),
                reason,
                status: status || 'Pending'
            }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating resignation', error });
    }
};

export const updateResignation = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { lastWorkingDay, reason, status } = req.body;
        const data = await prisma.resignation.update({
            where: { id: Number(id) },
            data: {
                lastWorkingDay: lastWorkingDay ? new Date(lastWorkingDay) : undefined,
                reason,
                status
            }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating resignation', error });
    }
};

export const deleteResignation = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.resignation.delete({ where: { id: Number(id) } });
        res.json({ message: 'Resignation deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting resignation', error });
    }
};

// ==================== SHIFTS ====================
export const getShifts = async (req: Request, res: Response) => {
    try {
        const data = await prisma.shift.findMany({ include: { timeGroups: true } });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createShift = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, startTime, endTime, breakStart, breakEnd, workDays, isDefault } = req.body;
        const data = await prisma.shift.create({
            data: {
                name,
                nameTh,
                startTime,
                endTime,
                breakStart,
                breakEnd,
                workDays: Array.isArray(workDays) ? workDays.map((d: any) => Number(d)) : [],
                isDefault: isDefault || false
            }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating shift', error });
    }
};

export const updateShift = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, nameTh, startTime, endTime, breakStart, breakEnd, workDays, isDefault } = req.body;
        const data = await prisma.shift.update({
            where: { id: Number(id) },
            data: {
                name,
                nameTh,
                startTime,
                endTime,
                breakStart,
                breakEnd,
                workDays: workDays ? workDays.map((d: any) => Number(d)) : undefined,
                isDefault
            }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating shift', error });
    }
};

export const deleteShift = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.shift.delete({ where: { id: Number(id) } });
        res.json({ message: 'Shift deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting shift', error });
    }
};

// ==================== TIME GROUPS ====================
export const getTimeGroups = async (req: Request, res: Response) => {
    try {
        const data = await prisma.timeGroup.findMany({
            include: { shift: true, users: { select: { id: true, firstName: true, lastName: true } } }
        });
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
    }
};

export const createTimeGroup = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, description, shiftId, userIds } = req.body;
        const data = await prisma.timeGroup.create({
            data: {
                name,
                nameTh,
                description,
                shiftId: Number(shiftId),
                users: userIds ? { connect: userIds.map((id: number) => ({ id: Number(id) })) } : undefined
            }
        });
        res.status(201).json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error creating time group', error });
    }
};

export const updateTimeGroup = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { name, nameTh, description, shiftId, userIds } = req.body;
        
        const updateData: any = { name, nameTh, description };
        if (shiftId) updateData.shiftId = Number(shiftId);
        
        const data = await prisma.timeGroup.update({
            where: { id: Number(id) },
            data: updateData
        });

        // Update users if provided
        if (userIds) {
            await prisma.timeGroup.update({
                where: { id: Number(id) },
                data: {
                    users: {
                        set: userIds.map((uid: number) => ({ id: Number(uid) }))
                    }
                }
            });
        }

        res.json(data);
    } catch (error) {
        res.status(500).json({ message: 'Error updating time group', error });
    }
};

export const deleteTimeGroup = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.timeGroup.delete({ where: { id: Number(id) } });
        res.json({ message: 'Time group deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting time group', error });
    }
};
