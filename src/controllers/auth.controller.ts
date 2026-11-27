import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import { validateEmail, validatePassword, validateRequired } from '../utils/validation';
import {
    issueTokenPair,
    rotateRefreshToken,
    revokeRefreshToken,
    revokeAllUserTokens,
} from '../lib/tokens';
import { recordAudit } from '../lib/audit';

export const login = async (req: Request, res: Response) => {
    const { email, password } = req.body;

    try {
        // Validation
        const validationErrors = validateRequired({ email, password }, ['email', 'password']);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Validation failed',
                code: 'VALIDATION_ERROR',
                errors: validationErrors
            });
        }

        if (!validateEmail(email)) {
            return res.status(400).json({
                message: 'Invalid email format',
                code: 'INVALID_EMAIL'
            });
        }

        const user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
            logger.warn('Login attempt with invalid email', { email });
            return res.status(401).json({
                message: 'Invalid credentials',
                code: 'INVALID_CREDENTIALS'
            });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            logger.warn('Login attempt with invalid password', { email, userId: user.id });
            return res.status(401).json({
                message: 'Invalid credentials',
                code: 'INVALID_CREDENTIALS'
            });
        }

        // Restrict login to only HR_ADMIN role for web platform
        // EMPLOYEE and MANAGER roles should use mobile app only
        const isMobileLogin = req.body.platform === 'mobile';

        if (!isMobileLogin && !['HR_ADMIN', 'CEO', 'MANAGER'].includes(user.role)) {
            logger.warn('Login attempt by restricted role (web platform restricted)', {
                email,
                userId: user.id,
                role: user.role
            });
            return res.status(403).json({
                message: 'Access denied. Only HR Admin, CEO, and Managers can access the web platform. Please use the mobile app.',
                code: 'ACCESS_DENIED'
            });
        }

        const pair = await issueTokenPair(user, {
            ip: req.ip,
            userAgent: req.get('user-agent') ?? undefined,
        });

        // Return user info sans password
        const { password: _, ...userInfo } = user;

        void recordAudit({
            actorId: user.id,
            actorRole: user.role,
            action: 'auth.login',
            entity: 'user',
            entityId: String(user.id),
            metadata: { platform: isMobileLogin ? 'mobile' : 'web' },
            ip: req.ip,
            userAgent: req.get('user-agent') ?? undefined,
        });

        logger.info('User logged in successfully', { userId: user.id, email: user.email });

        res.json({
            // คงชื่อ token เดิมไว้ให้ client ที่ยังไม่รองรับ refresh ใช้ได้
            token: pair.accessToken,
            refreshToken: pair.refreshToken,
            expiresIn: pair.accessTokenExpiresIn,
            user: userInfo,
        });
    } catch (error: any) {
        logger.error('Login error:', {
            error: error.message,
            stack: error.stack,
            email
        });
        res.status(500).json({
            message: 'Login failed',
            code: 'SERVER_ERROR'
        });
    }
};

export const getMe = async (req: AuthRequest, res: Response) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            include: {
                departmentRef: {
                    select: {
                        id: true,
                        name: true,
                        nameTh: true
                    }
                }
            }
        });

        if (!user) {
            logger.warn('User not found in getMe', { userId: req.user.id });
            return res.status(404).json({
                message: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        }

        // Get company name from company table
        const company = await prisma.company.findFirst({
            select: {
                companyName: true
            }
        });

        const companyName = company?.companyName || process.env.COMPANY_NAME || 'Company';

        const { password: _, ...userInfo } = user;

        // Format response with additional info
        const response = {
            ...userInfo,
            department: userInfo.departmentRef ? {
                id: userInfo.departmentRef.id,
                name: userInfo.departmentRef.name,
                nameTh: userInfo.departmentRef.nameTh
            } : null,
            // Position is a string, so we return it directly or as an object if needed by frontend
            // If the frontend expects an object { id, name }, we can't provide it fully from a string
            // But checking the frontend usage, it might just display the name.
            // For now, let's keep it compatible with what we have.
            position: userInfo.position ? {
                id: 0, // Dummy ID since we don't have it linked
                name: userInfo.position,
                nameTh: userInfo.position
            } : null,
            companyName: companyName,
            profileImage: userInfo.profileImage ? `http://localhost:5001${userInfo.profileImage}` : null
        };

        res.json(response);
    } catch (error: any) {
        logger.error('GetMe error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Server error',
            code: 'SERVER_ERROR'
        });
    }
};

// Invite user by email
export const inviteUser = async (req: AuthRequest, res: Response) => {
    try {
        const { email } = req.body;

        // Validation
        const validationErrors = validateRequired({ email }, ['email']);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Validation failed',
                code: 'VALIDATION_ERROR',
                errors: validationErrors
            });
        }

        if (!validateEmail(email)) {
            return res.status(400).json({
                message: 'Invalid email format',
                code: 'INVALID_EMAIL'
            });
        }

        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email }
        });

        if (existingUser) {
            logger.warn('Invite attempt for existing user', { email, invitedBy: req.user.id });
            return res.status(400).json({
                message: 'User with this email already exists',
                code: 'USER_ALREADY_EXISTS'
            });
        }

        // Check if there's a pending invitation
        const existingInvitation = await prisma.invitation.findFirst({
            where: {
                email,
                status: 'PENDING',
                expiresAt: { gt: new Date() }
            }
        });

        if (existingInvitation) {
            logger.warn('Invite attempt for already invited email', { email, invitedBy: req.user.id });
            return res.status(400).json({
                message: 'Invitation already sent to this email',
                code: 'INVITATION_ALREADY_SENT'
            });
        }

        // Generate invitation token (still needed for database, but not used in flow)
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30); // Expires in 30 days

        // Create invitation
        const invitation = await prisma.invitation.create({
            data: {
                email,
                token,
                invitedBy: req.user.id,
                expiresAt
            }
        });

        logger.info('Invitation created successfully', {
            email,
            invitedBy: req.user.id,
            invitationId: invitation.id
        });

        // TODO: Send email notification (no link needed, just notify them to use the app)
        res.json({
            success: true,
            message: 'Invitation created successfully. User can now register using this email.',
            expiresAt: invitation.expiresAt
        });
    } catch (error: any) {
        logger.error('Invite error:', {
            error: error.message,
            stack: error.stack,
            email: req.body.email,
            invitedBy: req.user?.id
        });
        res.status(500).json({
            message: 'Failed to send invitation',
            code: 'SERVER_ERROR'
        });
    }
};

// Verify invitation by email
export const verifyInviteEmail = async (req: Request, res: Response) => {
    try {
        const { email } = req.body;

        // Validation
        const validationErrors = validateRequired({ email }, ['email']);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Email is required',
                code: 'VALIDATION_ERROR',
                errors: validationErrors
            });
        }

        if (!validateEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email format',
                code: 'INVALID_EMAIL'
            });
        }

        // Normalize email (lowercase, trim)
        const normalizedEmail = email.trim().toLowerCase();

        logger.debug('Verifying invitation', { email: normalizedEmail });

        const invitation = await prisma.invitation.findFirst({
            where: {
                email: normalizedEmail,
                status: 'PENDING',
                expiresAt: { gt: new Date() }
            },
            include: {
                invitedByUser: {
                    select: {
                        firstName: true,
                        lastName: true,
                        email: true
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        if (!invitation) {
            logger.warn('Invitation not found', { email: normalizedEmail });
            return res.status(404).json({
                success: false,
                message: 'ไม่พบคำเชิญสำหรับอีเมลนี้ หรือคำเชิญหมดอายุแล้ว กรุณาติดต่อ HR',
                code: 'INVITATION_NOT_FOUND'
            });
        }

        if (invitation.status !== 'PENDING') {
            logger.warn('Invitation already used', { email: normalizedEmail, status: invitation.status });
            return res.status(400).json({
                success: false,
                message: 'คำเชิญนี้ถูกใช้งานแล้ว',
                code: 'INVITATION_ALREADY_USED'
            });
        }

        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email: invitation.email }
        });

        if (existingUser) {
            logger.warn('User already exists for invitation', { email: normalizedEmail });
            return res.status(400).json({
                success: false,
                message: 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ',
                code: 'USER_ALREADY_EXISTS'
            });
        }

        logger.info('Invitation verified successfully', { email: normalizedEmail, invitationId: invitation.id });

        res.json({
            success: true,
            email: invitation.email,
            invitedBy: invitation.invitedByUser,
            expiresAt: invitation.expiresAt
        });
    } catch (error: any) {
        logger.error('Verify invite error:', {
            error: error.message,
            stack: error.stack,
            email: req.body.email
        });
        res.status(500).json({
            message: 'Failed to verify invitation',
            code: 'SERVER_ERROR'
        });
    }
};

// Complete invitation registration
export const completeInvite = async (req: Request, res: Response) => {
    try {
        const { email, password, firstName, lastName, firstNameTh, lastNameTh, phone } = req.body;

        // Validation
        const validationErrors = validateRequired(
            { email, password, firstName, lastName },
            ['email', 'password', 'firstName', 'lastName']
        );
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Missing required fields',
                code: 'VALIDATION_ERROR',
                errors: validationErrors
            });
        }

        if (!validateEmail(email)) {
            return res.status(400).json({
                message: 'Invalid email format',
                code: 'INVALID_EMAIL'
            });
        }

        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                message: passwordValidation.message || 'Password validation failed',
                code: 'INVALID_PASSWORD'
            });
        }

        // Verify invitation by email
        const invitation = await prisma.invitation.findFirst({
            where: {
                email,
                status: 'PENDING',
                expiresAt: { gt: new Date() }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        if (!invitation) {
            logger.warn('Invitation not found for completion', { email });
            return res.status(404).json({
                success: false,
                message: 'ไม่พบคำเชิญสำหรับอีเมลนี้ หรือคำเชิญหมดอายุแล้ว กรุณาติดต่อ HR',
                code: 'INVITATION_NOT_FOUND'
            });
        }

        if (invitation.status !== 'PENDING') {
            logger.warn('Invitation already used for completion', { email, status: invitation.status });
            return res.status(400).json({
                success: false,
                message: 'คำเชิญนี้ถูกใช้งานแล้ว',
                code: 'INVITATION_ALREADY_USED'
            });
        }

        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email }
        });

        if (existingUser) {
            logger.warn('User already exists during invite completion', { email });
            return res.status(400).json({
                success: false,
                message: 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ',
                code: 'USER_ALREADY_EXISTS'
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Generate employee ID
        const lastUser = await prisma.user.findFirst({
            orderBy: { id: 'desc' }
        });
        const employeeId = `EMP-${String((lastUser?.id || 0) + 1).padStart(3, '0')}`;

        // Create user
        const user = await prisma.user.create({
            data: {
                email: invitation.email,
                password: hashedPassword,
                firstName,
                lastName,
                firstNameTh: firstNameTh || null,
                lastNameTh: lastNameTh || null,
                phone: phone || null,
                employeeId,
                role: 'EMPLOYEE'
            },
            select: {
                id: true,
                employeeId: true,
                email: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                role: true,
                phone: true,
                createdAt: true
            }
        });

        // Mark invitation as accepted
        await prisma.invitation.update({
            where: { id: invitation.id },
            data: {
                status: 'ACCEPTED',
                acceptedAt: new Date()
            }
        });

        // Generate JWT token
        const jwtToken = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '30d' }
        );

        logger.info('User registration completed via invitation', {
            userId: user.id,
            email: user.email,
            invitationId: invitation.id
        });

        res.json({
            success: true,
            user,
            token: jwtToken,
            message: 'Registration completed successfully'
        });
    } catch (error: any) {
        logger.error('Complete invite error:', {
            error: error.message,
            stack: error.stack,
            email: req.body.email
        });
        res.status(500).json({
            message: 'Failed to complete registration',
            code: 'SERVER_ERROR'
        });
    }
};

// Request password reset
export const requestPasswordReset = async (req: Request, res: Response) => {
    try {
        const { email } = req.body;

        // Validation
        const validationErrors = validateRequired({ email }, ['email']);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Email is required',
                code: 'VALIDATION_ERROR',
                errors: validationErrors
            });
        }

        if (!validateEmail(email)) {
            return res.status(400).json({
                message: 'Invalid email format',
                code: 'INVALID_EMAIL'
            });
        }

        const user = await prisma.user.findUnique({
            where: { email }
        });

        // Don't reveal if user exists or not (security best practice)
        if (!user) {
            // Still return success to prevent email enumeration
            return res.json({
                success: true,
                message: 'If the email exists, a password reset link has been sent.'
            });
        }

        // Generate reset token
        const resetToken = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1); // Expires in 1 hour

        // Store reset token in database (you might want to create a PasswordReset model)
        // For now, we'll use a simple approach with environment variable or in-memory storage
        // In production, use a proper PasswordReset table

        // TODO: Create PasswordReset model and store token
        // For now, we'll return the token (in production, send via email)

        const resetLink = `${process.env.MOBILE_APP_URL || 'hrmobile://reset-password'}/${resetToken}`;

        logger.info('Password reset requested', { email, userId: user.id });

        // TODO: Send email with reset link
        res.json({
            success: true,
            message: 'Password reset link has been sent to your email.',
            resetToken, // Remove in production, only for testing
            resetLink
        });
    } catch (error: any) {
        logger.error('Request password reset error:', {
            error: error.message,
            stack: error.stack,
            email: req.body.email
        });
        res.status(500).json({
            message: 'Failed to process password reset request',
            code: 'SERVER_ERROR'
        });
    }
};

// Reset password with token
export const resetPassword = async (req: Request, res: Response) => {
    try {
        const { email, token, newPassword } = req.body;

        // Validation
        const validationErrors = validateRequired(
            { email, token, newPassword },
            ['email', 'token', 'newPassword']
        );
        if (validationErrors.length > 0) {
            return res.status(400).json({
                message: 'Email, token, and new password are required',
                code: 'VALIDATION_ERROR',
                errors: validationErrors
            });
        }

        if (!validateEmail(email)) {
            return res.status(400).json({
                message: 'Invalid email format',
                code: 'INVALID_EMAIL'
            });
        }

        const passwordValidation = validatePassword(newPassword);
        if (!passwordValidation.valid) {
            return res.status(400).json({
                message: passwordValidation.message || 'Password validation failed',
                code: 'INVALID_PASSWORD'
            });
        }

        // Verify user exists
        const user = await prisma.user.findUnique({
            where: { email }
        });

        if (!user) {
            logger.warn('Password reset attempt for non-existent user', { email });
            return res.status(404).json({
                message: 'User not found',
                code: 'USER_NOT_FOUND'
            });
        }

        // TODO: Verify reset token from database
        // For now, we'll just update the password
        // In production, verify token from PasswordReset table

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword }
        });

        logger.info('Password reset successfully', { userId: user.id, email });

        res.json({
            success: true,
            message: 'Password has been reset successfully'
        });
    } catch (error: any) {
        logger.error('Reset password error:', {
            error: error.message,
            stack: error.stack,
            email: req.body.email
        });
        res.status(500).json({
            message: 'Failed to reset password',
            code: 'SERVER_ERROR'
        });
    }
};

// ============================================
// Session management (refresh / logout)
// ============================================

const REFRESH_ERROR_STATUS: Record<string, number> = {
    INVALID_REFRESH_TOKEN: 401,
    REFRESH_TOKEN_REUSED: 401,
    REFRESH_TOKEN_EXPIRED: 401,
    USER_NOT_FOUND: 401,
};

export const refresh = async (req: Request, res: Response) => {
    const { refreshToken } = req.body ?? {};

    if (!refreshToken || typeof refreshToken !== 'string') {
        return res.status(400).json({
            message: 'refreshToken is required',
            code: 'VALIDATION_ERROR',
        });
    }

    try {
        const { pair, userId } = await rotateRefreshToken(refreshToken, {
            ip: req.ip,
            userAgent: req.get('user-agent') ?? undefined,
        });

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                employeeId: true,
                email: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                role: true,
                department: true,
                position: true,
                profileImage: true,
                phone: true,
            },
        });

        res.json({
            token: pair.accessToken,
            refreshToken: pair.refreshToken,
            expiresIn: pair.accessTokenExpiresIn,
            user,
        });
    } catch (error: any) {
        const status = REFRESH_ERROR_STATUS[error.code] ?? 401;
        logger.warn('Refresh token failed', { code: error.code, ip: req.ip });
        res.status(status).json({
            message: status === 401 ? 'Session expired, please sign in again' : error.message,
            code: error.code || 'REFRESH_FAILED',
        });
    }
};

export const logout = async (req: AuthRequest, res: Response) => {
    const { refreshToken } = req.body ?? {};

    try {
        if (typeof refreshToken === 'string' && refreshToken.length > 0) {
            await revokeRefreshToken(refreshToken);
        } else if (req.user?.id) {
            await revokeAllUserTokens(req.user.id);
        }

        if (req.user?.id) {
            void recordAudit({
                actorId: req.user.id,
                actorRole: req.user.role,
                action: 'auth.logout',
                entity: 'user',
                entityId: String(req.user.id),
                ip: req.ip,
                userAgent: req.get('user-agent') ?? undefined,
            });
        }

        res.json({ success: true });
    } catch (error: any) {
        logger.error('Logout error:', { error: error.message, userId: req.user?.id });
        // logout ???????????????????? client
        res.json({ success: true });
    }
};
