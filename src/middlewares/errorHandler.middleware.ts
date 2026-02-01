import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

export interface AppError extends Error {
    statusCode?: number;
    code?: string;
    isOperational?: boolean;
}

export const errorHandler = (
    err: AppError,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    // Handle Prisma errors
    if (err.name === 'PrismaClientKnownRequestError') {
        const prismaError = err as any;
        logger.error('Prisma error occurred:', {
            code: prismaError.code,
            message: prismaError.meta,
            path: req.path,
            method: req.method
        });

        // Map Prisma errors to user-friendly messages
        if (prismaError.code === 'P2002') {
            return res.status(409).json({
                message: 'Duplicate entry. This record already exists.',
                code: 'DUPLICATE_ENTRY'
            });
        }
        if (prismaError.code === 'P2025') {
            return res.status(404).json({
                message: 'Record not found',
                code: 'RECORD_NOT_FOUND'
            });
        }
        if (prismaError.code === 'P2003') {
            return res.status(400).json({
                message: 'Invalid foreign key reference',
                code: 'INVALID_REFERENCE'
            });
        }
    }

    // Handle validation errors
    if (err.name === 'ValidationError' || err.name === 'ZodError') {
        return res.status(400).json({
            message: 'Validation error',
            code: 'VALIDATION_ERROR',
            details: (err as any).errors || err.message
        });
    }

    // Handle JWT errors
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        return res.status(401).json({
            message: 'Invalid or expired token',
            code: 'AUTH_ERROR'
        });
    }

    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';

    // Log error
    logger.error('Error occurred:', {
        message,
        statusCode,
        code: err.code,
        name: err.name,
        stack: err.stack,
        path: req.path,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        body: req.body && Object.keys(req.body).length > 0 ? '***' : undefined, // Don't log sensitive data
        query: req.query && Object.keys(req.query).length > 0 ? req.query : undefined
    });

    // Don't leak error details in production
    const isDevelopment = process.env.NODE_ENV === 'development';

    // Prevent sending response if headers already sent
    if (res.headersSent) {
        logger.error('Headers already sent, cannot send error response');
        return next(err);
    }

    res.status(statusCode).json({
        message: isDevelopment ? message : (statusCode >= 500 ? 'An internal error occurred' : message),
        code: err.code || 'INTERNAL_ERROR',
        ...(isDevelopment && { stack: err.stack })
    });
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

// 404 handler
export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
    const error: AppError = new Error(`Route ${req.originalUrl} not found`);
    error.statusCode = 404;
    error.code = 'ROUTE_NOT_FOUND';
    next(error);
};

