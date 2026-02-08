import { Request, Response } from 'express';
import { PrismaClient, DocumentType, RequestStatus } from '@prisma/client';
import { AuthRequest } from '../middlewares/auth.middleware';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

// Ensure documents directory exists
const documentsDir = path.join(__dirname, '../../uploads/documents');
if (!fs.existsSync(documentsDir)) {
    fs.mkdirSync(documentsDir, { recursive: true });
}

// Helper function to generate certificate PDF
async function generateCertificatePDF(
    user: any,
    type: DocumentType,
    language: string,
    reason: string | null,
    company: any
): Promise<string> {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({
                size: 'A4',
                margins: { top: 50, bottom: 50, left: 50, right: 50 }
            });

            const filename = `doc-${Date.now()}-${Math.random().toString(36).substring(7)}.pdf`;
            const filePath = path.join(documentsDir, filename);
            const writeStream = fs.createWriteStream(filePath);

            doc.pipe(writeStream);

            // Register Thai font if available
            const thFontPath = path.join(__dirname, '../assets/fonts/THSarabunNew.ttf');
            const thFontBoldPath = path.join(__dirname, '../assets/fonts/THSarabunNew Bold.ttf');
            let hasThaiFont = false;
            
            if (fs.existsSync(thFontPath)) {
                doc.registerFont('ThaiFont', thFontPath);
                if (fs.existsSync(thFontBoldPath)) {
                    doc.registerFont('ThaiFontBold', thFontBoldPath);
                }
                hasThaiFont = true;
            }

            const isThai = language === 'TH' || language === 'th';
            const font = hasThaiFont ? 'ThaiFont' : 'Helvetica';
            const fontBold = hasThaiFont ? 'ThaiFontBold' : 'Helvetica-Bold';

            // Header
            doc.font(fontBold).fontSize(20);
            if (isThai) {
                doc.text(type === 'SALARY_CERTIFICATE' ? 'หนังสือรับรองเงินเดือน' : 'หนังสือรับรองการทำงาน', { align: 'center' });
            } else {
                doc.text(type === 'SALARY_CERTIFICATE' ? 'SALARY CERTIFICATE' : 'CERTIFICATE OF EMPLOYMENT', { align: 'center' });
            }
            doc.moveDown(2);

            // Date
            doc.font(font).fontSize(12);
            const currentDate = new Date();
            const dateStr = isThai 
                ? `วันที่ ${currentDate.getDate()} ${['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][currentDate.getMonth()]} พ.ศ. ${currentDate.getFullYear() + 543}`
                : `Date: ${currentDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`;
            doc.text(dateStr);
            doc.moveDown(2);

            // Greeting
            if (isThai) {
                doc.text('เรียน', { align: 'left' });
                doc.text('ผู้ที่เกี่ยวข้อง', { align: 'left' });
            } else {
                doc.text('To Whom It May Concern,', { align: 'left' });
            }
            doc.moveDown();

            // Body
            doc.font(font).fontSize(12);
            const employeeName = isThai && user.firstNameTh && user.lastNameTh
                ? `${user.firstNameTh} ${user.lastNameTh}`
                : `${user.firstName} ${user.lastName}`;
            const employeeId = user.employeeId || `EMP${String(user.id).padStart(3, '0')}`;
            const position = user.position || (isThai ? 'พนักงาน' : 'Employee');
            const department = user.department || (isThai ? 'ทั่วไป' : 'General');
            const startDate = user.startDate ? new Date(user.startDate) : new Date();
            const startDateStr = isThai
                ? `${startDate.getDate()} ${['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][startDate.getMonth()]} ${startDate.getFullYear() + 543}`
                : startDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

            if (isThai) {
                doc.text(`ด้วยบริษัท ${company?.companyNameTh || company?.companyName || 'ของเรา'} ขอรับรองว่า`, { align: 'left' });
                doc.moveDown(0.5);
                doc.text(`ชื่อ-นามสกุล: ${employeeName}`, { align: 'left' });
                doc.text(`รหัสพนักงาน: ${employeeId}`, { align: 'left' });
                doc.text(`ตำแหน่ง: ${position}`, { align: 'left' });
                doc.text(`แผนก: ${department}`, { align: 'left' });
                doc.text(`วันที่เริ่มงาน: ${startDateStr}`, { align: 'left' });
                if (type === 'SALARY_CERTIFICATE' && user.baseSalary) {
                    doc.text(`เงินเดือน: ${user.baseSalary.toLocaleString('th-TH')} บาท`, { align: 'left' });
                }
                doc.moveDown();
                if (reason) {
                    doc.text(`หนังสือรับรองฉบับนี้ออกให้เพื่อ: ${reason}`, { align: 'left' });
                } else {
                    doc.text('หนังสือรับรองฉบับนี้ออกให้เพื่อใช้ในการติดต่อราชการหรือสถาบันการเงิน', { align: 'left' });
                }
            } else {
                doc.text(`This is to certify that ${employeeName} (Employee ID: ${employeeId}) is an employee of our company.`, { align: 'left' });
                doc.moveDown(0.5);
                doc.text(`Position: ${position}`, { align: 'left' });
                doc.text(`Department: ${department}`, { align: 'left' });
                doc.text(`Start Date: ${startDateStr}`, { align: 'left' });
                if (type === 'SALARY_CERTIFICATE' && user.baseSalary) {
                    doc.text(`Salary: ${user.baseSalary.toLocaleString()} THB (Confidential)`, { align: 'left' });
                }
                doc.moveDown();
                if (reason) {
                    doc.text(`This certificate is issued for: ${reason}`, { align: 'left' });
                } else {
                    doc.text('This certificate is issued for official or financial institution purposes.', { align: 'left' });
                }
            }

            doc.moveDown(3);

            // Signature
            if (isThai) {
                doc.text('ขอแสดงความนับถือ', { align: 'left' });
            } else {
                doc.text('Sincerely,', { align: 'left' });
            }
            doc.moveDown(2);
            doc.font(fontBold).fontSize(12);
            doc.text(company?.companyNameTh || company?.companyName || 'Company Name', { align: 'left' });
            doc.moveDown(0.5);
            doc.font(font).fontSize(10);
            if (isThai) {
                doc.text('(ผู้มีอำนาจลงนาม)', { align: 'left' });
            } else {
                doc.text('(Authorized Signatory)', { align: 'left' });
            }

            doc.end();

            writeStream.on('finish', () => {
                resolve(`/uploads/documents/${filename}`);
            });

            writeStream.on('error', (error) => {
                reject(error);
            });
        } catch (error) {
            reject(error);
        }
    });
}

// Create Document Request
export const createDocumentRequest = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        const { type, language, reason } = req.body;

        if (!userId) return res.status(401).json({ message: 'Unauthorized' });

        if (!type || !language) {
            return res.status(400).json({ message: 'Type and language are required' });
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { departmentRef: true }
        });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Get company info
        const company = await prisma.company.findFirst();

        // Create request with PENDING status first
        const request = await prisma.documentRequest.create({
            data: {
                userId,
                type: type as DocumentType,
                language: language.toUpperCase(),
                reason,
                status: RequestStatus.PENDING,
                generatedPdfUrl: null
            }
        });

        // Generate PDF asynchronously
        generateCertificatePDF(user, type as DocumentType, language, reason, company)
            .then(async (pdfUrl) => {
                await prisma.documentRequest.update({
                    where: { id: request.id },
                    data: {
                        generatedPdfUrl: pdfUrl,
                        status: RequestStatus.COMPLETED
                    }
                });
            })
            .catch((error) => {
                console.error('PDF generation error:', error);
                prisma.documentRequest.update({
                    where: { id: request.id },
                    data: { status: RequestStatus.REJECTED }
                });
            });

        // Return immediately with request info
        res.status(201).json({
            ...request,
            user: {
                firstName: user.firstName,
                lastName: user.lastName,
                firstNameTh: user.firstNameTh,
                lastNameTh: user.lastNameTh,
                employeeId: user.employeeId
            }
        });

    } catch (error: any) {
        console.error('Create document request error:', error);
        res.status(500).json({ 
            message: 'Error creating document request',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get User's Requests
export const getMyRequests = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ message: 'Unauthorized' });

        const requests = await prisma.documentRequest.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            include: {
                user: {
                    select: {
                        id: true,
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

        res.json(requests);
    } catch (error: any) {
        console.error('Get my requests error:', error);
        res.status(500).json({ 
            message: 'Error fetching requests',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get All Requests (HR)
export const getAllRequests = async (req: AuthRequest, res: Response) => {
    try {
        const { status, type } = req.query;
        
        const whereClause: any = {};
        if (status) whereClause.status = status;
        if (type) whereClause.type = type;

        const requests = await prisma.documentRequest.findMany({
            where: whereClause,
            include: { 
                user: { 
                    select: { 
                        id: true,
                        firstName: true, 
                        lastName: true,
                        firstNameTh: true,
                        lastNameTh: true,
                        employeeId: true,
                        department: true,
                        position: true
                    } 
                } 
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(requests);
    } catch (error: any) {
        console.error('Get all requests error:', error);
        res.status(500).json({ 
            message: 'Error fetching requests',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get single request by ID
export const getRequestById = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user?.id;
        const role = req.user?.role;

        const request = await prisma.documentRequest.findUnique({
            where: { id: parseInt(id) },
            include: {
                user: {
                    select: {
                        id: true,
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

        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }

        // Check authorization
        if (role !== 'HR_ADMIN' && role !== 'CEO' && request.userId !== userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        res.json(request);
    } catch (error: any) {
        console.error('Get request by ID error:', error);
        res.status(500).json({ 
            message: 'Error fetching request',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Download document
export const downloadDocument = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user?.id;
        const role = req.user?.role;

        const request = await prisma.documentRequest.findUnique({
            where: { id: parseInt(id) }
        });

        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }

        // Check authorization
        if (role !== 'HR_ADMIN' && role !== 'CEO' && request.userId !== userId) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        if (!request.generatedPdfUrl) {
            return res.status(404).json({ message: 'Document not generated yet' });
        }

        // Remove leading slash and construct full path
        const filePath = path.join(__dirname, '../../', request.generatedPdfUrl.replace(/^\//, ''));

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'File not found' });
        }

        // Set headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="document-${request.id}.pdf"`);

        // Stream the file
        const fileStream = fs.createReadStream(filePath);
        fileStream.pipe(res);

    } catch (error: any) {
        console.error('Download document error:', error);
        res.status(500).json({ 
            message: 'Error downloading document',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Update request status (HR only)
export const updateRequestStatus = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const request = await prisma.documentRequest.update({
            where: { id: parseInt(id) },
            data: { status: status as RequestStatus },
            include: {
                user: {
                    select: {
                        id: true,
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

        res.json(request);
    } catch (error: any) {
        console.error('Update request status error:', error);
        res.status(500).json({ 
            message: 'Error updating request status',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};
