import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import Tesseract from 'tesseract.js';
import path from 'path';
import fs from 'fs';

const prisma = new PrismaClient();

// Helper to parse Thai ID card text
function parseThaiIdCard(text: string): {
  documentNo?: string;
  firstName?: string;
  lastName?: string;
  firstNameTh?: string;
  lastNameTh?: string;
  dateOfBirth?: string;
  address?: string;
} {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l);
  const result: any = {};

  // Try to find ID number (13 digits)
  const idMatch = text.match(/\d[\s-]?\d[\s-]?\d{4}[\s-]?\d{5}[\s-]?\d{2}[\s-]?\d/);
  if (idMatch) {
    result.documentNo = idMatch[0].replace(/[\s-]/g, '');
  }

  // Try to find Thai name
  for (const line of lines) {
    if (line.includes('ชื่อ') || line.includes('นาย') || line.includes('นาง') || line.includes('นางสาว')) {
      const thaiNameMatch = line.match(/(?:นาย|นาง|นางสาว)\s*([\u0E00-\u0E7F]+)\s*([\u0E00-\u0E7F]+)/);
      if (thaiNameMatch) {
        result.firstNameTh = thaiNameMatch[1];
        result.lastNameTh = thaiNameMatch[2];
      }
    }
    // English name
    if (line.includes('Name') || line.match(/[A-Z]{2,}/)) {
      const engNameMatch = line.match(/([A-Z][a-z]+)\s+([A-Z][a-z]+)/);
      if (engNameMatch) {
        result.firstName = engNameMatch[1];
        result.lastName = engNameMatch[2];
      }
    }
    // Date of birth
    if (line.includes('เกิด') || line.includes('Birth')) {
      const dateMatch = line.match(/(\d{1,2})\s*[\/\-\.]\s*(\d{1,2})\s*[\/\-\.]\s*(\d{4})/);
      if (dateMatch) {
        result.dateOfBirth = `${dateMatch[3]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`;
      }
    }
    // Address
    if (line.includes('ที่อยู่') || line.includes('Address')) {
      const idx = lines.indexOf(line);
      if (idx < lines.length - 1) {
        result.address = lines.slice(idx, idx + 3).join(' ');
      }
    }
  }

  return result;
}

// OCR scan ID card
export const scanIdCard = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    const imagePath = req.file.path;
    
    // Perform OCR with Thai + English
    const result = await Tesseract.recognize(
      imagePath,
      'tha+eng',
      {
        logger: (m) => console.log(m)
      }
    );

    const text = result.data.text;
    const parsedData = parseThaiIdCard(text);

    // Save document record
    const document = await prisma.employeeDocument.create({
      data: {
        documentType: 'ID_CARD',
        documentNo: parsedData.documentNo,
        firstName: parsedData.firstName,
        lastName: parsedData.lastName,
        firstNameTh: parsedData.firstNameTh,
        lastNameTh: parsedData.lastNameTh,
        dateOfBirth: parsedData.dateOfBirth ? new Date(parsedData.dateOfBirth) : undefined,
        address: parsedData.address,
        documentUrl: `/uploads/${req.file.filename}`,
        rawOcrData: { text, confidence: result.data.confidence }
      }
    });

    res.json({
      success: true,
      documentId: document.id,
      data: parsedData,
      confidence: result.data.confidence,
      rawText: text
    });
  } catch (error) {
    console.error('OCR Error:', error);
    res.status(500).json({ error: 'Failed to process ID card' });
  }
};

// OCR scan passport
export const scanPassport = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    const imagePath = req.file.path;
    
    // Perform OCR
    const result = await Tesseract.recognize(
      imagePath,
      'eng',
      {
        logger: (m) => console.log(m)
      }
    );

    const text = result.data.text;
    const lines = text.split('\n').map(l => l.trim()).filter(l => l);
    
    // Parse passport MRZ (Machine Readable Zone) if present
    const parsedData: any = {};
    
    // Find passport number (usually alphanumeric)
    const passportMatch = text.match(/[A-Z]{1,2}\d{6,8}/);
    if (passportMatch) {
      parsedData.documentNo = passportMatch[0];
    }

    // Find names from MRZ or regular text
    for (const line of lines) {
      if (line.match(/^P[A-Z]{3}/)) {
        // MRZ line 1
        const namePart = line.substring(5).replace(/</g, ' ').trim();
        const names = namePart.split('  ').filter(n => n);
        if (names.length >= 2) {
          parsedData.lastName = names[0].trim();
          parsedData.firstName = names[1].trim();
        }
      }
    }

    // Save document record
    const document = await prisma.employeeDocument.create({
      data: {
        documentType: 'PASSPORT',
        documentNo: parsedData.documentNo,
        firstName: parsedData.firstName,
        lastName: parsedData.lastName,
        documentUrl: `/uploads/${req.file.filename}`,
        rawOcrData: { text, confidence: result.data.confidence }
      }
    });

    res.json({
      success: true,
      documentId: document.id,
      data: parsedData,
      confidence: result.data.confidence,
      rawText: text
    });
  } catch (error) {
    console.error('OCR Error:', error);
    res.status(500).json({ error: 'Failed to process passport' });
  }
};

// Get document by ID
export const getDocument = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const document = await prisma.employeeDocument.findUnique({
      where: { id: parseInt(id) }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json(document);
  } catch (error) {
    console.error('Error fetching document:', error);
    res.status(500).json({ error: 'Failed to fetch document' });
  }
};

// Link document to user
export const linkDocumentToUser = async (req: Request, res: Response) => {
  try {
    const { documentId, userId } = req.body;
    
    const document = await prisma.employeeDocument.update({
      where: { id: parseInt(documentId) },
      data: { 
        userId: parseInt(userId),
        isVerified: true
      }
    });

    res.json(document);
  } catch (error) {
    console.error('Error linking document:', error);
    res.status(500).json({ error: 'Failed to link document to user' });
  }
};

// Scan Receipt
export const scanReceipt = async (req: Request, res: Response) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No image uploaded' });
        }

        const imagePath = req.file.path;

        // Initialize Tesseract worker
        const worker = await Tesseract.createWorker('eng+tha'); 
        
        const { data: { text } } = await worker.recognize(imagePath);
        await worker.terminate();

        // Extract amount using Regex
        // Heuristic: Find the largest number that looks like a price or "Total" followed by number
        const priceRegex = /[\d,]+\.\d{2}/g;
        const potentialPrices = text.match(priceRegex);
        
        let extractedAmount = 0;
        if (potentialPrices) {
            // Clean up commas and convert to numbers
            const prices = potentialPrices.map(p => parseFloat(p.replace(/,/g, '')));
            extractedAmount = Math.max(...prices);
        }

        // Try to find date (YYYY-MM-DD or DD/MM/YYYY)
        const dateRegex = /(\d{4}-\d{2}-\d{2})|(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/;
        const dateMatch = text.match(dateRegex);
        let extractedDate = new Date().toISOString();
        
        if (dateMatch) {
             // Basic date parsing logic if needed, or just return the string
             // For now start with today if not confidently parsed, or use the string
             // Let's just keep simple for now
             console.log("Found date:", dateMatch[0]);
        }

        // Clean up temp file
        // fs.unlinkSync(imagePath); // Assuming we keep it for now as "receipt" or handled by multer cleanup? 
        // Actually multer keeps it. If we want to use it as the receipt image later, we might return the url.
        // But this is just scanning.
        
        // Let's delete it to save space, user will upload again when submitting? 
        // Or better: return the path/url so frontend can use it as the selected file?
        // Frontend usually sends the file again on submit. So deleting is safer for "scan only".
        // BUT `tesseract.js` needs file on disk or buffer. Multer saves to disk.
        // We can unlink it.
        try {
             fs.unlinkSync(imagePath);
        } catch (e) { console.error("Error deleting temp file", e); }

        res.json({
            success: true,
            text, 
            amount: extractedAmount,
            date: extractedDate
        });

    } catch (error) {
        console.error('OCR Error:', error);
        res.status(500).json({ message: 'Error processing receipt' });
    }
};
