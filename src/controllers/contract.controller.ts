import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

// Helper to generate contract number
function generateContractNo(): string {
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
  return `CTR-${year}-${random}`;
}

// Generate employment contract PDF
export const generateContract = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { effectiveDate, templateName = 'standard' } = req.body;

    // Get user details
    const user = await prisma.user.findUnique({
      where: { id: parseInt(userId) },
      include: {
        departmentRef: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get company info
    const company = await prisma.company.findFirst();

    const contractNo = generateContractNo();
    const uploadsDir = path.join(__dirname, '../../uploads/contracts');
    
    // Ensure directory exists
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const pdfPath = path.join(uploadsDir, `${contractNo}.pdf`);

    // Create PDF
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(pdfPath);
    doc.pipe(stream);

    // Header
    doc.fontSize(20).text('EMPLOYMENT CONTRACT', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`Contract No: ${contractNo}`, { align: 'center' });
    doc.moveDown(2);

    // Company info
    doc.fontSize(12);
    doc.text(`This Employment Contract is entered into between:`);
    doc.moveDown();
    doc.text(`EMPLOYER: ${company?.companyName || 'Company Name'}`, { indent: 20 });
    doc.text(`Tax ID: ${company?.taxIdNumber || 'N/A'}`, { indent: 20 });
    doc.moveDown();
    doc.text(`EMPLOYEE: ${user.firstName} ${user.lastName}`, { indent: 20 });
    doc.text(`Employee ID: ${user.employeeId}`, { indent: 20 });
    doc.text(`Position: ${user.position || 'N/A'}`, { indent: 20 });
    doc.text(`Department: ${user.departmentRef?.name || user.department || 'N/A'}`, { indent: 20 });
    doc.moveDown(2);

    // Terms
    doc.text('TERMS AND CONDITIONS:', { underline: true });
    doc.moveDown();
    doc.text('1. POSITION AND DUTIES');
    doc.text(`   The Employee is employed as ${user.position || 'Staff'} and shall perform duties as assigned.`, { indent: 20 });
    doc.moveDown();

    doc.text('2. COMPENSATION');
    doc.text(`   The Employee shall receive a monthly salary of ${user.baseSalary?.toLocaleString() || '0'} THB.`, { indent: 20 });
    doc.moveDown();

    doc.text('3. WORKING HOURS');
    doc.text(`   Standard working hours are ${company?.workStartTime || '09:00'} to ${company?.workEndTime || '18:00'}, Monday to Friday.`, { indent: 20 });
    doc.moveDown();

    doc.text('4. EFFECTIVE DATE');
    doc.text(`   This contract is effective from ${effectiveDate || new Date().toISOString().split('T')[0]}.`, { indent: 20 });
    doc.moveDown(3);

    // Signature areas
    doc.text('SIGNATURES:', { underline: true });
    doc.moveDown(2);

    doc.text('_______________________                    _______________________');
    doc.text('Employer Signature                              Employee Signature');
    doc.moveDown();
    doc.text(`Date: _______________                         Date: _______________`);

    // Reserved space for digital signature
    doc.moveDown(3);
    doc.rect(350, doc.y, 180, 80).stroke();
    doc.text('Digital Signature Area', 350, doc.y + 30, { width: 180, align: 'center' });

    doc.end();

    // Wait for PDF to be written
    await new Promise<void>((resolve) => stream.on('finish', () => resolve()));

    // Save contract record
    const contract = await prisma.employmentContract.create({
      data: {
        userId: parseInt(userId),
        contractNo,
        templateName,
        pdfUrl: `/uploads/contracts/${contractNo}.pdf`,
        effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
        status: 'PENDING'
      }
    });

    res.json({
      success: true,
      contract,
      downloadUrl: `/uploads/contracts/${contractNo}.pdf`
    });
  } catch (error) {
    console.error('Error generating contract:', error);
    res.status(500).json({ error: 'Failed to generate contract' });
  }
};

// Sign contract with signature image
export const signContract = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { signatureData } = req.body; // Base64 signature image

    const contract = await prisma.employmentContract.findUnique({
      where: { id: parseInt(id) }
    });

    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    if (contract.status === 'SIGNED') {
      return res.status(400).json({ error: 'Contract already signed' });
    }

    // Save signature image
    const signatureDir = path.join(__dirname, '../../uploads/signatures');
    if (!fs.existsSync(signatureDir)) {
      fs.mkdirSync(signatureDir, { recursive: true });
    }

    const signatureFileName = `sig-${contract.contractNo}.png`;
    const signaturePath = path.join(signatureDir, signatureFileName);
    
    // Remove base64 header and save
    const base64Data = signatureData.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(signaturePath, base64Data, 'base64');

    // Update contract with signature
    const updatedContract = await prisma.employmentContract.update({
      where: { id: parseInt(id) },
      data: {
        signatureUrl: `/uploads/signatures/${signatureFileName}`,
        signedAt: new Date(),
        status: 'SIGNED'
      }
    });

    // TODO: Optionally overlay signature on PDF
    // This would require reading the PDF, adding the signature image, and re-saving

    res.json({
      success: true,
      contract: updatedContract
    });
  } catch (error) {
    console.error('Error signing contract:', error);
    res.status(500).json({ error: 'Failed to sign contract' });
  }
};

// Get contract by ID
export const getContract = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const contract = await prisma.employmentContract.findUnique({
      where: { id: parseInt(id) },
      include: {
        user: {
          select: {
            id: true,
            employeeId: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      }
    });

    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    res.json(contract);
  } catch (error) {
    console.error('Error fetching contract:', error);
    res.status(500).json({ error: 'Failed to fetch contract' });
  }
};

// Get contracts by user
export const getUserContracts = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const contracts = await prisma.employmentContract.findMany({
      where: { userId: parseInt(userId) },
      orderBy: { createdAt: 'desc' }
    });

    res.json(contracts);
  } catch (error) {
    console.error('Error fetching user contracts:', error);
    res.status(500).json({ error: 'Failed to fetch contracts' });
  }
};

// Download contract PDF
export const downloadContract = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const contract = await prisma.employmentContract.findUnique({
      where: { id: parseInt(id) }
    });

    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    const pdfPath = path.join(__dirname, '../..', contract.pdfUrl);
    
    if (!fs.existsSync(pdfPath)) {
      return res.status(404).json({ error: 'Contract file not found' });
    }

    res.download(pdfPath, `${contract.contractNo}.pdf`);
  } catch (error) {
    console.error('Error downloading contract:', error);
    res.status(500).json({ error: 'Failed to download contract' });
  }
};
