import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import routes from './routes';
import path from 'path';
import logger from './utils/logger';
import { apiLimiter } from './middlewares/rateLimiter.middleware';
import { monitoringService } from './utils/monitoring';
import { auditMutations } from './lib/audit';

const app = express();

// อยู่หลัง nginx/reverse proxy — ให้ req.protocol/req.ip อ่านค่าจริงจาก X-Forwarded-*
app.set('trust proxy', 1);

// Request timeout configuration (30 seconds)
const REQUEST_TIMEOUT = parseInt(process.env.REQUEST_TIMEOUT || '30000', 10);

// Middlewares
app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(',') || '*',
    credentials: true
}));
app.use(helmet({
    crossOriginResourcePolicy: false, // Allow loading images/files
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "blob:"],
            fontSrc: ["'self'"],
            connectSrc: ["'self'"],
            frameSrc: ["'self'", "blob:"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameAncestors: ["'self'", "'none'"], // Allow embedding in same origin
        },
    },
}));
app.use(morgan('combined', {
    stream: {
        write: (message: string) => logger.info(message.trim())
    }
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request timeout middleware
app.use((req, res, next) => {
    req.setTimeout(REQUEST_TIMEOUT, () => {
        if (!res.headersSent) {
            logger.warn('Request timeout', {
                path: req.path,
                method: req.method,
                timeout: REQUEST_TIMEOUT
            });
            res.status(408).json({
                message: 'Request timeout',
                code: 'REQUEST_TIMEOUT'
            });
        }
    });
    next();
});

// Apply rate limiting to all API routes
app.use('/api', apiLimiter);

// Monitoring middleware
app.use('/api', (req, res, next) => {
    monitoringService.incrementRequest();
    res.on('finish', () => {
        if (res.statusCode >= 400) {
            monitoringService.incrementError();
        }
    });
    next();
});

// Audit log for every successful write request
app.use('/api', auditMutations);

// Static files (uploads)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api', routes);

// 404 handler (must be after all routes)
// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development',
        version: '1.0.0'
    });
});

// Detailed health check (includes database connection)
app.get('/health/detailed', async (req, res) => {
    try {
        const prisma = (await import('./utils/prisma')).default;
        const dbCheckStart = Date.now();
        await Promise.race([
            prisma.$queryRaw`SELECT 1`,
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Database query timeout')), 5000)
            )
        ]);
        const dbResponseTime = Date.now() - dbCheckStart;

        const metrics = monitoringService.getMetrics();

        res.json({
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            environment: process.env.NODE_ENV || 'development',
            version: '1.0.0',
            database: {
                status: 'connected',
                responseTime: `${dbResponseTime}ms`
            },
            memory: metrics.memory,
            cpu: metrics.cpu,
            requests: metrics.requests
        });
    } catch (error) {
        logger.error('Health check failed:', error);
        res.status(503).json({
            status: 'error',
            timestamp: new Date().toISOString(),
            database: {
                status: 'disconnected',
                error: error instanceof Error ? error.message : 'Database connection failed'
            }
        });
    }
});

// Simple root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'HR Platform API is running',
        version: '1.0.0',
        health: '/health',
        detailedHealth: '/health/detailed'
    });
});

import { notFoundHandler, errorHandler } from './middlewares/errorHandler.middleware';
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);



export default app;
