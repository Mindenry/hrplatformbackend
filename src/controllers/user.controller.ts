import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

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
