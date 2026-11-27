import { NextFunction, Request, Response } from 'express';
import prisma from '../utils/prisma';
import logger from '../utils/logger';

export interface AuditEntry {
    actorId?: number | null;
    actorRole?: string | null;
    action: string;
    entity: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
    ip?: string;
    userAgent?: string;
}

/** เขียน audit log แบบไม่ทำให้ request ล้มถ้าบันทึกไม่ได้ */
export const recordAudit = async (entry: AuditEntry): Promise<void> => {
    try {
        await prisma.auditLog.create({
            data: {
                actorId: entry.actorId ?? null,
                actorRole: entry.actorRole ?? null,
                action: entry.action,
                entity: entry.entity,
                entityId: entry.entityId ?? null,
                metadata: entry.metadata ? (entry.metadata as any) : undefined,
                ip: entry.ip,
                userAgent: entry.userAgent,
            },
        });
    } catch (error: any) {
        logger.warn('Failed to write audit log', { error: error.message, action: entry.action });
    }
};

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// login/refresh บันทึกเองใน controller เพื่อให้มี actorId และ reason ครบ
const SELF_AUDITED_PATHS = ['/auth/login', '/auth/refresh'];

const parseEntity = (originalUrl: string): { entity: string; entityId: string | null } => {
    const path = originalUrl.split('?')[0];
    const segments = path.replace(/^\/api\/?/, '').split('/').filter(Boolean);
    const entity = segments[0] || 'unknown';
    const numeric = segments.find((segment) => /^\d+$/.test(segment));
    return { entity, entityId: numeric ?? null };
};

/**
 * บันทึกทุก request ที่เขียนข้อมูลและสำเร็จ (2xx)
 * ใช้ระดับ route ไม่ต้องแก้ controller ทีละตัว
 */
export const auditMutations = (req: Request, res: Response, next: NextFunction) => {
    if (!WRITE_METHODS.has(req.method)) {
        return next();
    }

    const path = req.originalUrl.split('?')[0];
    if (SELF_AUDITED_PATHS.some((selfAudited) => path.startsWith(`/api${selfAudited}`))) {
        return next();
    }

    res.on('finish', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) return;

        const user = (req as any).user as { id?: number; role?: string } | undefined;
        const { entity, entityId } = parseEntity(req.originalUrl);

        void recordAudit({
            actorId: user?.id ?? null,
            actorRole: user?.role ?? null,
            action: `${req.method} ${entity}`,
            entity,
            entityId,
            metadata: {
                path: req.originalUrl,
                statusCode: res.statusCode,
                // ไม่เก็บ body เพราะอาจมีข้อมูลส่วนบุคคล/รหัสผ่าน
            },
            ip: req.ip,
            userAgent: req.get('user-agent') ?? undefined,
        });
    });

    next();
};
