import { PrismaClient } from '@prisma/client';
import logger from './logger';

// Prisma connection configuration with connection pooling and error handling
const prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' 
        ? ['query', 'error', 'warn'] 
        : ['error'],
    errorFormat: 'pretty',
    datasources: {
        db: {
            url: process.env.DATABASE_URL
        }
    }
});

// Handle Prisma connection errors
prisma.$on('error' as never, (e: any) => {
    logger.error('Prisma error:', e);
});

// Graceful disconnect function
export const disconnectPrisma = async () => {
    try {
        await prisma.$disconnect();
        logger.info('Prisma disconnected successfully');
    } catch (error) {
        logger.error('Error disconnecting Prisma:', error);
    }
};

// Connection health check
export const checkPrismaConnection = async (): Promise<boolean> => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        return true;
    } catch (error) {
        logger.error('Prisma connection check failed:', error);
        return false;
    }
};

// Initialize connection with retry logic
export const initializePrisma = async (maxRetries: number = 3, retryDelay: number = 2000): Promise<void> => {
    for (let i = 0; i < maxRetries; i++) {
        try {
            await prisma.$connect();
            logger.info('Prisma connected successfully');
            return;
        } catch (error) {
            logger.warn(`Prisma connection attempt ${i + 1}/${maxRetries} failed:`, error);
            if (i < maxRetries - 1) {
                await new Promise(resolve => setTimeout(resolve, retryDelay));
            } else {
                logger.error('Failed to connect to Prisma after all retries');
                throw error;
            }
        }
    }
};

export default prisma;
