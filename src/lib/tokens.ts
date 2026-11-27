import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '../utils/prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'secret';

// access token อายุสั้น เพราะมี refresh token ต่ออายุให้
export const ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_TTL || '15m';
export const REFRESH_TOKEN_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30);

export interface AccessTokenPayload {
    id: number;
    email: string;
    role: string;
    employeeId?: string;
}

export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    accessTokenExpiresIn: number;
    refreshTokenExpiresAt: Date;
}

export const signAccessToken = (user: AccessTokenPayload): string =>
    jwt.sign(
        { id: user.id, email: user.email, role: user.role, ...(user.employeeId ? { employeeId: user.employeeId } : {}) },
        JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_TTL as any }
    );

export const verifyAccessToken = (token: string): AccessTokenPayload =>
    jwt.verify(token, JWT_SECRET) as AccessTokenPayload;

/** เก็บเฉพาะ hash ของ refresh token — ถ้า DB รั่วก็ยังเอา token ไปใช้ไม่ได้ */
const hashToken = (raw: string): string =>
    crypto.createHash('sha256').update(raw).digest('hex');

const generateRawToken = (): string => crypto.randomBytes(48).toString('base64url');

const expiresInSeconds = (): number => {
    const match = /^(\d+)([smhd])$/.exec(ACCESS_TOKEN_TTL);
    if (!match) return 900;
    const value = Number(match[1]);
    const unit = match[2];
    const factor = { s: 1, m: 60, h: 3600, d: 86400 }[unit] as number;
    return value * factor;
};

interface ClientMeta {
    ip?: string;
    userAgent?: string;
}

export const issueTokenPair = async (
    user: AccessTokenPayload,
    meta: ClientMeta = {}
): Promise<TokenPair> => {
    const accessToken = signAccessToken(user);
    const refreshToken = generateRawToken();
    const refreshTokenExpiresAt = new Date(
        Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    await prisma.refreshToken.create({
        data: {
            userId: user.id,
            tokenHash: hashToken(refreshToken),
            expiresAt: refreshTokenExpiresAt,
            ip: meta.ip,
            userAgent: meta.userAgent,
        },
    });

    return {
        accessToken,
        refreshToken,
        accessTokenExpiresIn: expiresInSeconds(),
        refreshTokenExpiresAt,
    };
};

/**
 * หมุน refresh token: token เดิมถูก revoke และออกตัวใหม่
 * ถ้าเจอ token ที่ถูก revoke ไปแล้ว = น่าจะถูกขโมย จึงเพิกถอนทั้งสายของ user
 */
export const rotateRefreshToken = async (
    rawToken: string,
    meta: ClientMeta = {}
): Promise<{ pair: TokenPair; userId: number }> => {
    const tokenHash = hashToken(rawToken);
    const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!existing) {
        throw Object.assign(new Error('Invalid refresh token'), { code: 'INVALID_REFRESH_TOKEN' });
    }

    if (existing.revokedAt) {
        // token ถูกใช้ไปแล้วครั้งหนึ่ง — เพิกถอนทั้งหมดของ user เพื่อกันการใช้ซ้ำ
        await prisma.refreshToken.updateMany({
            where: { userId: existing.userId, revokedAt: null },
            data: { revokedAt: new Date() },
        });
        throw Object.assign(new Error('Refresh token already used'), { code: 'REFRESH_TOKEN_REUSED' });
    }

    if (existing.expiresAt.getTime() <= Date.now()) {
        throw Object.assign(new Error('Refresh token expired'), { code: 'REFRESH_TOKEN_EXPIRED' });
    }

    const user = await prisma.user.findUnique({
        where: { id: existing.userId },
        select: { id: true, email: true, role: true, employeeId: true },
    });

    if (!user) {
        throw Object.assign(new Error('User not found'), { code: 'USER_NOT_FOUND' });
    }

    const pair = await issueTokenPair(user, meta);

    // อัปเดตแบบ atomic: ต้องมีแค่คนเดียวที่หมุน token นี้ได้
    const revoked = await prisma.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: {
            revokedAt: new Date(),
            replacedBy: hashToken(pair.refreshToken),
        },
    });

    if (revoked.count !== 1) {
        // แพ้การแข่งกับอีก request — เพิกถอน token ที่เพิ่งออกให้ เพื่อไม่ให้มี token ลอย
        await prisma.refreshToken.updateMany({
            where: { tokenHash: hashToken(pair.refreshToken) },
            data: { revokedAt: new Date() },
        });
        throw Object.assign(new Error('Refresh token already used'), { code: 'REFRESH_TOKEN_REUSED' });
    }

    return { pair, userId: user.id };
};

export const revokeRefreshToken = async (rawToken: string): Promise<void> => {
    await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
    });
};

export const revokeAllUserTokens = async (userId: number): Promise<void> => {
    await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
    });
};
