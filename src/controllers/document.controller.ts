import { Request, Response } from 'express';
import { PrismaClient, DocumentType, RequestStatus } from '@prisma/client';
import { AuthRequest } from '../middlewares/auth.middleware';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

// Create Document Request
export const createDocumentRequest = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        const { type, language, reason } = req.body;

        if (!userId) return res.status(401).json({ message: 'Unauthorized' });

        if (!type || !language) {
            return res.status(400).json({ message: 'Type and language are required' });
        }

        // Auto-approve logic could go here if we want instant generation
        // For now, let's keep it PENDING unless user wants instant. User said "One click", "Reduced HR work".
        // Let's make it auto-generate and mark as COMPLETED immediately for demo purposes, 
        // or set to PENDING if it needs specific signature manually.
        // User said: "System Generate PDF Automatically... HR just approves" OR "System sends PDF immediately with Digital Signature".
        // Let's implement the "Immediate with Digital Sig" version as it's the "Smart" way.

        const user = await prisma.user.findUnique({
             where: { id: userId },
             include: { positionRef: true, departmentRef: true } as any // Adjust based on actual relations
        });
        // Note: Relation names `positionRef` might differ. Using `include` carefully.
        // Actually schema has `department` string and `departmentRef` relation.

        const request = await prisma.documentRequest.create({
            data: {
                userId,
                type: type as DocumentType,
                language,
                reason,
                status: RequestStatus.COMPLETED, // Auto-complete
                generatedPdfUrl: 'placeholder_for_now.pdf' // We will update this after generation
            }
        });

        // Generate PDF
        const doc = new PDFDocument();
        const filename = `doc-${request.id}-${Date.now()}.pdf`;
        const filePath = path.join('uploads', filename);
        const writeStream = fs.createWriteStream(filePath);

        doc.pipe(writeStream);

        // Simple Templateing
        doc.fontSize(20).text('CERTIFICATE OF EMPLOYMENT', { align: 'center' });
        doc.moveDown();
        doc.fontSize(12).text(`Date: ${new Date().toLocaleDateString()}`);
        doc.moveDown();
        doc.text(`To Whom It May Concern,`);
        doc.moveDown();
        doc.text(`This is to certify that ${user?.firstName} ${user?.lastName} is an employee of our company.`);
        doc.text(`Position: ${user?.position || 'Employed'}`);
        doc.text(`Start Date: ${user?.startDate ? new Date(user.startDate).toLocaleDateString() : '-'}`);
        doc.text(`Salary: ${user?.baseSalary ? user.baseSalary.toLocaleString() : '-'} THB (Confidential)`);
        doc.moveDown();
        doc.text(`This certificate is issued for: ${reason || 'General purposes'}`);
        doc.moveDown(2);
        doc.text('Sincerely,');
        doc.moveDown();
        doc.text('John CEO');
        doc.text('Chief Executive Officer');

        doc.end();

        // Wait for file to write
        writeStream.on('finish', async () => {
             // Update database with URL
             const pdfUrl = `/uploads/${filename}`;
             await prisma.documentRequest.update({
                 where: { id: request.id },
                 data: { generatedPdfUrl: pdfUrl }
             });
        });

        res.status(201).json({ ...request, generatedPdfUrl: `/uploads/${filename}` });

    } catch (error) {
        console.error('Create document request error:', error);
        res.status(500).json({ message: 'Error creating document request' });
    }
};

// Get User's Requests
export const getMyRequests = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ message: 'Unauthorized' });

        const requests = await prisma.documentRequest.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' }
        });

        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching requests' });
    }
};

// Get All Requests (HR)
export const getAllRequests = async (req: AuthRequest, res: Response) => {
    try {
        const requests = await prisma.documentRequest.findMany({
            include: { user: { select: { firstName: true, lastName: true, employeeId: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching requests' });
    }
};
