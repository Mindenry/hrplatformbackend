import 'dotenv/config'; // Load env vars before any other imports
import app from './app';
import path from 'path';
import fs from 'fs';
import logger from './utils/logger';
import { disconnectPrisma, initializePrisma, checkPrismaConnection } from './utils/prisma';
import { monitoringService } from './utils/monitoring';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5001;
const GRACEFUL_SHUTDOWN_TIMEOUT = 10000; // 10 seconds

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Ensure uploads/documents directory exists
const documentsDir = path.join(__dirname, '../uploads/documents');
if (!fs.existsSync(documentsDir)) {
    fs.mkdirSync(documentsDir, { recursive: true });
}

// Ensure logs directory exists (already handled in logger.ts, but double-check)
const logsDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// ============================================
// UNHANDLED ERROR HANDLERS
// ============================================

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
    logger.error('Unhandled Promise Rejection:', {
        reason: reason instanceof Error ? reason.message : String(reason),
        stack: reason instanceof Error ? reason.stack : undefined,
        promise: promise.toString()
    });

    // Always log to console as well for immediate feedback
    console.error('Unhandled Rejection:', reason);

    // In production, we might want to exit, but in development, log and continue
    if (process.env.NODE_ENV === 'production') {
        // Give time for logging, then exit
        setTimeout(() => {
            process.exit(1);
        }, 1000);
    }
});

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
    logger.error('Uncaught Exception:', {
        message: error.message,
        stack: error.stack,
        name: error.name
    });

    console.error('Uncaught Exception:', error);

    // Always exit on uncaught exceptions as the process is in an undefined state
    setTimeout(() => {
        process.exit(1);
    }, 1000);
});

// Handle warnings
process.on('warning', (warning: Error) => {
    logger.warn('Process Warning:', {
        message: warning.message,
        stack: warning.stack,
        name: warning.name
    });
});

// ============================================
// GRACEFUL SHUTDOWN HANDLERS
// ============================================

let server: any = null;

const gracefulShutdown = async (signal: string) => {
    logger.info(`Received ${signal}, starting graceful shutdown...`);

    if (!server) {
        logger.warn('Server not initialized, exiting...');
        await disconnectPrisma();
        process.exit(0);
        return;
    }

    // Stop accepting new connections
    server.close(async () => {
        logger.info('HTTP server closed');

        try {
            // Close database connections
            await disconnectPrisma();
            logger.info('All connections closed successfully');
            process.exit(0);
        } catch (error) {
            logger.error('Error during shutdown:', error);
            process.exit(1);
        }
    });

    // Force shutdown after timeout
    setTimeout(() => {
        logger.error('Graceful shutdown timeout, forcing exit...');
        process.exit(1);
    }, GRACEFUL_SHUTDOWN_TIMEOUT);
};

// Handle termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// Handle nodemon restart signal
process.once('SIGUSR2', () => gracefulShutdown('SIGUSR2'));

// Handle Windows termination (SIGINT is already handled above, but we can add additional handling if needed)
// Note: SIGINT and SIGTERM should work on Windows with Node.js, but if issues occur,
// we can add process.on('SIGBREAK') for Windows specifically

process.on('exit', (code) => {
    if (code !== 0) {
        console.error(`Process exited with code: ${code}`);
        logger.error(`Process exited with code: ${code}`);
    } else {
        logger.info('Process exited gracefully (0)');
    }
});

// ============================================
// PROCESS MONITORING
// ============================================

// Monitor memory usage and warn if it gets too high
const MEMORY_WARNING_THRESHOLD = 512; // MB
const MEMORY_CRITICAL_THRESHOLD = 1024; // MB

setInterval(() => {
    const memoryUsage = process.memoryUsage();
    const heapUsedMB = memoryUsage.heapUsed / 1024 / 1024;
    const rssMB = memoryUsage.rss / 1024 / 1024;

    if (heapUsedMB > MEMORY_CRITICAL_THRESHOLD) {
        logger.error('Critical memory usage detected:', {
            heapUsed: `${heapUsedMB.toFixed(2)} MB`,
            rss: `${rssMB.toFixed(2)} MB`,
            heapTotal: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`
        });

        // Force garbage collection if available
        if (global.gc) {
            global.gc();
            logger.info('Garbage collection triggered');
        }
    } else if (heapUsedMB > MEMORY_WARNING_THRESHOLD) {
        logger.warn('High memory usage detected:', {
            heapUsed: `${heapUsedMB.toFixed(2)} MB`,
            rss: `${rssMB.toFixed(2)} MB`
        });
    }
}, 60000); // Check every minute

// ============================================
// DATABASE CONNECTION HEALTH CHECK
// ============================================

// Periodic database connection health check
setInterval(async () => {
    const isConnected = await checkPrismaConnection();
    if (!isConnected) {
        logger.error('Database connection lost, attempting to reconnect...');
        try {
            await initializePrisma(3, 2000);
        } catch (error) {
            logger.error('Failed to reconnect to database:', error);
        }
    }
}, 30000); // Check every 30 seconds

// ============================================
// SERVER STARTUP
// ============================================

const startServer = async () => {
    try {
        // Initialize database connection
        await initializePrisma();

        // Start server with keep-alive settings
        server = app.listen(PORT, '0.0.0.0', () => {
            logger.info('Server started successfully', {
                port: PORT,
                environment: process.env.NODE_ENV || 'development',
                local: `http://localhost:${PORT}`,
                network: `http://0.0.0.0:${PORT}`,
                pid: process.pid
            });
        });

        // Configure server keep-alive settings for better connection management
        server.keepAliveTimeout = 65000; // 65 seconds (slightly longer than default)
        server.headersTimeout = 66000; // 66 seconds (must be > keepAliveTimeout)

        // Enable TCP keep-alive
        server.on('connection', (socket: any) => {
            socket.setKeepAlive(true, 60000); // Enable keep-alive, probe after 60 seconds
            socket.setNoDelay(true); // Disable Nagle's algorithm for lower latency
        });

        // Handle server errors
        server.on('error', (error: NodeJS.ErrnoException) => {
            if (error.syscall !== 'listen') {
                throw error;
            }

            switch (error.code) {
                case 'EACCES':
                    logger.error(`Port ${PORT} requires elevated privileges`);
                    process.exit(1);
                    break;
                case 'EADDRINUSE':
                    logger.error(`Port ${PORT} is already in use`);
                    process.exit(1);
                    break;
                default:
                    throw error;
            }
        });

        // Start periodic monitoring
        if (process.env.ENABLE_MONITORING === 'true' || process.env.NODE_ENV === 'production') {
            monitoringService.startPeriodicLogging(5);
        }

    } catch (error) {
        logger.error('Failed to start server:', error);
        await disconnectPrisma();
        process.exit(1);
    }
};

// Start the server
startServer();
