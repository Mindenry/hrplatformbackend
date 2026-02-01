import request from 'supertest';
import app from '../app';

describe('Authentication Endpoints', () => {
    describe('POST /api/auth/login', () => {
        it('should return 400 if email is missing', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ password: 'password123' })
                .expect(400);

            expect(response.body).toHaveProperty('message');
        });

        it('should return 400 if password is missing', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: 'test@example.com' })
                .expect(400);

            expect(response.body).toHaveProperty('message');
        });

        it('should return 401 for invalid credentials', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'invalid@example.com',
                    password: 'wrongpassword'
                })
                .expect(401);

            expect(response.body).toHaveProperty('message');
        });
    });

    describe('Rate Limiting', () => {
        it('should limit login attempts', async () => {
            // Make 6 requests (limit is 5)
            for (let i = 0; i < 6; i++) {
                await request(app)
                    .post('/api/auth/login')
                    .send({
                        email: 'test@example.com',
                        password: 'wrongpassword'
                    });
            }

            // 6th request should be rate limited
            const response = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@example.com',
                    password: 'wrongpassword'
                })
                .expect(429);

            expect(response.body).toHaveProperty('code', 'AUTH_RATE_LIMIT_EXCEEDED');
        });
    });
});

