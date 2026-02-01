import { Request, Response, NextFunction } from 'express';
import logger from './logger';

export interface ValidationError {
    field: string;
    message: string;
}

export const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

export const validatePassword = (password: string): { valid: boolean; message?: string } => {
    if (password.length < 8) {
        return { valid: false, message: 'Password must be at least 8 characters long' };
    }
    if (!/[A-Z]/.test(password)) {
        return { valid: false, message: 'Password must contain at least one uppercase letter' };
    }
    if (!/[a-z]/.test(password)) {
        return { valid: false, message: 'Password must contain at least one lowercase letter' };
    }
    if (!/[0-9]/.test(password)) {
        return { valid: false, message: 'Password must contain at least one number' };
    }
    return { valid: true };
};

export const validateRequired = (fields: Record<string, any>, requiredFields: string[]): ValidationError[] => {
    const errors: ValidationError[] = [];
    
    requiredFields.forEach(field => {
        if (!fields[field] || (typeof fields[field] === 'string' && fields[field].trim() === '')) {
            errors.push({
                field,
                message: `${field} is required`
            });
        }
    });
    
    return errors;
};

export const validateDateRange = (startDate: string, endDate: string): { valid: boolean; message?: string } => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (isNaN(start.getTime())) {
        return { valid: false, message: 'Invalid start date' };
    }
    
    if (isNaN(end.getTime())) {
        return { valid: false, message: 'Invalid end date' };
    }
    
    if (start > end) {
        return { valid: false, message: 'Start date must be before end date' };
    }
    
    return { valid: true };
};

export const validateCoordinates = (lat: number, lng: number): { valid: boolean; message?: string } => {
    if (typeof lat !== 'number' || typeof lng !== 'number') {
        return { valid: false, message: 'Latitude and longitude must be numbers' };
    }
    
    if (lat < -90 || lat > 90) {
        return { valid: false, message: 'Latitude must be between -90 and 90' };
    }
    
    if (lng < -180 || lng > 180) {
        return { valid: false, message: 'Longitude must be between -180 and 180' };
    }
    
    return { valid: true };
};

// Validation middleware
export const validateRequest = (schema: {
    body?: string[];
    query?: string[];
    params?: string[];
}) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const errors: ValidationError[] = [];
        
        if (schema.body) {
            errors.push(...validateRequired(req.body, schema.body));
        }
        
        if (schema.query) {
            errors.push(...validateRequired(req.query as any, schema.query));
        }
        
        if (schema.params) {
            errors.push(...validateRequired(req.params, schema.params));
        }
        
        if (errors.length > 0) {
            logger.warn('Validation failed', { errors, path: req.path });
            return res.status(400).json({
                message: 'Validation failed',
                code: 'VALIDATION_ERROR',
                errors
            });
        }
        
        next();
    };
};

