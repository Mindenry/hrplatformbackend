import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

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
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const createDepartment = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, managerId } = req.body;
        const data = await prisma.department.create({
            data: { name, nameTh, managerId: managerId ? Number(managerId) : null }
        });
        res.status(201).json(data);
    } catch (error: any) {
        logger.error('Create department error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating department',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateDepartment = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const { name, nameTh, managerId } = req.body;
        const data = await prisma.department.update({
            where: { id: Number(id) },
            data: { name, nameTh, managerId: managerId ? Number(managerId) : null }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update department error:', {
            error: error.message,
            stack: error.stack,
            departmentId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating department',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteDepartment = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.department.delete({ where: { id: Number(id) } });
        res.json({ message: 'Department deleted' });
    } catch (error: any) {
        logger.error('Delete department error:', {
            error: error.message,
            stack: error.stack,
            departmentId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting department',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== POSITIONS ====================
export const getPositions = async (req: Request, res: Response) => {
    try {
        const data = await prisma.position.findMany({ include: { department: true } });
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const createPosition = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, departmentId, level } = req.body;
        const data = await prisma.position.create({
            data: { name, nameTh, departmentId: Number(departmentId), level: level || 1 }
        });
        res.status(201).json(data);
    } catch (error: any) {
        logger.error('Create position error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating position',
            code: 'SERVER_ERROR'
        });
    }
};

export const updatePosition = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const { name, nameTh, departmentId, level } = req.body;
        const data = await prisma.position.update({
            where: { id: Number(id) },
            data: { name, nameTh, departmentId: departmentId ? Number(departmentId) : undefined, level }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update position error:', {
            error: error.message,
            stack: error.stack,
            positionId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating position',
            code: 'SERVER_ERROR'
        });
    }
};

export const deletePosition = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.position.delete({ where: { id: Number(id) } });
        res.json({ message: 'Position deleted' });
    } catch (error: any) {
        logger.error('Delete position error:', {
            error: error.message,
            stack: error.stack,
            positionId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting position',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== NEWS ====================
export const getNews = async (req: Request, res: Response) => {
    try {
        const data = await prisma.news.findMany({ orderBy: { date: 'desc' } });
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateNews = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const { title, titleTh, content, type, pinned, image } = req.body;
        const data = await prisma.news.update({
            where: { id: Number(id) },
            data: { title, titleTh, content, type, pinned, image }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update news error:', {
            error: error.message,
            stack: error.stack,
            newsId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating news',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteNews = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.news.delete({ where: { id: Number(id) } });
        res.json({ message: 'News deleted' });
    } catch (error: any) {
        logger.error('Delete news error:', {
            error: error.message,
            stack: error.stack,
            newsId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting news',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== LEAVE TYPES ====================
export const getLeaveTypes = async (req: Request, res: Response) => {
    try {
        const data = await prisma.leaveType.findMany();
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const createLeaveType = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, quota, carryOver, paidLeave } = req.body;
        const data = await prisma.leaveType.create({
            data: { name, nameTh, quota: Number(quota), carryOver: carryOver || false, paidLeave: paidLeave !== false }
        });
        res.status(201).json(data);
    } catch (error: any) {
        logger.error('Create leave type error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating leave type',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateLeaveType = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const { name, nameTh, quota, carryOver, paidLeave } = req.body;
        const data = await prisma.leaveType.update({
            where: { id: Number(id) },
            data: { name, nameTh, quota: quota ? Number(quota) : undefined, carryOver, paidLeave }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update leave type error:', {
            error: error.message,
            stack: error.stack,
            leaveTypeId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating leave type',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteLeaveType = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.leaveType.delete({ where: { id: Number(id) } });
        res.json({ message: 'Leave type deleted' });
    } catch (error: any) {
        logger.error('Delete leave type error:', {
            error: error.message,
            stack: error.stack,
            leaveTypeId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting leave type',
            code: 'SERVER_ERROR'
        });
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
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const createPayrollRecord = async (req: AuthRequest, res: Response) => {
    try {
        const { userId, period, baseSalary, allowances, deductions, overtime, bonus, status } = req.body;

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

        // Calculate netSalary
        const finalAllowances = Number(allowances) || 0;
        const finalDeductions = Number(deductions) || 0;
        const finalOvertime = Number(overtime) || 0;
        const finalBonus = Number(bonus) || 0;
        const calculatedNetSalary = finalBaseSalary + finalAllowances + finalBonus + finalOvertime - finalDeductions;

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

        let data;

        if (existingRecord) {
            // Update existing record - preserve manually edited values if provided, otherwise use calculated
            // For baseSalary: if not provided, get from User table (not from existing record) to ensure latest value
            const updateBaseSalary = baseSalary !== undefined && baseSalary !== null
                ? Number(baseSalary)
                : (user.baseSalary || 0);
            const updateAllowances = allowances !== undefined ? Number(allowances) : existingRecord.allowances;
            const updateDeductions = deductions !== undefined ? Number(deductions) : existingRecord.deductions;
            const updateOvertime = overtime !== undefined ? Number(overtime) : existingRecord.overtime;
            const updateBonus = bonus !== undefined ? Number(bonus) : existingRecord.bonus;
            const updateNetSalary = updateBaseSalary + updateAllowances + updateBonus + updateOvertime - updateDeductions;

            data = await prisma.payrollRecord.update({
                where: { id: existingRecord.id },
                data: {
                    baseSalary: updateBaseSalary,
                    allowances: updateAllowances,
                    deductions: updateDeductions,
                    overtime: updateOvertime,
                    bonus: updateBonus,
                    netSalary: updateNetSalary,
                    status: status || existingRecord.status
                }
            });
        } else {
            // Create new record (legacy manual entry — ปกติใช้ POST /api/payroll/generate)
            const periodMatch = /^(\d{4})-(\d{1,2})$/.exec(String(period || ''));
            data = await prisma.payrollRecord.create({
                data: {
                    userId: Number(userId),
                    period,
                    month: periodMatch ? Number(periodMatch[2]) : new Date().getMonth() + 1,
                    year: periodMatch ? Number(periodMatch[1]) : new Date().getFullYear(),
                    baseSalary: finalBaseSalary,
                    allowances: finalAllowances,
                    deductions: finalDeductions,
                    overtime: finalOvertime,
                    bonus: finalBonus,
                    netSalary: calculatedNetSalary,
                    status: status || 'DRAFT'
                }
            });
        }

        res.status(201).json(data);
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

export const updatePayrollRecord = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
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

// ==================== PROBATIONS ====================
export const getProbations = async (req: Request, res: Response) => {
    try {
        const data = await prisma.probation.findMany({
            include: { user: true }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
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
    } catch (error: any) {
        logger.error('Create probation error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating probation',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateProbation = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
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
    } catch (error: any) {
        logger.error('Update probation error:', {
            error: error.message,
            stack: error.stack,
            probationId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating probation',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteProbation = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.probation.delete({ where: { id: Number(id) } });
        res.json({ message: 'Probation deleted' });
    } catch (error: any) {
        logger.error('Delete probation error:', {
            error: error.message,
            stack: error.stack,
            probationId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting probation',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== RESIGNATIONS ====================
export const getResignations = async (req: Request, res: Response) => {
    try {
        const data = await prisma.resignation.findMany({
            include: { user: true }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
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
    } catch (error: any) {
        logger.error('Create resignation error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating resignation',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateResignation = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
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
    } catch (error: any) {
        logger.error('Update resignation error:', {
            error: error.message,
            stack: error.stack,
            resignationId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating resignation',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteResignation = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.resignation.delete({ where: { id: Number(id) } });
        res.json({ message: 'Resignation deleted' });
    } catch (error: any) {
        logger.error('Delete resignation error:', {
            error: error.message,
            stack: error.stack,
            resignationId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting resignation',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== SHIFTS ====================
export const getShifts = async (req: Request, res: Response) => {
    try {
        const data = await prisma.shift.findMany();
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const createShift = async (req: AuthRequest, res: Response) => {
    try {
        const { name, startTime, endTime } = req.body;

        if (!name || !startTime || !endTime) {
            return res.status(400).json({
                message: 'name, startTime and endTime are required',
                code: 'VALIDATION_ERROR'
            });
        }

        const data = await prisma.shift.create({
            data: {
                name: String(name).trim(),
                startTime: String(startTime),
                endTime: String(endTime)
            }
        });
        res.status(201).json(data);
    } catch (error: any) {
        logger.error('Create shift error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating shift',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateShift = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const { name, nameTh, startTime, endTime, breakStart, breakEnd, workDays, isDefault } = req.body;
        const data = await prisma.shift.update({
            where: { id: Number(id) },
            data: {
                name,
                startTime,
                endTime
            }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update shift error:', {
            error: error.message,
            stack: error.stack,
            shiftId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating shift',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteShift = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.shift.delete({ where: { id: Number(id) } });
        res.json({ message: 'Shift deleted' });
    } catch (error: any) {
        logger.error('Delete shift error:', {
            error: error.message,
            stack: error.stack,
            shiftId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting shift',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== TIME GROUPS ====================
export const getTimeGroups = async (req: Request, res: Response) => {
    try {
        const data = await prisma.timeGroup.findMany({
            include: { shift: true },
            orderBy: { id: 'asc' },
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Get time groups error:', { error: error.message });
        res.status(500).json({ message: 'Error fetching time groups', code: 'SERVER_ERROR' });
    }
};

export const createTimeGroup = async (req: AuthRequest, res: Response) => {
    try {
        const { name, nameTh, description, shiftId } = req.body;

        if (!name) {
            return res.status(400).json({ message: 'name is required', code: 'VALIDATION_ERROR' });
        }

        const data = await prisma.timeGroup.create({
            data: {
                name: String(name).trim(),
                nameTh: nameTh ? String(nameTh) : undefined,
                description: description ? String(description) : undefined,
                shiftId: shiftId ? Number(shiftId) : undefined,
            },
        });
        res.status(201).json(data);
    } catch (error: any) {
        logger.error('Create time group error:', { error: error.message });
        res.status(500).json({ message: 'Error creating time group', code: 'SERVER_ERROR' });
    }
};

export const updateTimeGroup = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid time group id', code: 'VALIDATION_ERROR' });
    }

    try {
        const data: Record<string, unknown> = {};
        if (req.body.name !== undefined) data.name = String(req.body.name);
        if (req.body.nameTh !== undefined) data.nameTh = req.body.nameTh ? String(req.body.nameTh) : null;
        if (req.body.description !== undefined) data.description = req.body.description ? String(req.body.description) : null;
        if (req.body.shiftId !== undefined) data.shiftId = req.body.shiftId ? Number(req.body.shiftId) : null;

        const updated = await prisma.timeGroup.update({ where: { id }, data });
        res.json(updated);
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Time group not found', code: 'NOT_FOUND' });
        }
        logger.error('Update time group error:', { error: error.message, id });
        res.status(500).json({ message: 'Error updating time group', code: 'SERVER_ERROR' });
    }
};




export const deleteTimeGroup = async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        return res.status(400).json({ message: 'Invalid time group id', code: 'VALIDATION_ERROR' });
    }

    try {
        await prisma.timeGroup.delete({ where: { id } });
        res.json({ success: true });
    } catch (error: any) {
        if (error.code === 'P2025') {
            return res.status(404).json({ message: 'Time group not found', code: 'NOT_FOUND' });
        }
        if (error.code === 'P2003') {
            return res.status(409).json({ message: 'Time group is in use', code: 'IN_USE' });
        }
        logger.error('Delete time group error:', { error: error.message, id });
        res.status(500).json({ message: 'Error deleting time group', code: 'SERVER_ERROR' });
    }
};


// ==================== OVERTIME RULES ====================
export const getOvertimeRules = async (req: Request, res: Response) => {
    try {
        const data = await prisma.overtimeRule.findMany({ orderBy: { id: 'asc' } });
        res.json(data);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const createOvertimeRule = async (req: AuthRequest, res: Response) => {
    try {
        const { title, description, type } = req.body;
        const data = await prisma.overtimeRule.create({
            data: { title, description, type }
        });
        res.status(201).json(data);
    } catch (error: any) {
        logger.error('Create OT rule error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating OT rule',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateOvertimeRule = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        const { title, description, type } = req.body;
        const data = await prisma.overtimeRule.update({
            where: { id: Number(id) },
            data: { title, description, type }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update OT rule error:', {
            error: error.message,
            stack: error.stack,
            otRuleId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating OT rule',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteOvertimeRule = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    try {
        await prisma.overtimeRule.delete({ where: { id: Number(id) } });
        res.json({ message: 'OT rule deleted' });
    } catch (error: any) {
        logger.error('Delete OT rule error:', {
            error: error.message,
            stack: error.stack,
            otRuleId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting OT rule',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== RETROACTIVE POLICY ====================
export const getRetroactivePolicy = async (req: Request, res: Response) => {
    try {
        // Singleton pattern: get the first one or create default
        let policy = await prisma.retroactivePolicy.findFirst();
        if (!policy) {
            policy = await prisma.retroactivePolicy.create({
                data: {
                    isFrequencyLimitEnabled: true,
                    frequencyLimit: 3,
                    isDaysLimitEnabled: true,
                    daysLimit: 3
                }
            });
        }
        res.json(policy);
    } catch (error: any) {
        logger.error('Get departments error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching departments',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateRetroactivePolicy = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params; // Expect ID 1 usuallly
        const { isFrequencyLimitEnabled, frequencyLimit, isDaysLimitEnabled, daysLimit } = req.body;

        let policyId = Number(id);
        if (!policyId) {
            const existing = await prisma.retroactivePolicy.findFirst();
            if (existing) policyId = existing.id;
        }

        const data = await prisma.retroactivePolicy.update({
            where: { id: policyId },
            data: {
                isFrequencyLimitEnabled,
                frequencyLimit: Number(frequencyLimit),
                isDaysLimitEnabled,
                daysLimit: Number(daysLimit)
            }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Update Retroactive Policy error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating Retroactive Policy',
            code: 'SERVER_ERROR'
        });
    }
};

// ==================== LEAVE QUOTAS ====================
export const getLeaveQuotas = async (req: AuthRequest, res: Response) => {
    try {
        const { year } = req.query;
        const currentYear = year ? Number(year) : new Date().getFullYear();

        const data = await prisma.leaveQuota.findMany({
            where: { year: currentYear },
            include: {
                user: { select: { id: true, employeeId: true, firstName: true, lastName: true, startDate: true } },
                leaveType: true
            }
        });
        res.json(data);
    } catch (error: any) {
        logger.error('Get leave quotas error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching leave quotas',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateLeaveQuota = async (req: AuthRequest, res: Response) => {
    try {
        const { userId, leaveTypeId, year, quota, used, remaining } = req.body;

        // Check if exists
        const existing = await prisma.leaveQuota.findFirst({
            where: {
                userId: Number(userId),
                leaveTypeId: Number(leaveTypeId),
                year: Number(year)
            }
        });

        let data;
        if (existing) {
            data = await prisma.leaveQuota.update({
                where: { id: existing.id },
                data: {
                    quota: quota !== undefined ? Number(quota) : undefined,
                    used: used !== undefined ? Number(used) : undefined,
                    remaining: remaining !== undefined ? Number(remaining) : undefined
                }
            });
        } else {
            data = await prisma.leaveQuota.create({
                data: {
                    userId: Number(userId),
                    leaveTypeId: Number(leaveTypeId),
                    year: Number(year),
                    quota: Number(quota || 0),
                    used: Number(used || 0),
                    remaining: Number(remaining || 0)
                }
            });
        }
        res.json(data);
    } catch (error: any) {
        logger.error('Update leave quota error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating leave quota',
            code: 'SERVER_ERROR'
        });
    }
};
