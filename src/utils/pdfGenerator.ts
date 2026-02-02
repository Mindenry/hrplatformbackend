import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

interface PayslipData {
    employeeName: string;
    employeeNameTh: string;
    employeeId: string;
    department?: string;
    departmentTh?: string;
    position?: string;
    positionTh?: string;
    period: string;
    month: number;
    year: number;
    baseSalary: number;
    allowances: number;
    deductions: number;
    overtime: number;
    bonus: number;
    netSalary: number;
    companyName?: string;
    companyNameTh?: string;
    companyAddress?: string;
    companyAddressTh?: string;
    taxId?: string;
    bankAccount?: string;
    // รายละเอียดการหัก (optional)
    socialSecurity?: number;
    tax?: number;
    providentFund?: number;
    otherDeductions?: number;
}

export async function generatePayslipPDF(data: PayslipData, outputPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({
                size: 'A4',
                margins: { top: 50, bottom: 50, left: 50, right: 50 }
            });

            const stream = fs.createWriteStream(outputPath);
            doc.pipe(stream);

            // ลงทะเบียนฟอนต์ภาษาไทย - ใช้ Sarabun หรือ TH Sarabun New (ควรมีในโปรเจค)
            const thFontPath = path.join(__dirname, '../assets/fonts/THSarabunNew.ttf');
            const thFontBoldPath = path.join(__dirname, '../assets/fonts/THSarabunNew Bold.ttf');
            
            let hasThaiFont = false;
            if (fs.existsSync(thFontPath)) {
                doc.registerFont('ThaiFont', thFontPath);
                if (fs.existsSync(thFontBoldPath)) {
                    doc.registerFont('ThaiFontBold', thFontBoldPath);
                }
                doc.font('ThaiFont');
                hasThaiFont = true;
            } else {
                console.warn('Thai font not found, using fallback');
                doc.font('Helvetica');
            }

            // สีที่ใช้ - โทนสีเรียบง่ายเป็นทางการ
            const darkGray = '#2d3748';
            const mediumGray = '#4a5568';
            const lightGray = '#e2e8f0';
            const borderGray = '#cbd5e0';
            const white = '#ffffff';
            const black = '#000000';

            const pageWidth = 595.28; // A4 width
            const pageHeight = 841.89; // A4 height
            const margin = 50;
            const contentWidth = pageWidth - (margin * 2);

            // ====== HEADER SECTION ======
            let yPos = margin;

            // กรอบหัวกระดาษ (ลดขนาดจาก 80 เป็น 60)
            doc.rect(margin, yPos, contentWidth, 60)
               .lineWidth(1.5)
               .strokeColor(darkGray)
               .stroke();

            // ชื่อบริษัท (ไทย/อังกฤษ)
            yPos += 12;
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(14);
            else doc.font('Helvetica-Bold').fontSize(14);
            
            doc.fillColor(black)
               .text(data.companyNameTh || data.companyName || 'บริษัท ตัวอย่าง จำกัด', margin + 12, yPos, {
                   width: contentWidth - 200,
                   align: 'left'
               });

            // หัวเอกสาร "ใบแจ้งเงินเดือน" ด้านขวา
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(16);
            else doc.font('Helvetica-Bold').fontSize(16);
            doc.fillColor(black)
               .text('ใบแจ้งเงินเดือน', pageWidth - margin - 180, yPos - 2, {
                   width: 165,
                   align: 'center'
               });
            
            doc.fontSize(11)
               .text('PAYSLIP', pageWidth - margin - 180, yPos + 16, {
                   width: 165,
                   align: 'center'
               });

            // ที่อยู่บริษัทและ Tax ID (รวมกัน)
            yPos += 20;
            if (hasThaiFont) doc.font('ThaiFont').fontSize(9);
            else doc.font('Helvetica').fontSize(9);
            
            doc.fillColor(mediumGray);
            if (data.companyAddressTh || data.companyAddress) {
                doc.text(data.companyAddressTh || data.companyAddress || '', margin + 12, yPos, {
                    width: contentWidth - 200,
                    lineGap: 1
                });
            }
            
            yPos += 12;
            if (data.taxId) {
                doc.text(`เลขประจำตัวผู้เสียภาษี: ${data.taxId}`, margin + 12, yPos);
            }

            yPos += 25;

            // ====== ข้อมูลพนักงาน ======
            // กรอบข้อมูลพนักงาน (ลดขนาดจาก 75 เป็น 60)
            doc.rect(margin, yPos, contentWidth, 60)
               .fillAndStroke(lightGray, borderGray)
               .lineWidth(0.5);

            yPos += 10;
            doc.fillColor(black);
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);

            // แถวที่ 1
            const col1 = margin + 12;
            const col2 = col1 + 110;
            const col3 = margin + contentWidth / 2 + 12;
            const col4 = col3 + 90;

            doc.text('ชื่อ-นามสกุล:', col1, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            doc.text(data.employeeNameTh || data.employeeName, col2, yPos);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);
            doc.text('งวดเงินเดือน:', col3, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            doc.text(data.period, col4, yPos);

            // แถวที่ 2
            yPos += 15;
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);
            doc.text('รหัสพนักงาน:', col1, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            doc.text(data.employeeId, col2, yPos);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);
            doc.text('วันที่จ่ายเงิน:', col3, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            const payDate = new Date();
            doc.text(payDate.toLocaleDateString('th-TH', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            }), col4, yPos);

            // แถวที่ 3
            yPos += 15;
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);
            doc.text('แผนก:', col1, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            doc.text(data.departmentTh || data.department || '-', col2, yPos);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);
            doc.text('ตำแหน่ง:', col3, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            doc.text(data.positionTh || data.position || '-', col4, yPos);

            yPos += 20;

            // ====== ตารางรายละเอียดเงินเดือน ======
            const tableStartY = yPos;
            const leftColWidth = contentWidth * 0.48;
            const gapWidth = contentWidth * 0.04;
            const rightColWidth = contentWidth * 0.48;

            // ฟังก์ชันวาดตาราง (ลดขนาด)
            const drawTableHeader = (x: number, y: number, width: number, title: string) => {
                doc.rect(x, y, width, 25)
                   .fillAndStroke(darkGray, darkGray);
                
                if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
                else doc.font('Helvetica-Bold').fontSize(11);
                doc.fillColor(white)
                   .text(title, x, y + 7, { width: width, align: 'center' });
            };

            const drawTableRow = (x: number, y: number, width: number, label: string, amount: number, isLast: boolean = false) => {
                // พื้นหลังแถว (ลดขนาดจาก 25 เป็น 20)
                doc.rect(x, y, width, 20)
                   .fillAndStroke(white, borderGray)
                   .lineWidth(0.5);
                
                if (hasThaiFont) doc.font('ThaiFont').fontSize(9);
                else doc.font('Helvetica').fontSize(9);
                doc.fillColor(black)
                   .text(label, x + 8, y + 6);
                
                doc.text(amount.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                    x + width - 80, y + 6, { width: 70, align: 'right' });
            };

            // หัวตาราง - รายได้
            drawTableHeader(margin, tableStartY, leftColWidth, 'รายได้ (EARNINGS)');
            
            // หัวตาราง - รายการหัก
            drawTableHeader(margin + leftColWidth + gapWidth, tableStartY, rightColWidth, 'รายการหัก (DEDUCTIONS)');

            // รายการรายได้ (ลดขนาด header)
            let earningsY = tableStartY + 25;
            const rowHeight = 20;

            drawTableRow(margin, earningsY, leftColWidth, 'เงินเดือนประจำ', data.baseSalary);
            earningsY += rowHeight;

            if (data.overtime > 0) {
                drawTableRow(margin, earningsY, leftColWidth, 'ค่าล่วงเวลา', data.overtime);
                earningsY += rowHeight;
            }

            if (data.allowances > 0) {
                drawTableRow(margin, earningsY, leftColWidth, 'เบี้ยเลี้ยง/ค่าตำแหน่ง', data.allowances);
                earningsY += rowHeight;
            }

            if (data.bonus > 0) {
                drawTableRow(margin, earningsY, leftColWidth, 'โบนัส/ค่าคอมมิชชั่น', data.bonus);
                earningsY += rowHeight;
            }

            // รายการหัก (ลดขนาด header)
            let deductionsY = tableStartY + 25;

            if (data.socialSecurity && data.socialSecurity > 0) {
                drawTableRow(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 'ประกันสังคม', data.socialSecurity);
                deductionsY += rowHeight;
            }

            if (data.tax && data.tax > 0) {
                drawTableRow(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 'ภาษีหัก ณ ที่จ่าย', data.tax);
                deductionsY += rowHeight;
            }

            if (data.providentFund && data.providentFund > 0) {
                drawTableRow(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 'กองทุนสำรองเลี้ยงชีพ', data.providentFund);
                deductionsY += rowHeight;
            }

            if (data.otherDeductions && data.otherDeductions > 0) {
                drawTableRow(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 'รายการหักอื่นๆ', data.otherDeductions);
                deductionsY += rowHeight;
            } else if (data.deductions > 0 && !data.socialSecurity && !data.tax && !data.providentFund) {
                drawTableRow(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 'รายการหักทั้งหมด', data.deductions);
                deductionsY += rowHeight;
            }

            // ถ้าไม่มีรายการหัก
            if (data.deductions === 0) {
                doc.rect(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 20)
                   .fillAndStroke(white, borderGray);
                if (hasThaiFont) doc.font('ThaiFont').fontSize(9);
                else doc.font('Helvetica').fontSize(9);
                doc.fillColor(mediumGray)
                   .text('ไม่มีรายการหัก', margin + leftColWidth + gapWidth + 8, deductionsY + 6);
                deductionsY += rowHeight;
            }

            // บรรทัดรวม (ลด spacing)
            const summaryY = Math.max(earningsY, deductionsY) + 3;

            // รวมรายได้ (ลดขนาดจาก 30 เป็น 25)
            doc.rect(margin, summaryY, leftColWidth, 25)
               .fillAndStroke(lightGray, borderGray)
               .lineWidth(1);
            
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(10);
            else doc.font('Helvetica-Bold').fontSize(10);
            doc.fillColor(black)
               .text('รวมรายได้ทั้งหมด', margin + 8, summaryY + 8);
            
            const totalEarnings = data.baseSalary + (data.overtime || 0) + (data.allowances || 0) + (data.bonus || 0);
            doc.fontSize(11)
               .text(totalEarnings.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                   margin + leftColWidth - 80, summaryY + 7, { width: 70, align: 'right' });

            // รวมรายการหัก (ลดขนาดจาก 30 เป็น 25)
            doc.rect(margin + leftColWidth + gapWidth, summaryY, rightColWidth, 25)
               .fillAndStroke(lightGray, borderGray)
               .lineWidth(1);
            
            doc.fillColor(black)
               .text('รวมรายการหักทั้งหมด', margin + leftColWidth + gapWidth + 8, summaryY + 8);
            
            doc.fontSize(11)
               .text(data.deductions.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                   margin + leftColWidth + gapWidth + rightColWidth - 80, summaryY + 7, { width: 70, align: 'right' });

            // ====== เงินได้สุทธิ ====== (ลด spacing และขนาด)
            const netPayY = summaryY + 25;
            
            doc.rect(margin, netPayY, contentWidth, 30)
               .fillAndStroke(darkGray, darkGray)
               .lineWidth(1.5);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.fillColor(white)
               .text('เงินได้สุทธิ (NET PAY)', margin + 15, netPayY + 8);

            doc.fontSize(15)
               .text('฿ ' + data.netSalary.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                   pageWidth - margin - 180, netPayY + 7, { width: 165, align: 'right' });

            // ====== บัญชีธนาคาร (ถ้ามี) ======
            let footerY = netPayY + 35;
            
            if (data.bankAccount) {
                if (hasThaiFont) doc.font('ThaiFont').fontSize(8);
                else doc.font('Helvetica').fontSize(8);
                doc.fillColor(mediumGray)
                   .text(`โอนเข้าบัญชีเลขที่: ${data.bankAccount}`, margin, footerY, {
                       align: 'center',
                       width: contentWidth
                   });
                footerY += 15;
            } else {
                footerY += 12;
            }

            // ====== ลายเซ็น ====== (ขยับลงมาให้มี spacing ที่เหมาะสม)
            const signatureY = footerY + 8;
            const signatureWidth = 150;

            // เส้นลายเซ็นผู้จ่าย (ลดขนาดและ spacing)
            doc.moveTo(margin + 35, signatureY)
               .lineTo(margin + 35 + signatureWidth, signatureY)
               .strokeColor(black)
               .lineWidth(0.7)
               .stroke();

            if (hasThaiFont) doc.font('ThaiFont').fontSize(9);
            else doc.font('Helvetica').fontSize(9);
            doc.fillColor(black)
               .text('ผู้มีอำนาจลงนาม', margin + 35, signatureY + 6, {
                   width: signatureWidth,
                   align: 'center'
               });
            
            doc.fontSize(8)
               .fillColor(mediumGray)
               .text('(Authorized Signature)', margin + 35, signatureY + 16, {
                   width: signatureWidth,
                   align: 'center'
               });

            // เส้นลายเซ็นผู้รับ (ลดขนาดและ spacing)
            doc.moveTo(pageWidth - margin - 35 - signatureWidth, signatureY)
               .lineTo(pageWidth - margin - 35, signatureY)
               .strokeColor(black)
               .lineWidth(0.7)
               .stroke();

            if (hasThaiFont) doc.font('ThaiFont').fontSize(9);
            else doc.font('Helvetica').fontSize(9);
            doc.fillColor(black)
               .text('ผู้รับเงิน', pageWidth - margin - 35 - signatureWidth, signatureY + 6, {
                   width: signatureWidth,
                   align: 'center'
               });
            
            doc.fontSize(8)
               .fillColor(mediumGray)
               .text('(Receiver)', pageWidth - margin - 35 - signatureWidth, signatureY + 16, {
                   width: signatureWidth,
                   align: 'center'
               });

            // ====== หมายเหตุท้ายเอกสาร ====== (ขยับลงมาหน่อย)
            const noteY = signatureY + 35;
            doc.fontSize(7)
               .fillColor(mediumGray)
               .text('เอกสารนี้สร้างโดยระบบคอมพิวเตอร์ มีผลใช้บังคับโดยไม่ต้องลงลายเซ็น ตามนโยบายบริษัท', 
                   margin, noteY, {
                   align: 'center',
                   width: contentWidth
               });

            doc.end();

            stream.on('finish', () => {
                resolve(outputPath);
            });

            stream.on('error', (err) => {
                console.error('PDF Generation Error:', err);
                reject(err);
            });

        } catch (error) {
            console.error('PDF Generation Error:', error);
            reject(error);
        }
    });
}

// ====== ตัวอย่างการใช้งาน ======
/*
const sampleData: PayslipData = {
    employeeName: 'Somchai Jaidee',
    employeeNameTh: 'สมชาย ใจดี',
    employeeId: 'EMP-2024-001',
    department: 'Sales',
    departmentTh: 'ฝ่ายขาย',
    position: 'Senior Sales Executive',
    positionTh: 'หัวหน้าฝ่ายขาย',
    period: 'มกราคม 2568',
    month: 1,
    year: 2568,
    baseSalary: 35000,
    allowances: 5000,
    overtime: 2500,
    bonus: 10000,
    deductions: 2250,
    socialSecurity: 750,
    tax: 1500,
    providentFund: 0,
    netSalary: 50250,
    companyName: 'Example Corporation Ltd.',
    companyNameTh: 'บริษัท ตัวอย่าง จำกัด',
    companyAddress: '123 Example Street, Bangkok 10110',
    companyAddressTh: '123 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10110',
    taxId: '0-1234-56789-01-2',
    bankAccount: 'XXX-X-XXXXX-X'
};

generatePayslipPDF(sampleData, 'payslip-2024-01.pdf')
    .then(path => console.log('PDF created:', path))
    .catch(err => console.error('Error:', err));
*/