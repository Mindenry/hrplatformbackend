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

            // กรอบหัวกระดาษ
            doc.rect(margin, yPos, contentWidth, 80)
               .lineWidth(1.5)
               .strokeColor(darkGray)
               .stroke();

            // ชื่อบริษัท (ไทย/อังกฤษ)
            yPos += 15;
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(16);
            else doc.font('Helvetica-Bold').fontSize(16);
            
            doc.fillColor(black)
               .text(data.companyNameTh || data.companyName || 'บริษัท ตัวอย่าง จำกัด', margin + 15, yPos, {
                   width: contentWidth - 230,
                   align: 'left'
               });

            // หัวเอกสาร "ใบแจ้งเงินเดือน" ด้านขวา
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(18);
            doc.fillColor(black)
               .text('ใบแจ้งเงินเดือน', pageWidth - margin - 200, yPos - 2, {
                   width: 185,
                   align: 'center'
               });
            
            doc.fontSize(12)
               .text('PAYSLIP', pageWidth - margin - 200, yPos + 20, {
                   width: 185,
                   align: 'center'
               });

            // ที่อยู่บริษัท
            yPos += 25;
            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            else doc.font('Helvetica').fontSize(10);
            
            doc.fillColor(mediumGray);
            if (data.companyAddressTh || data.companyAddress) {
                doc.text(data.companyAddressTh || data.companyAddress || '', margin + 15, yPos, {
                    width: contentWidth - 230,
                    lineGap: 2
                });
            }
            
            yPos += 20;
            if (data.taxId) {
                doc.text(`เลขประจำตัวผู้เสียภาษี: ${data.taxId}`, margin + 15, yPos);
            }

            yPos += 35;

            // ====== ข้อมูลพนักงาน ======
            // กรอบข้อมูลพนักงาน
            doc.rect(margin, yPos, contentWidth, 75)
               .fillAndStroke(lightGray, borderGray)
               .lineWidth(0.5);

            yPos += 12;
            doc.fillColor(black);
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);

            // แถวที่ 1
            const col1 = margin + 15;
            const col2 = col1 + 120;
            const col3 = margin + contentWidth / 2 + 15;
            const col4 = col3 + 100;

            doc.text('ชื่อ-นามสกุล:', col1, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(11);
            else doc.font('Helvetica').fontSize(11);
            doc.text(data.employeeNameTh || data.employeeName, col2, yPos);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.text('งวดเงินเดือน:', col3, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(11);
            else doc.font('Helvetica').fontSize(11);
            doc.text(data.period, col4, yPos);

            // แถวที่ 2
            yPos += 18;
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.text('รหัสพนักงาน:', col1, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(11);
            else doc.font('Helvetica').fontSize(11);
            doc.text(data.employeeId, col2, yPos);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.text('วันที่จ่ายเงิน:', col3, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(11);
            else doc.font('Helvetica').fontSize(11);
            const payDate = new Date();
            doc.text(payDate.toLocaleDateString('th-TH', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            }), col4, yPos);

            // แถวที่ 3
            yPos += 18;
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.text('แผนก:', col1, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(11);
            else doc.font('Helvetica').fontSize(11);
            doc.text(data.departmentTh || data.department || '-', col2, yPos);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.text('ตำแหน่ง:', col3, yPos);
            if (hasThaiFont) doc.font('ThaiFont').fontSize(11);
            else doc.font('Helvetica').fontSize(11);
            doc.text(data.positionTh || data.position || '-', col4, yPos);

            yPos += 30;

            // ====== ตารางรายละเอียดเงินเดือน ======
            const tableStartY = yPos;
            const leftColWidth = contentWidth * 0.48;
            const gapWidth = contentWidth * 0.04;
            const rightColWidth = contentWidth * 0.48;

            // ฟังก์ชันวาดตาราง
            const drawTableHeader = (x: number, y: number, width: number, title: string) => {
                doc.rect(x, y, width, 30)
                   .fillAndStroke(darkGray, darkGray);
                
                if (hasThaiFont) doc.font('ThaiFontBold').fontSize(12);
                else doc.font('Helvetica-Bold').fontSize(12);
                doc.fillColor(white)
                   .text(title, x, y + 9, { width: width, align: 'center' });
            };

            const drawTableRow = (x: number, y: number, width: number, label: string, amount: number, isLast: boolean = false) => {
                // พื้นหลังแถว
                doc.rect(x, y, width, 25)
                   .fillAndStroke(white, borderGray)
                   .lineWidth(0.5);
                
                if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
                else doc.font('Helvetica').fontSize(10);
                doc.fillColor(black)
                   .text(label, x + 10, y + 7);
                
                doc.text(amount.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                    x + width - 90, y + 7, { width: 80, align: 'right' });
            };

            // หัวตาราง - รายได้
            drawTableHeader(margin, tableStartY, leftColWidth, 'รายได้ (EARNINGS)');
            
            // หัวตาราง - รายการหัก
            drawTableHeader(margin + leftColWidth + gapWidth, tableStartY, rightColWidth, 'รายการหัก (DEDUCTIONS)');

            // รายการรายได้
            let earningsY = tableStartY + 30;
            const rowHeight = 25;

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

            // รายการหัก
            let deductionsY = tableStartY + 30;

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
                doc.rect(margin + leftColWidth + gapWidth, deductionsY, rightColWidth, 25)
                   .fillAndStroke(white, borderGray);
                if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
                doc.fillColor(mediumGray)
                   .text('ไม่มีรายการหัก', margin + leftColWidth + gapWidth + 10, deductionsY + 7);
                deductionsY += rowHeight;
            }

            // บรรทัดรวม
            const summaryY = Math.max(earningsY, deductionsY) + 5;

            // รวมรายได้
            doc.rect(margin, summaryY, leftColWidth, 30)
               .fillAndStroke(lightGray, borderGray)
               .lineWidth(1);
            
            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(11);
            else doc.font('Helvetica-Bold').fontSize(11);
            doc.fillColor(black)
               .text('รวมรายได้ทั้งหมด', margin + 10, summaryY + 9);
            
            const totalEarnings = data.baseSalary + (data.overtime || 0) + (data.allowances || 0) + (data.bonus || 0);
            doc.fontSize(12)
               .text(totalEarnings.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                   margin + leftColWidth - 90, summaryY + 8, { width: 80, align: 'right' });

            // รวมรายการหัก
            doc.rect(margin + leftColWidth + gapWidth, summaryY, rightColWidth, 30)
               .fillAndStroke(lightGray, borderGray)
               .lineWidth(1);
            
            doc.fillColor(black)
               .text('รวมรายการหักทั้งหมด', margin + leftColWidth + gapWidth + 10, summaryY + 9);
            
            doc.fontSize(12)
               .text(data.deductions.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                   margin + leftColWidth + gapWidth + rightColWidth - 90, summaryY + 8, { width: 80, align: 'right' });

            // ====== เงินได้สุทธิ ======
            const netPayY = summaryY + 45;
            
            doc.rect(margin, netPayY, contentWidth, 45)
               .fillAndStroke(darkGray, darkGray)
               .lineWidth(1.5);

            if (hasThaiFont) doc.font('ThaiFontBold').fontSize(14);
            else doc.font('Helvetica-Bold').fontSize(14);
            doc.fillColor(white)
               .text('เงินได้สุทธิ (NET PAY)', margin + 20, netPayY + 14);

            doc.fontSize(18)
               .text('฿ ' + data.netSalary.toLocaleString('th-TH', { minimumFractionDigits: 2 }), 
                   pageWidth - margin - 200, netPayY + 12, { width: 180, align: 'right' });

            // ====== บัญชีธนาคาร (ถ้ามี) ======
            let footerY = netPayY + 65;
            
            if (data.bankAccount) {
                if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
                else doc.font('Helvetica').fontSize(10);
                doc.fillColor(mediumGray)
                   .text(`โอนเข้าบัญชีเลขที่: ${data.bankAccount}`, margin, footerY, {
                       align: 'center',
                       width: contentWidth
                   });
                footerY += 25;
            } else {
                footerY += 15;
            }

            // ====== ลายเซ็น ======
            const signatureY = pageHeight - 120;
            const signatureWidth = 180;

            // เส้นลายเซ็นผู้จ่าย
            doc.moveTo(margin + 40, signatureY)
               .lineTo(margin + 40 + signatureWidth, signatureY)
               .strokeColor(black)
               .lineWidth(0.8)
               .stroke();

            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            doc.fillColor(black)
               .text('ผู้มีอำนาจลงนาม', margin + 40, signatureY + 8, {
                   width: signatureWidth,
                   align: 'center'
               });
            
            doc.fontSize(9)
               .fillColor(mediumGray)
               .text('(Authorized Signature)', margin + 40, signatureY + 22, {
                   width: signatureWidth,
                   align: 'center'
               });

            // เส้นลายเซ็นผู้รับ
            doc.moveTo(pageWidth - margin - 40 - signatureWidth, signatureY)
               .lineTo(pageWidth - margin - 40, signatureY)
               .strokeColor(black)
               .stroke();

            if (hasThaiFont) doc.font('ThaiFont').fontSize(10);
            doc.fillColor(black)
               .text('ผู้รับเงิน', pageWidth - margin - 40 - signatureWidth, signatureY + 8, {
                   width: signatureWidth,
                   align: 'center'
               });
            
            doc.fontSize(9)
               .fillColor(mediumGray)
               .text('(Receiver)', pageWidth - margin - 40 - signatureWidth, signatureY + 22, {
                   width: signatureWidth,
                   align: 'center'
               });

            // ====== หมายเหตุท้ายเอกสาร ======
            doc.fontSize(8)
               .fillColor(mediumGray)
               .text('เอกสารนี้สร้างโดยระบบคอมพิวเตอร์ มีผลใช้บังคับโดยไม่ต้องลงลายเซ็น ตามนโยบายบริษัท', 
                   margin, pageHeight - 60, {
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