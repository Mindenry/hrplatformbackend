import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import fs from 'fs';
import path from 'path';

export const getUsers = async (req: AuthRequest, res: Response) => {
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                employeeId: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                firstNameTh: true,
                lastNameTh: true,
                department: true,
                departmentId: true,
                position: true,
                positionId: true,
                role: true,
                startDate: true,
                profileImage: true,
                baseSalary: true,
                createdAt: true,
            }
        });
        res.json(users);
    } catch (error: any) {
        logger.error('Get users error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching users',
            code: 'SERVER_ERROR'
        });
    }
};

export const createUser = async (req: AuthRequest, res: Response) => {
    try {
        const {
            employeeId,
            email,
            password,
            firstName,
            lastName,
            firstNameTh,
            lastNameTh,
            role,
            departmentId,
            positionId,
            department,
            position,
            startDate,
            phone
        } = req.body;

        // Check if email or employeeId already exists
        const existing = await prisma.user.findFirst({
            where: {
                OR: [
                    { email },
                    { employeeId }
                ]
            }
        });

        if (existing) {
            return res.status(400).json({ message: 'Email or Employee ID already exists' });
        }

        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash(password || 'password123', 10);

        const user = await prisma.user.create({
            data: {
                employeeId,
                email,
                password: hashedPassword,
                firstName,
                lastName,
                firstNameTh,
                lastNameTh,
                role: role || 'EMPLOYEE',
                departmentId: departmentId ? Number(departmentId) : null,
                positionId: positionId ? Number(positionId) : null,
                department,
                position,
                startDate: startDate ? new Date(startDate) : new Date(),
                phone,
                baseSalary: 0
            },
            select: {
                id: true,
                employeeId: true,
                email: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                role: true,
                department: true,
                departmentId: true,
                position: true,
                positionId: true,
                startDate: true,
                phone: true,
                profileImage: true,
                baseSalary: true,
                createdAt: true
            }
        });

        logger.info('User created successfully', { userId: user.id, email: user.email });

        res.status(201).json(user);
    } catch (error: any) {
        logger.error('Create user error:', {
            error: error.message,
            stack: error.stack,
            email: req.body.email
        });
        res.status(500).json({
            message: 'Error creating user',
            code: 'SERVER_ERROR'
        });
    }
};

export const updateUser = async (req: AuthRequest, res: Response) => {
    const userId = parseInt(req.params.id);
    try {
        const {
            phone,
            firstName,
            lastName,
            firstNameTh,
            lastNameTh,
            departmentId,
            positionId,
            department,
            position,
            role,
            startDate,
            profileImage,
            baseSalary
        } = req.body;

        // Check if user is updating themselves or is HR_ADMIN, CEO or MANAGER
        if (req.user.id !== userId && req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO' && req.user.role !== 'MANAGER') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Only HR_ADMIN can change role
        const updateData: any = {};

        // Only include fields that are actually provided
        if (phone !== undefined) updateData.phone = phone;
        if (firstName !== undefined) updateData.firstName = firstName;
        if (lastName !== undefined) updateData.lastName = lastName;
        if (firstNameTh !== undefined) updateData.firstNameTh = firstNameTh;
        if (lastNameTh !== undefined) updateData.lastNameTh = lastNameTh;
        if (departmentId !== undefined) updateData.departmentId = Number(departmentId);
        if (positionId !== undefined) updateData.positionId = Number(positionId);
        if (department !== undefined) updateData.department = department;
        if (position !== undefined) updateData.position = position;
        if (profileImage !== undefined) updateData.profileImage = profileImage;

        if (req.user.role === 'HR_ADMIN' || req.user.role === 'CEO' || req.user.role === 'MANAGER') {
            if (role !== undefined) updateData.role = role;
            if (startDate !== undefined) updateData.startDate = new Date(startDate);
            if (baseSalary !== undefined) updateData.baseSalary = Number(baseSalary);
        }

        const user = await prisma.user.update({
            where: { id: userId },
            data: updateData,
            select: {
                id: true,
                employeeId: true,
                email: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                role: true,
                department: true,
                departmentId: true,
                position: true,
                positionId: true,
                startDate: true,
                phone: true,
                profileImage: true,
                baseSalary: true,
                createdAt: true
            }
        });

        logger.info('User updated successfully', { userId });
        res.json(user);
    } catch (error: any) {
        logger.error('Update user error:', {
            error: error.message,
            stack: error.stack,
            userId
        });
        res.status(500).json({
            message: 'Error updating user',
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
    const userId = parseInt(req.params.id);
    try {

        // Only HR_ADMIN or CEO can delete users
        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Get user info before deletion for logging
        const deletedUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { email: true, firstName: true, lastName: true, employeeId: true }
        });

        // Transactional delete to clean up all related data
        await prisma.$transaction([
            prisma.attendance.deleteMany({ where: { userId } }),
            prisma.leaveRequest.deleteMany({ where: { userId } }),
            prisma.oTRequest.deleteMany({ where: { userId } }),
            prisma.payrollRecord.deleteMany({ where: { userId } }),
            prisma.probation.deleteMany({ where: { userId } }),
            prisma.resignation.deleteMany({ where: { userId } }),
            prisma.notification.deleteMany({ where: { userId } }),
            prisma.leaveQuota.deleteMany({ where: { userId } }), // Also delete leave quotas
            // Remove from TimeGroups (handle many-to-many implicit or explicit)
            // If explicit model: prisma.timeGroupMember.deleteMany...
            // If implicit: Prisma handles updating the join table automatically on user delete usually? 
            // Wait, implicit many-to-many might need explicit disconnect if we want to be safe, but usually delete handles it.
            // However, issues arise with foreign keys to other tables.

            // Finally delete the user
            prisma.user.delete({ where: { id: userId } })
        ]);

        res.json({ message: 'User deleted successfully' });
    } catch (error: any) {
        logger.error('Error deleting user:', {
            error: error.message,
            stack: error.stack,
            userId,
            deletedBy: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting user',
            code: 'SERVER_ERROR'
        });
    }
};

export const importUsersFromCsv = async (req: AuthRequest, res: Response) => {
    const file = (req as any).file as Express.Multer.File | undefined;

    if (!file) {
        return res.status(400).json({
            message: 'No file uploaded',
            code: 'FILE_REQUIRED'
        });
    }

    try {
        const filePath = file.path;

        if (!fs.existsSync(filePath)) {
            return res.status(400).json({
                message: 'Uploaded file not found',
                code: 'FILE_NOT_FOUND'
            });
        }

        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content
            .split(/\r?\n/)
            .map(l => l.trim())
            .filter(l => l.length > 0);

        if (lines.length <= 1) {
            return res.status(400).json({
                message: 'CSV file is empty',
                code: 'EMPTY_FILE'
            });
        }

        const header = lines[0].split(',').map(h => h.trim().toLowerCase());

        const getIndex = (key: string) => header.indexOf(key.toLowerCase());

        const idxEmployeeId = getIndex('employeeid');
        const idxEmail = getIndex('email');
        const idxFirstName = getIndex('firstname');
        const idxLastName = getIndex('lastname');
        const idxFirstNameTh = getIndex('firstnameth');
        const idxLastNameTh = getIndex('lastnameth');
        const idxPhone = getIndex('phone');
        const idxDepartment = getIndex('department');
        const idxPosition = getIndex('position');
        const idxStartDate = getIndex('startdate');
        const idxBaseSalary = getIndex('basesalary');

        if (idxEmployeeId === -1 || idxEmail === -1 || idxFirstName === -1 || idxLastName === -1) {
            return res.status(400).json({
                message: 'CSV must contain at least employeeId, email, firstName, lastName columns',
                code: 'INVALID_HEADER'
            });
        }

        const bcrypt = require('bcryptjs');

        const created: any[] = [];
        const skipped: any[] = [];
        const errors: any[] = [];

        // Start a transaction to ensure consistency
        await prisma.$transaction(async (tx) => {
            for (let i = 1; i < lines.length; i++) {
                const rawLine = lines[i];
                if (!rawLine) continue;

                try {
                    const cols = rawLine.split(',').map(c => c.trim());

                    const employeeId = cols[idxEmployeeId];
                    const email = cols[idxEmail];
                    const firstName = cols[idxFirstName];
                    const lastName = cols[idxLastName];
                    const firstNameTh = idxFirstNameTh !== -1 ? cols[idxFirstNameTh] || null : null;
                    const lastNameTh = idxLastNameTh !== -1 ? cols[idxLastNameTh] || null : null;
                    const phone = idxPhone !== -1 ? cols[idxPhone] || null : null;
                    const department = idxDepartment !== -1 ? cols[idxDepartment] || null : null;
                    const position = idxPosition !== -1 ? cols[idxPosition] || null : null;
                    const startDateRaw = idxStartDate !== -1 ? cols[idxStartDate] || null : null;
                    const baseSalaryRaw = idxBaseSalary !== -1 ? cols[idxBaseSalary] || null : null;

                    if (!employeeId || !email || !firstName) {
                        skipped.push({
                            line: i + 1,
                            reason: 'Missing required fields'
                        });
                        continue;
                    }

                    const existing = await tx.user.findFirst({
                        where: {
                            OR: [
                                { email },
                                { employeeId }
                            ]
                        },
                        select: { id: true }
                    });

                    if (existing) {
                        skipped.push({
                            line: i + 1,
                            reason: 'Email or employeeId already exists',
                            email,
                            employeeId
                        });
                        continue;
                    }

                    const hashedPassword = await bcrypt.hash('password123', 10);

                    let startDate: Date | undefined = undefined;
                    if (startDateRaw) {
                        const parsed = new Date(startDateRaw);
                        if (!isNaN(parsed.getTime())) {
                            startDate = parsed;
                        }
                    }

                    const baseSalary = baseSalaryRaw ? Number(baseSalaryRaw) : 0;

                    const user = await tx.user.create({
                        data: {
                            employeeId,
                            email,
                            password: hashedPassword,
                            firstName,
                            lastName,
                            firstNameTh: firstNameTh || undefined,
                            lastNameTh: lastNameTh || undefined,
                            phone: phone || undefined,
                            department: department || undefined,
                            position: position || undefined,
                            startDate: startDate || new Date(),
                            baseSalary: isNaN(baseSalary) ? 0 : baseSalary,
                            role: 'EMPLOYEE'
                        },
                        select: {
                            id: true,
                            employeeId: true,
                            email: true,
                            firstName: true,
                            lastName: true,
                            firstNameTh: true,
                            lastNameTh: true,
                            department: true,
                            position: true,
                            startDate: true,
                            phone: true,
                            baseSalary: true
                        }
                    });

                    created.push(user);
                } catch (err: any) {
                    logger.error('Error importing user from CSV line', {
                        error: err.message,
                        stack: err.stack,
                        line: i + 1
                    });
                    errors.push({
                        line: i + 1,
                        message: err.message || 'Unknown error'
                    });
                }
            }
        });

        // Best effort: clean up temp file
        try {
            fs.unlinkSync(filePath);
        } catch {
            // ignore
        }

        logger.info('Users imported from CSV', {
            createdCount: created.length,
            skippedCount: skipped.length,
            errorCount: errors.length,
            uploadedBy: req.user?.id
        });

        return res.json({
            message: 'Import completed',
            createdCount: created.length,
            skippedCount: skipped.length,
            errorCount: errors.length,
            created,
            skipped,
            errors
        });
    } catch (error: any) {
        logger.error('Import users from CSV error:', {
            error: error.message,
            stack: error.stack,
            uploadedBy: req.user?.id
        });
        return res.status(500).json({
            message: 'Error importing users',
            code: 'SERVER_ERROR'
        });
    }
};

export const getUserById = async (req: AuthRequest, res: Response) => {
    try {
        const userId = parseInt(req.params.id);

        // Check if user is viewing themselves or is HR_ADMIN/CEO
        if (req.user.id !== userId && req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                employeeId: true,
                email: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                role: true,
                department: true,
                departmentId: true,
                position: true,
                positionId: true,
                startDate: true,
                phone: true,
                profileImage: true,
                baseSalary: true,
                createdAt: true
            }
        });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json(user);
    } catch (error: any) {
        logger.error('Get user by ID error:', {
            error: error.message,
            stack: error.stack,
            userId: req.params.id
        });
        res.status(500).json({
            message: 'Error fetching user',
            code: 'SERVER_ERROR'
        });
    }
};

// Get organizational chart with hierarchical structure
export const getOrgChart = async (req: AuthRequest, res: Response) => {
    try {
        // Get all users with manager relationships
        const users = await prisma.user.findMany({
            select: {
                id: true,
                employeeId: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                email: true,
                phone: true,
                role: true,
                department: true,
                departmentId: true,
                position: true,
                positionId: true,
                profileImage: true,
                managerId: true,
                baseSalary: true,
                startDate: true,
                createdAt: true
            },
            orderBy: [
                { role: 'asc' }, // CEO first, then managers, then employees
                { department: 'asc' },
                { firstName: 'asc' }
            ]
        });

        // Build hierarchical structure
        const buildTree = (userId: number | null): any[] => {
            const filtered = users.filter(user => {
                // Handle both null and undefined managerId
                const userManagerId = user.managerId;
                const targetId = userId;
                
                // If looking for root (null), find users with null/undefined managerId
                if (targetId === null) {
                    return userManagerId === null || userManagerId === undefined;
                }
                // Otherwise, match exact managerId
                return userManagerId === targetId;
            });
            
            logger.info(`buildTree for userId ${userId}: found ${filtered.length} users`);
            
            return filtered.map(user => ({
                ...user,
                subordinates: buildTree(user.id)
            }));
        };

        // Find CEO (user with role CEO and no manager)
        let ceo = users.find(u => u.role === 'CEO' && !u.managerId);
        
        // If no CEO found, check if there's a user with no manager (top level)
        // and ensure they have CEO role
        if (!ceo) {
            const topLevelUser = users.find(u => !u.managerId);
            if (topLevelUser) {
                // If top level user exists but is not CEO, we'll use them as root
                // but mark them appropriately in response
                ceo = topLevelUser;
            }
        }

        // Build org tree
        let orgTree;
        if (ceo) {
            // Ensure CEO has no managerId
            const subordinates = buildTree(ceo.id);
            logger.info('Building org tree', {
                ceoId: ceo.id,
                ceoName: `${ceo.firstName} ${ceo.lastName}`,
                subordinatesCount: subordinates.length,
                totalUsers: users.length
            });
            
            orgTree = {
                ...ceo,
                managerId: null, // Ensure CEO has no manager
                subordinates: subordinates
            };
        } else {
            // If no clear hierarchy, find all users without managers and use first as CEO
            const topLevelUsers = users.filter(u => !u.managerId);
            if (topLevelUsers.length > 0) {
                // Use first top-level user as CEO
                const firstTopLevel = topLevelUsers[0];
                orgTree = {
                    ...firstTopLevel,
                    role: 'CEO' as any, // Ensure role is CEO
                    managerId: null,
                    subordinates: [
                        ...buildTree(firstTopLevel.id),
                        // Add other top-level users as direct reports
                        ...topLevelUsers.slice(1).map(u => ({
                            ...u,
                            subordinates: buildTree(u.id)
                        }))
                    ]
                };
            } else {
                // Fallback: create a root structure from all users grouped by department
                const usersByDept = users.reduce((acc, user) => {
                    const dept = user.department || 'Unassigned';
                    if (!acc[dept]) acc[dept] = [];
                    acc[dept].push({
                        ...user,
                        subordinates: buildTree(user.id)
                    });
                    return acc;
                }, {} as Record<string, any[]>);

                orgTree = {
                    id: 0,
                    employeeId: 'ROOT',
                    firstName: 'Organization',
                    lastName: '',
                    firstNameTh: 'องค์กร',
                    lastNameTh: '',
                    role: 'CEO' as any,
                    department: null,
                    position: 'CEO',
                    managerId: null,
                    subordinates: Object.entries(usersByDept).map(([dept, deptUsers]) => ({
                        id: -1,
                        employeeId: `DEPT-${dept}`,
                        firstName: dept,
                        lastName: '',
                        firstNameTh: dept,
                        lastNameTh: '',
                        role: 'MANAGER' as any,
                        department: dept,
                        position: 'Department Head',
                        managerId: 0,
                        subordinates: deptUsers
                    }))
                };
            }
        }

        res.json({
            tree: orgTree,
            totalEmployees: users.length,
            totalDepartments: new Set(users.map(u => u.department).filter(Boolean)).size
        });
    } catch (error: any) {
        logger.error('Get org chart error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching organizational chart',
            code: 'SERVER_ERROR'
        });
    }
};
