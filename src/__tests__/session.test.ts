import request from 'supertest';
import app from '../app';
import prisma from '../utils/prisma';

const loginAsAdmin = () =>
    request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@takohr.com', password: 'password123' });

describe('Session management', () => {
    it('issues an access token and a refresh token', async () => {
        const response = await loginAsAdmin().expect(200);

        expect(response.body).toHaveProperty('token');
        expect(response.body).toHaveProperty('refreshToken');
        expect(response.body).toHaveProperty('expiresIn');
        expect(response.body.user).not.toHaveProperty('password');
    });

    it('rotates the refresh token and keeps the session usable', async () => {
        const login = await loginAsAdmin().expect(200);

        const refreshed = await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken: login.body.refreshToken })
            .expect(200);

        expect(refreshed.body).toHaveProperty('token');
        expect(refreshed.body.refreshToken).not.toBe(login.body.refreshToken);

        await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${refreshed.body.token}`)
            .expect(200);
    });

    it('rejects a refresh token that was already used', async () => {
        const login = await loginAsAdmin().expect(200);

        await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken: login.body.refreshToken })
            .expect(200);

        // ใช้ซ้ำ = น่าจะถูกขโมย ต้องถูกปฏิเสธ
        const reuse = await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken: login.body.refreshToken })
            .expect(401);

        expect(reuse.body).toHaveProperty('code', 'REFRESH_TOKEN_REUSED');
    });

    it('revokes the session on logout', async () => {
        const login = await loginAsAdmin().expect(200);

        await request(app)
            .post('/api/auth/logout')
            .set('Authorization', `Bearer ${login.body.token}`)
            .send({ refreshToken: login.body.refreshToken })
            .expect(200);

        await request(app)
            .post('/api/auth/refresh')
            .send({ refreshToken: login.body.refreshToken })
            .expect(401);
    });

    it('writes an audit entry for login', async () => {
        const before = await prisma.auditLog.count({ where: { action: 'auth.login' } });
        await loginAsAdmin().expect(200);

        // audit เขียนแบบ fire-and-forget จึงรอสั้น ๆ
        await new Promise((resolve) => setTimeout(resolve, 300));

        const after = await prisma.auditLog.count({ where: { action: 'auth.login' } });
        expect(after).toBeGreaterThan(before);
    });
});
