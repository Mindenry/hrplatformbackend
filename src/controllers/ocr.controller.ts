import { Request, Response } from 'express';
import { scanReceipt } from '../services/ocr.service';
import path from 'path';
import fs from 'fs';

/**
 * สแกนใบเสร็จด้วย OCR
 * POST /api/ocr/scan-receipt
 */
export const scanReceiptImage = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'กรุณาอัปโหลดรูปภาพใบเสร็จ'
      });
    }

    const imagePath = req.file.path;
    
    // ตรวจสอบว่าไฟล์มีอยู่จริง
    if (!fs.existsSync(imagePath)) {
      return res.status(400).json({
        success: false,
        message: 'ไม่พบไฟล์ที่อัปโหลด'
      });
    }

    // สแกนใบเสร็จ
    const result = await scanReceipt(imagePath);

    // Log สำหรับ debug
    console.log('=== OCR Scan Result ===');
    console.log('Success:', result.success);
    console.log('Amount:', result.amount);
    console.log('Line Items Count:', result.lineItems?.length || 0);
    if (result.lineItems && result.lineItems.length > 0) {
      console.log('Line Items:', result.lineItems.map(item => 
        `${item.itemName} (${item.quantity} x ${item.unitPrice} = ${item.amount})`
      ));
    } else {
      console.log('⚠️ No line items extracted!');
      console.log('Raw text preview:', result.rawText.substring(0, 500));
    }

    // ลบไฟล์ชั่วคราวหลังจากสแกนเสร็จ (optional)
    // fs.unlinkSync(imagePath);

    res.json({
      success: result.success,
      amount: result.amount,
      date: result.date,
      merchantName: result.merchantName,
      text: result.rawText,
      confidence: result.confidence,
      warnings: result.warnings,
      lineItems: result.lineItems || [] // รายการสินค้าทุกบรรทัด
    });
  } catch (error: any) {
    console.error('Scan receipt error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการสแกนใบเสร็จ',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

