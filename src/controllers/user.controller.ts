import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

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
    } catch (error) {
        res.status(500).json({ message: 'Error', error });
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

        res.status(201).json(user);
    } catch (error) {
        res.status(500).json({ message: 'Error creating user', error });
    }
};

export const updateUser = async (req: AuthRequest, res: Response) => {
    try {
        const userId = parseInt(req.params.id);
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

        // Check if user is updating themselves or is HR_ADMIN
        if (req.user.id !== userId && req.user.role !== 'HR_ADMIN') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        // Only HR_ADMIN can change role
        const updateData: any = {
            phone,
            firstName,
            lastName,
            firstNameTh,
            lastNameTh,
            departmentId: departmentId ? Number(departmentId) : undefined,
            positionId: positionId ? Number(positionId) : undefined,
            department,
            position,
            profileImage
        };

        if (req.user.role === 'HR_ADMIN') {
            if (role) updateData.role = role;
            if (startDate) updateData.startDate = new Date(startDate);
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

        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Error updating user', error });
    }
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
    try {
        const userId = parseInt(req.params.id);

        // Only HR_ADMIN can delete users
        if (req.user.role !== 'HR_ADMIN') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        await prisma.user.delete({ where: { id: userId } });
        res.json({ message: 'User deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting user', error });
    }
};

export const getUserById = async (req: AuthRequest, res: Response) => {
    try {
        const userId = parseInt(req.params.id);

        // Check if user is viewing themselves or is HR_ADMIN
        if (req.user.id !== userId && req.user.role !== 'HR_ADMIN') {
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
    } catch (error) {
        res.status(500).json({ message: 'Error fetching user', error });
    }
};
