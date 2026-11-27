import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

// Interface for rate limit info
interface RateLimitInfo {
    limit: number;
    current: number;
    remaining: number;
    resetTime: number;
}

// General API rate limiter
export const apiLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes default
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '1000'), // 1000 requests per window (Relaxed for Dev)
    message: {
        error: 'Too many requests from this IP, please try again later.',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
        const rateLimitInfo = (req as any).rateLimit as RateLimitInfo | undefined;
        res.status(429).json({
            message: 'Too many requests from this IP, please try again later.',
            code: 'RATE_LIMIT_EXCEEDED',
            retryAfter: rateLimitInfo?.resetTime ? Math.ceil((rateLimitInfo.resetTime - Date.now()) / 1000) : 900
        });
    }
});

// Strict rate limiter for authentication endpoints
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    // Tests expect the limiter to kick in quickly; in dev/prod keep the relaxed value
    max: parseInt(
        process.env.AUTH_RATE_LIMIT_MAX || (process.env.NODE_ENV === 'test' ? '5' : '100'),
        10
    ), // 100 requests per window (Relaxed for Dev)
    message: {
        error: 'Too many login attempts, please try again later.',
        code: 'AUTH_RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // Don't count successful requests
    handler: (req: Request, res: Response) => {
        res.status(429).json({
            message: 'Too many login attempts, please try again later.',
            code: 'AUTH_RATE_LIMIT_EXCEEDED',
            retryAfter: 900 // 15 minutes in seconds
        });
    }
});

// File upload rate limiter
export const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 20, // 20 uploads per hour
    message: {
        error: 'Too many file uploads, please try again later.',
        code: 'UPLOAD_RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
        res.status(429).json({
            message: 'Too many file uploads, please try again later.',
            code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
            retryAfter: 3600 // 1 hour in seconds
        });
    }
});

