import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import { generatePayslipPDF } from '../utils/pdfGenerator';
import path from 'path';
import fs from 'fs';

export const getMyPayroll = async (req: AuthRequest, res: Response) => {
    try {
        const payrolls = await prisma.payroll.findMany({
            where: { userId: req.user.id },
            orderBy: { generatedAt: 'desc' }
        });
        res.json(payrolls);
    } catch (error: any) {
        logger.error('Get my payroll error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user.id
        });
        res.status(500).json({
            message: 'Error fetching payroll',
            code: 'SERVER_ERROR'
        });
    }
};

export const uploadPayroll = async (req: AuthRequest, res: Response) => {
    const { userId, period, month, year, type } = req.body;
    const file = req.file;

    if (!file) {
        return res.status(400).json({ message: 'No file uploaded' });
    }

    try {
        const payroll = await prisma.payroll.create({
            data: {
                userId: Number(userId),
                period,
                month: Number(month),
                year: Number(year),
                fileName: file.originalname,
                fileUrl: `/uploads/documents/${file.filename}`, // Relative path
                documentType: type || 'PAYSLIP'
            }
        });

        res.json(payroll);
    } catch (error: any) {
        logger.error('Upload payroll error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Upload failed',
            code: 'SERVER_ERROR'
        });
    }
};

export const getAllPayrolls = async (req: AuthRequest, res: Response) => {
    try {
        const payrolls = await prisma.payroll.findMany({
            include: { user: { select: { firstName: true, lastName: true, firstNameTh: true, lastNameTh: true, employeeId: true } } },
            orderBy: { generatedAt: 'desc' }
        });
        res.json(payrolls);
    } catch (error: any) {
        logger.error('Get all payrolls error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching all payrolls',
            code: 'SERVER_ERROR'
        });
    }
};

export const downloadPayroll = async (req: AuthRequest, res: Response) => {
    try {
        const id = parseInt(req.params.id);

        // Use authenticated user from middleware (req.user)
        // Support token from query parameter only as fallback for mobile app
        let user = req.user;
        if (!user && req.query.token) {
            try {
                const jwt = require('jsonwebtoken');
                const token = req.query.token as string;
                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
                // Get user from database
                user = await prisma.user.findUnique({
                    where: { id: decoded.userId }
                });
                if (!user) {
                    return res.status(401).json({ message: 'Invalid token' });
                }
            } catch (tokenError) {
                return res.status(401).json({ message: 'Invalid token' });
            }
        }

        // If no user from middleware and no valid token in query, return error
        if (!user) {
            return res.status(401).json({ message: 'Authentication required' });
        }

        const payroll = await prisma.payroll.findUnique({
            where: { id }
        });

        if (!payroll) {
            return res.status(404).json({ message: 'Payroll not found' });
        }

        // Check if user has permission (own payroll or HR_ADMIN/CEO)
        if (payroll.userId !== user.id && user.role !== 'HR_ADMIN' && user.role !== 'CEO') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const path = require('path');
        const fs = require('fs');

        // Handle both absolute and relative paths
        let filePath: string;
        if (payroll.fileUrl.startsWith('/uploads/')) {
            // Relative path: /uploads/documents/filename
            filePath = path.join(__dirname, '../../', payroll.fileUrl);
        } else {
            // Already absolute or just filename
            filePath = path.join(__dirname, '../../uploads/documents', payroll.fileUrl);
        }

        if (!fs.existsSync(filePath)) {
            logger.warn('Payroll file not found:', { filePath, fileUrl: payroll.fileUrl });
            return res.status(404).json({ message: 'File not found' });
        }

        // Set proper headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(payroll.fileName)}"`);
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Credentials', 'true');

        res.download(filePath, payroll.fileName);
    } catch (error: any) {
        logger.error('Download payroll error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error downloading payroll',
            code: 'SERVER_ERROR'
        });
    }
};

// Delete a payroll
export const deletePayroll = async (req: AuthRequest, res: Response) => {
    const id = parseInt(req.params.id);
    try {
        // Only HR_ADMIN or CEO can delete payrolls
        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const payroll = await prisma.payroll.findUnique({
            where: { id }
        });

        if (!payroll) {
            return res.status(404).json({ message: 'Payroll not found' });
        }

        // Delete the file if it exists
        if (payroll.fileUrl) {
            try {
                let filePath: string;
                if (payroll.fileUrl.startsWith('/uploads/')) {
                    filePath = path.join(__dirname, '../../', payroll.fileUrl);
                } else {
                    filePath = path.join(__dirname, '../../uploads/documents', payroll.fileUrl);
                }

                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } catch (fileError) {
                logger.warn('Failed to delete payroll file:', { filePath: payroll.fileUrl, error: fileError });
                // Continue with database deletion even if file deletion fails
            }
        }

        // Delete related notifications before deleting payroll
        // Check for notifications with relatedId matching the payroll ID
        // Delete notifications that reference this payroll (by relatedId)
        await prisma.notification.deleteMany({
            where: {
                AND: [
                    {
                        OR: [
                            { relatedId: id.toString() },
                            { relatedId: String(id) }
                        ]
                    },
                    {
                        OR: [
                            { type: 'info' },
                            { message: { contains: 'สลิปเงินเดือน' } }
                        ]
                    }
                ]
            }
        });

        // Delete from database
        await prisma.payroll.delete({
            where: { id }
        });

        logger.info('Payroll deleted successfully', { payrollId: id, deletedBy: req.user.id });
        res.json({ message: 'Payroll deleted successfully' });
    } catch (error: any) {
        logger.error('Delete payroll error:', {
            error: error.message,
            stack: error.stack,
            payrollId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error deleting payroll',
            code: 'SERVER_ERROR'
        });
    }
};

// Send payslip to employee (mark as sent and create notification)
export const sendPayslip = async (req: AuthRequest, res: Response) => {
    const id = parseInt(req.params.id);
    try {
        // Only HR_ADMIN or CEO can send payslips
        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const payroll = await prisma.payroll.findUnique({
            where: { id },
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        email: true
                    }
                }
            }
        });

        if (!payroll) {
            return res.status(404).json({ message: 'Payroll not found' });
        }

        // Update generatedAt to 8 days ago to move it from pending to sent
        const eightDaysAgo = new Date();
        eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);

        const updated = await prisma.payroll.update({
            where: { id },
            data: {
                generatedAt: eightDaysAgo
            }
        });

        // Create notification for the employee
        const employeeName = payroll.user.firstNameTh && payroll.user.lastNameTh
            ? `${payroll.user.firstNameTh} ${payroll.user.lastNameTh}`
            : `${payroll.user.firstName} ${payroll.user.lastName}`;

        const monthNames = [
            'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
            'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
        ];
        const periodText = `${monthNames[payroll.month - 1]} ${payroll.year}`;

        // Create notification for the employee
        try {
            const notification = await prisma.notification.create({
                data: {
                    userId: payroll.userId,
                    type: 'info',
                    title: 'สลิปเงินเดือนพร้อมดาวน์โหลด',
                    message: `สลิปเงินเดือนสำหรับ${periodText} พร้อมให้ดาวน์โหลดแล้ว`,
                    relatedId: id.toString()
                }
            });
            logger.info('Notification created successfully', {
                notificationId: notification.id,
                userId: payroll.userId,
                payrollId: id
            });
        } catch (notifError: any) {
            logger.error('Failed to create notification', {
                error: notifError.message,
                userId: payroll.userId,
                payrollId: id
            });
            // Continue even if notification creation fails
        }

        logger.info('Payslip sent successfully', {
            payrollId: id,
            userId: payroll.userId,
            sentBy: req.user.id
        });

        res.json({
            message: 'Payslip sent successfully',
            payroll: updated
        });
    } catch (error: any) {
        logger.error('Send payslip error:', {
            error: error.message,
            stack: error.stack,
            payrollId: id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error sending payslip',
            code: 'SERVER_ERROR'
        });
    }
};

// Send bulk payslips
export const sendBulkPayslips = async (req: AuthRequest, res: Response) => {
    try {
        // Only HR_ADMIN or CEO can send payslips
        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const { payslipIds } = req.body;

        if (!payslipIds || !Array.isArray(payslipIds) || payslipIds.length === 0) {
            return res.status(400).json({ message: 'Payslip IDs array is required' });
        }

        const eightDaysAgo = new Date();
        eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);

        const monthNames = [
            'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
            'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
        ];

        const results = [];
        const errors = [];

        for (const payslipId of payslipIds) {
            try {
                const payroll = await prisma.payroll.findUnique({
                    where: { id: Number(payslipId) },
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                firstNameTh: true,
                                lastNameTh: true
                            }
                        }
                    }
                });

                if (!payroll) {
                    errors.push({ payslipId, error: 'Payroll not found' });
                    continue;
                }

                // Update generatedAt
                await prisma.payroll.update({
                    where: { id: Number(payslipId) },
                    data: {
                        generatedAt: eightDaysAgo
                    }
                });

                // Create notification
                const periodText = `${monthNames[payroll.month - 1]} ${payroll.year}`;
                try {
                    const notification = await prisma.notification.create({
                        data: {
                            userId: payroll.userId,
                            type: 'info',
                            title: 'สลิปเงินเดือนพร้อมดาวน์โหลด',
                            message: `สลิปเงินเดือนสำหรับ${periodText} พร้อมให้ดาวน์โหลดแล้ว`,
                            relatedId: payslipId.toString()
                        }
                    });
                    logger.info('Bulk notification created successfully', {
                        notificationId: notification.id,
                        userId: payroll.userId,
                        payslipId: Number(payslipId)
                    });
                } catch (notifError: any) {
                    logger.error('Failed to create bulk notification', {
                        error: notifError.message,
                        userId: payroll.userId,
                        payslipId: Number(payslipId)
                    });
                    // Continue even if notification creation fails
                }

                results.push({
                    payslipId,
                    userId: payroll.userId,
                    employeeName: payroll.user.firstNameTh && payroll.user.lastNameTh
                        ? `${payroll.user.firstNameTh} ${payroll.user.lastNameTh}`
                        : `${payroll.user.firstName} ${payroll.user.lastName}`
                });
            } catch (error: any) {
                errors.push({ payslipId, error: error.message });
            }
        }

        res.json({
            message: `Sent ${results.length} payslips`,
            success: results.length,
            failed: errors.length,
            results,
            errors
        });
    } catch (error: any) {
        logger.error('Send bulk payslips error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error sending bulk payslips',
            code: 'SERVER_ERROR'
        });
    }
};

// Generate payslip PDF from payroll record
export const generatePayslip = async (req: AuthRequest, res: Response) => {
    try {
        const { recordId } = req.body;

        if (!recordId) {
            return res.status(400).json({ message: 'Record ID is required' });
        }

        // Get payroll record with user info
        const record = await prisma.payrollRecord.findUnique({
            where: { id: Number(recordId) },
            include: {
                user: {
                    select: {
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        employeeId: true,
                        department: true,
                        position: true
                    }
                }
            }
        });

        if (!record) {
            return res.status(404).json({ message: 'Payroll record not found' });
        }

        // Check permission
        if (record.userId !== req.user.id && req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Get company info if available
        const company = await prisma.company.findFirst();

        // Parse period (format: "2024-01" or "YYYY-MM")
        const periodParts = record.period.split('-');
        let month = new Date().getMonth() + 1;
        let year = new Date().getFullYear();

        if (periodParts.length >= 2) {
            const firstPart = parseInt(periodParts[0]);
            const secondPart = parseInt(periodParts[1]);

            // If first part is 4 digits, it's year
            if (firstPart > 1000) {
                year = firstPart;
                month = secondPart || month;
            } else {
                // Otherwise assume format is YYYY-MM
                year = firstPart || year;
                month = secondPart || month;
            }
        }

        // Prepare data for PDF
        const payslipData = {
            employeeName: `${record.user.firstName} ${record.user.lastName}`,
            employeeNameTh: record.user.firstNameTh && record.user.lastNameTh
                ? `${record.user.firstNameTh} ${record.user.lastNameTh}`
                : '',
            employeeId: record.user.employeeId || `user-${record.userId}`,
            department: record.user.department || undefined,
            position: record.user.position || undefined,
            period: record.period,
            month,
            year,
            baseSalary: record.baseSalary,
            allowances: record.allowances,
            deductions: record.deductions,
            overtime: record.overtime,
            bonus: record.bonus,
            netSalary: record.netSalary,
            companyName: company?.companyName || undefined,
            companyAddress: company?.taxPayerContact || undefined,
            taxId: company?.taxIdNumber || undefined
        };

        // Ensure uploads/documents directory exists
        const documentsDir = path.join(__dirname, '../../uploads/documents');
        if (!fs.existsSync(documentsDir)) {
            fs.mkdirSync(documentsDir, { recursive: true });
        }

        // Generate unique filename
        const timestamp = Date.now();
        const employeeId = record.user.employeeId || `user-${record.userId}`;
        const filename = `payslip-${employeeId}-${record.period}-${timestamp}.pdf`;
        const outputPath = path.join(documentsDir, filename);

        // Generate PDF
        await generatePayslipPDF(payslipData, outputPath);

        // Save to database
        const payroll = await prisma.payroll.create({
            data: {
                userId: record.userId,
                period: record.period,
                month: payslipData.month,
                year: payslipData.year,
                fileName: filename,
                fileUrl: `/uploads/documents/${filename}`,
                documentType: 'PAYSLIP'
            }
        });

        res.json({
            message: 'Payslip generated successfully',
            payroll,
            downloadUrl: `/api/payroll/${payroll.id}/download`
        });
    } catch (error: any) {
        logger.error('Generate payslip error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error generating payslip',
            code: 'SERVER_ERROR',
            error: error.message
        });
    }
};

// Generate payslips for multiple employees
export const generateBulkPayslips = async (req: AuthRequest, res: Response) => {
    try {
        const { recordIds, period } = req.body;

        if (!recordIds || !Array.isArray(recordIds) || recordIds.length === 0) {
            return res.status(400).json({ message: 'Record IDs array is required' });
        }

        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Only HR_ADMIN or CEO can generate bulk payslips' });
        }

        const results = [];
        const errors = [];

        // Get company info
        const company = await prisma.company.findFirst();

        for (const recordId of recordIds) {
            try {
                const record = await prisma.payrollRecord.findUnique({
                    where: { id: Number(recordId) },
                    include: {
                        user: {
                            select: {
                                firstName: true,
                                lastName: true,
                                firstNameTh: true,
                                lastNameTh: true,
                                employeeId: true,
                                department: true,
                                position: true
                            }
                        }
                    }
                });

                if (!record) {
                    errors.push({ recordId, error: 'Record not found' });
                    continue;
                }

                // Check if period matches if specified
                if (period && record.period !== period) {
                    errors.push({ recordId, error: 'Period mismatch' });
                    continue;
                }

                // Parse period
                const periodParts = record.period.split('-');
                let month = new Date().getMonth() + 1;
                let year = new Date().getFullYear();

                if (periodParts.length >= 2) {
                    const firstPart = parseInt(periodParts[0]);
                    const secondPart = parseInt(periodParts[1]);

                    if (firstPart > 1000) {
                        year = firstPart;
                        month = secondPart || month;
                    } else {
                        year = firstPart || year;
                        month = secondPart || month;
                    }
                }

                // Prepare data
                const payslipData = {
                    employeeName: `${record.user.firstName} ${record.user.lastName}`,
                    employeeNameTh: record.user.firstNameTh && record.user.lastNameTh
                        ? `${record.user.firstNameTh} ${record.user.lastNameTh}`
                        : '',
                    employeeId: record.user.employeeId || `user-${record.userId}`,
                    department: record.user.department || undefined,
                    position: record.user.position || undefined,
                    period: record.period,
                    month,
                    year,
                    baseSalary: record.baseSalary,
                    allowances: record.allowances,
                    deductions: record.deductions,
                    overtime: record.overtime,
                    bonus: record.bonus,
                    netSalary: record.netSalary,
                    companyName: company?.companyName || undefined,
                    companyAddress: company?.taxPayerContact || undefined,
                    taxId: company?.taxIdNumber || undefined
                };

                // Ensure uploads/documents directory exists
                const documentsDir = path.join(__dirname, '../../uploads/documents');
                if (!fs.existsSync(documentsDir)) {
                    fs.mkdirSync(documentsDir, { recursive: true });
                }

                // Generate PDF
                const timestamp = Date.now();
                const employeeId = record.user.employeeId || `user-${record.userId}`;
                const filename = `payslip-${employeeId}-${record.period}-${timestamp}.pdf`;
                const outputPath = path.join(documentsDir, filename);

                await generatePayslipPDF(payslipData, outputPath);

                // Save to database
                const payroll = await prisma.payroll.create({
                    data: {
                        userId: record.userId,
                        period: record.period,
                        month: payslipData.month,
                        year: payslipData.year,
                        fileName: filename,
                        fileUrl: `/uploads/documents/${filename}`,
                        documentType: 'PAYSLIP'
                    }
                });

                results.push({
                    recordId,
                    payrollId: payroll.id,
                    employeeId: record.user.employeeId || `user-${record.userId}`,
                    employeeName: payslipData.employeeNameTh || payslipData.employeeName
                });
            } catch (error: any) {
                errors.push({ recordId, error: error.message });
            }
        }

        res.json({
            message: `Generated ${results.length} payslips`,
            success: results.length,
            failed: errors.length,
            results,
            errors
        });
    } catch (error: any) {
        logger.error('Generate bulk payslips error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error generating bulk payslips',
            code: 'SERVER_ERROR'
        });
    }
};

// Export payroll data in bank transfer format (K-Cash, SCB, BBL)
export const exportBankFile = async (req: AuthRequest, res: Response) => {
    try {
        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const { format, period } = req.query;
        const bankFormat = (format as string || 'SCB').toUpperCase();

        if (!period) {
            return res.status(400).json({ message: 'Period is required (e.g., 2026-01)' });
        }

        // Get payroll records for the period
        const records = await prisma.payrollRecord.findMany({
            where: { period: period as string },
            include: {
                user: {
                    select: {
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        employeeId: true,
                        bankAccountNo: true,
                        bankName: true
                    }
                }
            }
        });

        if (records.length === 0) {
            return res.status(404).json({ message: 'No payroll records found for this period' });
        }

        // Get company info (currently unused, for future enhancements)
        // const company = await prisma.company.findFirst();

        let fileContent = '';
        let filename = '';
        const today = new Date();
        const dateStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;

        // Generate file based on bank format
        switch (bankFormat) {
            case 'SCB':
                // SCB Direct Credit format
                filename = `SCB_PAYROLL_${period}_${dateStr}.txt`;
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                
                for (const record of records) {
                    if (!record.user.bankAccountNo) continue;
                    const name = record.user.firstName + ' ' + record.user.lastName;
                    // Format: AccountNo|Amount|Name|Reference
                    fileContent += `${record.user.bankAccountNo}|${record.netSalary.toFixed(2)}|${name}|SALARY${period}\n`;
                }
                break;

            case 'KBANK':
            case 'KCASH':
                // K-Cash Connect format (CSV)
                filename = `KBANK_PAYROLL_${period}_${dateStr}.csv`;
                res.setHeader('Content-Type', 'text/csv; charset=utf-8');
                
                // Header
                fileContent = 'RecordType,AccountNo,Amount,ReceiverName,Reference\n';
                
                for (const record of records) {
                    if (!record.user.bankAccountNo) continue;
                    const name = record.user.firstName + ' ' + record.user.lastName;
                    fileContent += `D,${record.user.bankAccountNo},${record.netSalary.toFixed(2)},"${name}",SALARY${period}\n`;
                }
                break;

            case 'BBL':
                // Bangkok Bank format
                filename = `BBL_PAYROLL_${period}_${dateStr}.txt`;
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                
                for (const record of records) {
                    if (!record.user.bankAccountNo) continue;
                    const paddedAccount = record.user.bankAccountNo.padStart(10, '0');
                    const amount = Math.round(record.netSalary * 100).toString().padStart(15, '0');
                    fileContent += `${paddedAccount}${amount}\n`;
                }
                break;

            default:
                // Generic CSV format
                filename = `PAYROLL_${period}_${dateStr}.csv`;
                res.setHeader('Content-Type', 'text/csv; charset=utf-8');
                
                // Header
                fileContent = 'EmployeeID,Name,BankAccount,BankName,NetSalary\n';
                
                for (const record of records) {
                    const name = record.user.firstName + ' ' + record.user.lastName;
                    fileContent += `${record.user.employeeId || ''},"${name}",${record.user.bankAccountNo || ''},${record.user.bankName || ''},${record.netSalary.toFixed(2)}\n`;
                }
        }

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(fileContent);

        logger.info('Bank file exported', { format: bankFormat, period, recordCount: records.length, userId: req.user.id });

    } catch (error: any) {
        logger.error('Export bank file error:', { error: error.message, stack: error.stack });
        res.status(500).json({ message: 'Error exporting bank file', code: 'SERVER_ERROR' });
    }
};

// Export PND tax file
export const exportPND = async (req: AuthRequest, res: Response) => {
    try {
        if (req.user.role !== 'HR_ADMIN' && req.user.role !== 'CEO') {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const { year, month } = req.query;
        const targetYear = parseInt(year as string) || new Date().getFullYear();
        const targetMonth = month ? parseInt(month as string) : null;

        // Build period filter
        let periodFilter: any = {};
        if (targetMonth) {
            periodFilter = { period: `${targetYear}-${String(targetMonth).padStart(2, '0')}` };
        } else {
            periodFilter = { period: { startsWith: `${targetYear}` } };
        }

        // Get payroll records
        const records = await prisma.payrollRecord.findMany({
            where: periodFilter,
            include: {
                user: {
                    select: {
                        firstName: true,
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        citizenId: true,
                        employeeId: true,
                        address: true
                    }
                }
            }
        });

        if (records.length === 0) {
            return res.status(404).json({ message: 'No payroll records found' });
        }

        // Get company info
        const company = await prisma.company.findFirst();

        // Create PND CSV format
        const filename = `PND1_${targetYear}${targetMonth ? String(targetMonth).padStart(2, '0') : ''}.csv`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        // PND1 Header
        let fileContent = 'ลำดับ,เลขประจำตัวผู้เสียภาษี,คำนำหน้า,ชื่อ,นามสกุล,ที่อยู่,วันเดือนปีที่จ่าย,ประเภทเงินได้,เงินได้,ภาษีที่หัก\n';

        let index = 1;
        for (const record of records) {
            const name = record.user.firstNameTh || record.user.firstName;
            const surname = record.user.lastNameTh || record.user.lastName;
            const taxId = record.user.citizenId || '';
            const income = record.baseSalary;
            const taxWithheld = record.deductions * 0.1; // Simple 10% tax estimate

            fileContent += `${index},${taxId},"","${name}","${surname}","${record.user.address || ''}","${record.period}","40(1)",${income.toFixed(2)},${taxWithheld.toFixed(2)}\n`;
            index++;
        }

        res.send(fileContent);

        logger.info('PND file exported', { year: targetYear, month: targetMonth, recordCount: records.length, userId: req.user.id });

    } catch (error: any) {
        logger.error('Export PND error:', { error: error.message, stack: error.stack });
        res.status(500).json({ message: 'Error exporting PND file', code: 'SERVER_ERROR' });
    }
};
