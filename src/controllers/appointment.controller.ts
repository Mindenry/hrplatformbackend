import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

// Get my appointments
export const getMyAppointments = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user.id;
        const { startDate, endDate } = req.query;

        const where: any = {
            participants: {
                some: {
                    userId
                }
            }
        };

        if (startDate && endDate) {
            where.startDate = {
                gte: new Date(startDate as string),
                lte: new Date(endDate as string)
            };
        }

        const appointments = await prisma.appointment.findMany({
            where,
            include: {
                creator: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        email: true
                    }
                },
                participants: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                firstNameTh: true,
                                lastNameTh: true,
                                email: true
                            }
                        }
                    }
                }
            },
            orderBy: {
                startDate: 'asc'
            }
        });

        res.json(appointments);
    } catch (error: any) {
        logger.error('Get appointments error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching appointments',
            code: 'SERVER_ERROR'
        });
    }
};

// Create appointment
export const createAppointment = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user.id;
        const { title, titleTh, description, location, startDate, endDate, participantIds } = req.body;

        if (!title || !startDate || !endDate) {
            return res.status(400).json({ message: 'Title, start date, and end date are required' });
        }

        // Create appointment with participants
        const appointment = await prisma.appointment.create({
            data: {
                title,
                titleTh,
                description,
                location,
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                createdBy: userId,
                participants: {
                    create: [
                        // Creator is automatically a participant
                        { userId, status: 'ACCEPTED' },
                        // Add other participants
                        ...(participantIds || []).filter((id: number) => id !== userId).map((id: number) => ({
                            userId: id,
                            status: 'PENDING'
                        }))
                    ]
                }
            },
            include: {
                creator: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        email: true
                    }
                },
                participants: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                firstNameTh: true,
                                lastNameTh: true,
                                email: true
                            }
                        }
                    }
                }
            }
        });

        // Create notifications for participants
        if (participantIds && participantIds.length > 0) {
            await prisma.notification.createMany({
                data: participantIds
                    .filter((id: number) => id !== userId)
                    .map((id: number) => ({
                        userId: id,
                        type: 'appointment',
                        title: 'New Appointment',
                        message: `${req.user.firstName} ${req.user.lastName} invited you to "${title}"`,
                        relatedId: appointment.id.toString()
                    }))
            });
        }

        res.status(201).json(appointment);
    } catch (error: any) {
        logger.error('Create appointment error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error creating appointment',
            code: 'SERVER_ERROR'
        });
    }
};

// Update appointment
export const updateAppointment = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        const { title, titleTh, description, location, startDate, endDate, participantIds } = req.body;

        // Check if user is creator
        const appointment = await prisma.appointment.findUnique({
            where: { id: Number(id) }
        });

        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found' });
        }

        if (appointment.createdBy !== userId) {
            return res.status(403).json({ message: 'Only creator can update appointment' });
        }

        // Update appointment
        const updated = await prisma.appointment.update({
            where: { id: Number(id) },
            data: {
                title,
                titleTh,
                description,
                location,
                startDate: startDate ? new Date(startDate) : undefined,
                endDate: endDate ? new Date(endDate) : undefined,
            },
            include: {
                creator: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        email: true
                    }
                },
                participants: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                firstNameTh: true,
                                lastNameTh: true,
                                email: true
                            }
                        }
                    }
                }
            }
        });

        // Update participants if provided
        if (participantIds) {
            // Remove existing participants
            await prisma.appointmentParticipant.deleteMany({
                where: { appointmentId: Number(id) }
            });

            // Add new participants
            await prisma.appointmentParticipant.createMany({
                data: [
                    { appointmentId: Number(id), userId, status: 'ACCEPTED' },
                    ...participantIds.filter((id: number) => id !== userId).map((participantId: number) => ({
                        appointmentId: Number(id),
                        userId: participantId,
                        status: 'PENDING'
                    }))
                ]
            });
        }

        logger.info('Appointment updated successfully', {
            appointmentId: Number(id),
            userId
        });

        res.json(updated);
    } catch (error: any) {
        logger.error('Update appointment error:', {
            error: error.message,
            stack: error.stack,
            appointmentId: req.params.id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating appointment',
            code: 'SERVER_ERROR'
        });
    }
};

// Delete appointment
export const deleteAppointment = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        // Check if user is creator
        const appointment = await prisma.appointment.findUnique({
            where: { id: Number(id) }
        });

        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found' });
        }

        if (appointment.createdBy !== userId) {
            return res.status(403).json({ message: 'Only creator can delete appointment' });
        }

        await prisma.appointment.delete({
            where: { id: Number(id) }
        });

        logger.info('Appointment deleted successfully', {
            appointmentId: Number(id),
            userId
        });

        res.json({ message: 'Appointment deleted successfully' });
    } catch (error: any) {
        logger.error('Delete appointment error:', {
            error: error.message,
            stack: error.stack,
            appointmentId: req.params.id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting appointment',
            code: 'SERVER_ERROR'
        });
    }
};

// Update participant status (accept/decline)
export const updateParticipantStatus = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        const { status } = req.body; // ACCEPTED or DECLINED

        const participant = await prisma.appointmentParticipant.findFirst({
            where: {
                appointmentId: Number(id),
                userId
            }
        });

        if (!participant) {
            return res.status(404).json({ message: 'Participant not found' });
        }

        const updated = await prisma.appointmentParticipant.update({
            where: { id: participant.id },
            data: { status }
        });

        logger.info('Participant status updated', {
            appointmentId: Number(id),
            userId,
            status
        });

        res.json(updated);
    } catch (error: any) {
        logger.error('Update participant status error:', {
            error: error.message,
            stack: error.stack,
            appointmentId: req.params.id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating participant status',
            code: 'SERVER_ERROR'
        });
    }
};

// Get appointment by ID
export const getAppointmentById = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const appointment = await prisma.appointment.findUnique({
            where: { id: Number(id) },
            include: {
                creator: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        email: true,
                        profileImage: true
                    }
                },
                participants: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                firstNameTh: true,
                                lastNameTh: true,
                                email: true,
                                profileImage: true
                            }
                        }
                    }
                }
            }
        });

        if (!appointment) {
            return res.status(404).json({ message: 'Appointment not found' });
        }

        // Check if user is participant or creator
        const isParticipant = appointment.participants.some(p => p.userId === userId);
        const isCreator = appointment.createdBy === userId;

        if (!isParticipant && !isCreator && req.user.role !== 'HR_ADMIN' && req.user.role !== 'MANAGER') {
            return res.status(403).json({ message: 'Not authorized to view this appointment' });
        }

        res.json(appointment);
    } catch (error: any) {
        logger.error('Get appointment by ID error:', {
            error: error.message,
            stack: error.stack,
            appointmentId: req.params.id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching appointment',
            code: 'SERVER_ERROR'
        });
    }
};

// Get all appointments (for HR/Manager)
export const getAllAppointments = async (req: AuthRequest, res: Response) => {
    try {
        // Check if user has permission
        if (!req.user) {
            logger.warn('getAllAppointments: No user in request', { path: req.path });
            return res.status(401).json({
                message: 'Unauthorized',
                code: 'UNAUTHORIZED'
            });
        }

        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'MANAGER') {
            logger.warn('getAllAppointments: Insufficient permissions', {
                userId: req.user.id,
                role: req.user.role
            });
            return res.status(403).json({
                message: 'Forbidden - HR_ADMIN or MANAGER role required',
                code: 'FORBIDDEN'
            });
        }

        const { startDate, endDate } = req.query;

        const where: any = {};
        if (startDate && endDate) {
            try {
                const start = new Date(startDate as string);
                const end = new Date(endDate as string);
                if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                    where.startDate = {
                        gte: start,
                        lte: end
                    };
                } else {
                    logger.warn('Invalid date range provided', { startDate, endDate });
                }
            } catch (dateError: any) {
                logger.warn('Date parsing error', { 
                    error: dateError.message, 
                    startDate, 
                    endDate 
                });
            }
        }

        logger.info('Fetching all appointments', {
            userId: req.user.id,
            role: req.user.role,
            hasDateFilter: !!(startDate && endDate)
        });

        try {
            const appointments = await prisma.appointment.findMany({
                where,
                include: {
                    creator: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            firstNameTh: true,
                            lastNameTh: true,
                            email: true
                        }
                    },
                    participants: {
                        include: {
                            user: {
                                select: {
                                    id: true,
                                    firstName: true,
                                    lastName: true,
                                    firstNameTh: true,
                                    lastNameTh: true,
                                    email: true
                                }
                            }
                        }
                    }
                },
                orderBy: {
                    startDate: 'asc'
                }
            });

            logger.info('Successfully fetched appointments', {
                count: appointments.length,
                userId: req.user.id
            });

            // Return empty array if no appointments found (not an error)
            return res.json(appointments || []);
        } catch (dbError: any) {
            logger.error('Database error in getAllAppointments:', {
                error: dbError.message,
                stack: dbError.stack,
                code: dbError.code,
                meta: dbError.meta,
                userId: req.user.id
            });
            
            // Return empty array instead of error to prevent frontend crash
            return res.json([]);
        }
    } catch (error: any) {
        logger.error('Get all appointments error:', {
            error: error.message,
            stack: error.stack,
            code: error.code,
            meta: error.meta,
            userId: req.user?.id,
            role: req.user?.role
        });
        
        // Return empty array on error to prevent frontend crash
        // Return 200 with empty array instead of 500 error
        return res.status(200).json([]);
    }
};

