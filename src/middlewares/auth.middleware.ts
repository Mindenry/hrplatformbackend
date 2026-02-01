import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../utils/prisma';
import logger from '../utils/logger';

export interface AuthRequest extends Request {
    user?: any;
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        logger.warn('Authentication attempt without token', { path: req.path, ip: req.ip });
        return res.status(401).json({
            message: 'No token provided',
            code: 'NO_TOKEN'
        });
    }

    // "Bearer <token>"
    const token = authHeader.split(' ')[1];

    if (!token) {
        logger.warn('Authentication attempt with invalid token format', { path: req.path, ip: req.ip });
        return res.status(401).json({
            message: 'Invalid token format',
            code: 'INVALID_TOKEN_FORMAT'
        });
    }

    try {
        const decoded: any = jwt.verify(token, process.env.JWT_SECRET || 'secret');

        // Check if user exists
        const user = await prisma.user.findUnique({
            where: { id: decoded.id },
            select: { id: true, email: true, role: true, employeeId: true }
        });

        if (!user) {
            logger.warn('Authentication attempt with non-existent user', {
                userId: decoded.id,
                path: req.path,
                ip: req.ip
            });
            return res.status(401).json({
                message: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        }

        req.user = user;
        next();
    } catch (error: any) {
        logger.warn('Authentication failed - invalid token', {
            error: error.message,
            path: req.path,
            ip: req.ip
        });
        return res.status(401).json({
            message: 'Invalid token',
            code: 'INVALID_TOKEN'
        });
    }
};

export const authorize = (...roles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            logger.warn('Authorization attempt without user', { path: req.path, ip: req.ip });
            return res.status(401).json({
                message: 'Unauthorized',
                code: 'UNAUTHORIZED'
            });
        }

        if (!roles.includes(req.user.role)) {
            logger.warn('Authorization failed - insufficient permissions', {
                userId: req.user.id,
                userRole: req.user.role,
                requiredRoles: roles,
                path: req.path,
                ip: req.ip
            });
            return res.status(403).json({
                message: 'Forbidden',
                code: 'FORBIDDEN'
            });
        }
        next();
    };
};
