import request from 'supertest';
import app from '../app';

describe('Health Check Endpoints', () => {
    describe('GET /health', () => {
        it('should return health status', async () => {
            const response = await request(app)
                .get('/health')
                .expect(200);

            expect(response.body).toHaveProperty('status', 'ok');
            expect(response.body).toHaveProperty('timestamp');
            expect(response.body).toHaveProperty('uptime');
            expect(response.body).toHaveProperty('environment');
        });
    });

    describe('GET /health/detailed', () => {
        it('should return detailed health status', async () => {
            const response = await request(app)
                .get('/health/detailed')
                .expect(200);

            expect(response.body).toHaveProperty('status', 'ok');
            expect(response.body).toHaveProperty('database');
            expect(response.body).toHaveProperty('memory');
        });
    });
});

