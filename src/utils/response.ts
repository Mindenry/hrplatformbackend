import { Response } from 'express';

export interface ApiResponse<T = any> {
    success?: boolean;
    message?: string;
    code?: string;
    data?: T;
    errors?: any[];
    [key: string]: any;
}

/**
 * Send success response
 */
export const sendSuccess = <T>(
    res: Response,
    data: T,
    message: string = 'Success',
    statusCode: number = 200
) => {
    res.status(statusCode).json({
        success: true,
        message,
        data
    });
};

/**
 * Send error response
 */
export const sendError = (
    res: Response,
    message: string,
    code: string = 'ERROR',
    statusCode: number = 400,
    errors?: any[]
) => {
    res.status(statusCode).json({
        success: false,
        message,
        code,
        ...(errors && { errors })
    });
};

/**
 * Send validation error response
 */
export const sendValidationError = (
    res: Response,
    errors: any[],
    message: string = 'Validation failed'
) => {
    sendError(res, message, 'VALIDATION_ERROR', 400, errors);
};

