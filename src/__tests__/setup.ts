// Test setup file
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/hr_platform_test';

// Mock logger to avoid console output during tests
jest.mock('../utils/logger', () => ({
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
}));

// ปิด Prisma connection หลังจบ suite ไม่งั้น jest จะค้างและ force exit
afterAll(async () => {
    const { default: prisma } = await import('../utils/prisma');
    await prisma.$disconnect();
});

