import { createWorker } from 'tesseract.js';

export interface ReceiptLineItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  category: string; // TRAVEL, FOOD, OFFICE_SUPPLIES, ACCOMMODATION, OTHER
  description?: string;
}

export interface ReceiptScanResult {
  success: boolean;
  amount: number;
  date: string | null;
  merchantName: string | null;
  rawText: string;
  confidence: number;
  warnings: string[];
  lineItems: ReceiptLineItem[]; // รายการสินค้าทุกบรรทัด
}

/**
 * สแกนใบเสร็จและดึงข้อมูล: ราคา, วันที่, ชื่อร้าน
 */
export async function scanReceipt(imagePath: string): Promise<ReceiptScanResult> {
  try {
    // สร้าง worker สำหรับ OCR
    const worker = await createWorker('tha+eng'); // รองรับทั้งภาษาไทยและอังกฤษ
    
    // ทำ OCR
    const { data: { text, confidence } } = await worker.recognize(imagePath);
    
    // ปิด worker
    await worker.terminate();

    // แปลงข้อความที่ได้ (เก็บ newlines สำหรับการหาชื่อร้าน)
    const rawText = text.trim();
    
    // ทำความสะอาดข้อความ (แก้ไขคำผิด common Thai OCR errors)
    const normalizedText = cleanOCRText(rawText);
    
    // ดึงข้อมูลจากข้อความ
    const extractedData = extractReceiptData(normalizedText);
    
    // Log สำหรับ debug
    console.log('OCR Raw Text (first 500 chars):', normalizedText.substring(0, 500));
    console.log('OCR Extracted Data:', extractedData);
    console.log('OCR Confidence:', confidence);
    
    return {
      success: extractedData.amount > 0 || extractedData.lineItems.length > 0,
      amount: extractedData.amount,
      date: extractedData.date,
      merchantName: extractedData.merchantName,
      rawText: normalizedText,
      confidence: confidence || 0,
      warnings: [],
      lineItems: extractedData.lineItems
    };
  } catch (error: any) {
    console.error('OCR Error:', error);
    return {
      success: false,
      amount: 0,
      date: null,
      merchantName: null,
      rawText: '',
      confidence: 0,
      warnings: ['ไม่สามารถอ่านข้อมูลจากใบเสร็จได้'],
      lineItems: []
    };
  }
}

/**
 * จำแนกหมวดหมู่สินค้าอัตโนมัติจากชื่อสินค้า
 */
function autoCategorizeItem(itemName: string): string {
  const name = itemName.toLowerCase();
  
  // FOOD - อาหารและเครื่องดื่ม
  const foodKeywords = [
    'อาหาร', 'food', 'meal', 'lunch', 'dinner', 'breakfast',
    'น้ำ', 'drink', 'beverage', 'coffee', 'tea', 'กาแฟ', 'ชา',
    'ขนม', 'snack', 'candy', 'chocolate', 'ช็อกโกแลต',
    'เบเกอรี่', 'bakery', 'bread', 'ขนมปัง', 'เค้ก', 'cake',
    'ไก่', 'chicken', 'หมู', 'pork', 'เนื้อ', 'beef', 'fish', 'ปลา',
    'ข้าว', 'rice', 'ก๋วยเตี๋ยว', 'noodle', 'ส้มตำ', 'salad',
    'พิซซ่า', 'pizza', 'แซนด์วิช', 'sandwich', 'เบอร์เกอร์', 'burger',
    'ไอศกรีม', 'ice cream', 'โยเกิร์ต', 'yogurt', 'นม', 'milk',
    '7-11', 'เซเว่น', 'seven', 'convenience', 'ร้านสะดวกซื้อ'
  ];
  
  // TRAVEL - การเดินทาง
  const travelKeywords = [
    'taxi', 'แท็กซี่', 'grab', 'uber', 'bolt',
    'รถ', 'car', 'bus', 'รถเมล์', 'รถบัส',
    'รถไฟ', 'train', 'airplane', 'เครื่องบิน', 'flight', 'เที่ยวบิน',
    'hotel', 'โรงแรม', 'ที่พัก', 'accommodation', 'lodging',
    'parking', 'ที่จอดรถ', 'toll', 'ค่าผ่านทาง', 'highway',
    'gas', 'น้ำมัน', 'fuel', 'petrol', 'gasoline', 'ดีเซล', 'diesel',
    'airport', 'สนามบิน', 'terminal', 'สถานี', 'station'
  ];
  
  // OFFICE_SUPPLIES - อุปกรณ์สำนักงาน
  const officeKeywords = [
    'ปากกา', 'pen', 'pencil', 'ดินสอ', 'marker', 'marker',
    'กระดาษ', 'paper', 'notebook', 'สมุด', 'folder', 'แฟ้ม',
    'stapler', 'ที่เย็บกระดาษ', 'clip', 'คลิป', 'binder', 'binder',
    'printer', 'เครื่องพิมพ์', 'ink', 'หมึก', 'toner',
    'usb', 'flash drive', 'hard drive', 'harddisk',
    'mouse', 'เมาส์', 'keyboard', 'คีย์บอร์ด',
    'monitor', 'จอ', 'screen', 'cable', 'สาย',
    'office', 'สำนักงาน', 'supply', 'อุปกรณ์'
  ];
  
  // ACCOMMODATION - ที่พัก
  const accommodationKeywords = [
    'hotel', 'โรงแรม', 'resort', 'รีสอร์ท',
    'hostel', 'hostel', 'guesthouse', 'เกสต์เฮาส์',
    'apartment', 'อพาร์ตเมนต์', 'condo', 'คอนโด',
    'room', 'ห้อง', 'suite', 'suite', 'villa', 'วิลล่า'
  ];
  
  // ตรวจสอบหมวดหมู่
  for (const keyword of foodKeywords) {
    if (name.includes(keyword)) return 'FOOD';
  }
  
  for (const keyword of travelKeywords) {
    if (name.includes(keyword)) return 'TRAVEL';
  }
  
  for (const keyword of officeKeywords) {
    if (name.includes(keyword)) return 'OFFICE_SUPPLIES';
  }
  
  for (const keyword of accommodationKeywords) {
    if (name.includes(keyword)) return 'ACCOMMODATION';
  }
  
  // ค่าเริ่มต้น
  return 'OTHER';
}

/**
 * ทำความสะอาดข้อความ OCR และแก้ไขคำผิดที่พบบ่อย
 */
function cleanOCRText(text: string): string {
  let cleaned = text;

  // Dictionary คำผิดที่พบบ่อย -> คำถูก
  const corrections: { [key: string]: string } = {
    'น้า': 'น้ำ',
    'นำ้': 'น้ำ',
    'นำ': 'น้ำ',
    'ไฟแช็ด': 'ไฟแช็ค',
    'ไฟแชค': 'ไฟแช็ค',
    'บหรี่': 'บุหรี่',
    'ไก่': 'ไข่', // often misread in strictly food contexts if starts with 'ไ'
    'ขวด': 'ขวด',
    'แก้ว': 'แก้ว',
    'จาน': 'จาน',
    'ชิ้น': 'ชิ้น',
    'ตัว': 'ตัว',
    'ห่อ': 'ห่อ',
    'ซอง': 'ซอง',
    'กล่อง': 'กล่อง',
    'กระป๋อง': 'กระป๋อง',
    'ถุง': 'ถุง',
    'ลิตร': 'ลิตร',
    'กิโลกรัม': 'กิโลกรัม',
    'กก.': 'กก.',
    'บาท': 'บาท',
    'สต.': 'สต.',
  };

  // แก้ไขคำผิดแบบ specific (Whole word matching or pattern based)
  // ใช้ regex เพื่อความแม่นยำ
  Object.entries(corrections).forEach(([wrong, correct]) => {
     // ระวังการ replace ที่อาจจะไปแก้คำที่ไม่ควรแก้ ต้องดูบริบท (ในที่นี้ทำแบบ simple ก่อน)
    const regex = new RegExp(wrong, 'g');
    cleaned = cleaned.replace(regex, correct);
  });
  
  // Specific fixes for context-based errors
  cleaned = cleaned.replace(/น้า(\s+\d)/, 'น้ำ$1'); // น้า 2 -> น้ำ 2
  
  return cleaned;
}

/**
 * ดึงรายการสินค้าทุกบรรทัดจากใบเสร็จ
 */
function extractLineItems(text: string): ReceiptLineItem[] {
  const lineItems: ReceiptLineItem[] = [];
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  console.log('=== OCR Line Items Extraction ===');
  console.log('Total lines:', lines.length);
  console.log('First 20 lines:', lines.slice(0, 20));
  
  // รูปแบบที่พบบ่อยในใบเสร็จ 7-11 และร้านสะดวกซื้อ:
  // 1. "ชื่อสินค้า    10.00" หรือ "ชื่อสินค้า    1 x 10.00"
  // 2. "ชื่อสินค้า    1    10.00    10.00"
  // 3. "ชื่อสินค้า @ 10.00 x 1 = 10.00"
  // 4. "ชื่อสินค้า 10.00" (ไม่มีช่องว่างมาก)
  
  // หาเขตข้อมูลสินค้า (มักจะอยู่ก่อนบรรทัด "รวม", "ยอด", "total", "subtotal")
  let itemSectionStart = 0;
  let itemSectionEnd = lines.length;
  
  // หาจุดเริ่มต้น (ข้าม header เช่น ชื่อร้าน, วันที่)
  // หา header ของตาราง เช่น "ลำดับ", "รายการ", "จำนวน", "ราคา"
  for (let i = 0; i < Math.min(15, lines.length); i++) {
    const line = lines[i];
    if (/วันที่|date|time|เวลา|tel|โทร|receipt|บิล|bill|invoice|เลขที่/i.test(line)) {
      itemSectionStart = i + 1;
    }
    // หา header ของตารางสินค้า (เช่น "ลำดับ รายการ จำนวน ราคา รวม")
    if (/ลำดับ|รายการ|จำนวน|ราคา|รวม|lank|item|quantity|price|total/i.test(line)) {
      // ตรวจสอบว่าบรรทัดถัดไปมีตัวเลข (เป็นรายการสินค้า)
      const nextLine = lines[i + 1] || '';
      if (/\d+/.test(nextLine) && !/^(รวม|ยอด|total|subtotal)/i.test(nextLine)) {
        itemSectionStart = i + 1; // เริ่มจากบรรทัดถัดไป
        console.log(`  Found table header at line ${i}, starting items at line ${itemSectionStart}`);
        break;
      }
    }
  }
  
  // หาจุดสิ้นสุด
  for (let i = itemSectionStart; i < lines.length; i++) {
    const line = lines[i];
    if (/ยอด|รวม|total|subtotal|รวมทั้งสิ้น|รวมสุทธิ|vat|ภาษี|total amount|amount due/i.test(line)) {
      itemSectionEnd = i;
      break;
    }
  }
  
  console.log(`Item section: lines ${itemSectionStart} to ${itemSectionEnd}`);
  
  // ตรวจสอบแต่ละบรรทัดในส่วนสินค้า
  for (let i = itemSectionStart; i < itemSectionEnd; i++) {
    const line = lines[i];
    
    // ข้ามบรรทัดที่ไม่น่าจะเป็นสินค้า
    if (/^[\d\s\-\.:]+$/.test(line) || // ตัวเลขล้วนๆ
        /^(วันที่|date|time|เวลา|tel|โทร|tax|vat|ภาษี|receipt|บิล|bill|invoice|pos|terminal|store|ร้าน|shop|table|โต๊ะ|tran|id)/i.test(line) ||
        line.length < 2 || // สั้นเกินไป
        /^[^\wก-๙@]/.test(line) || // ขึ้นต้นด้วยอักขระพิเศษ (ยกเว้น @)
        /^[#\*\-=]+$/.test(line) || // เป็นเส้นหรือสัญลักษณ์
        /^(เครื่องดื่ม|อาหาร|drinks|food|รวม|ยอด|total|subtotal|vat|ภาษี)/i.test(line) || // หัวข้อหมวดหมู่
        /ส่วนลด|discount|service charge|serv|svc|charge/i.test(line) // **EXCLUDE DISCOUNTS & CHARGES**
       ) { 
      continue;
    }
    
    // ----------------------------------------------------------------------
    // Pattern Specific for "Item Qty UnitPrice Total" (Standard Receipt)
    // รองรับเคส: "ItemName 1 179.00 179.00"
    // Regex: (Name) (Qty) (UnitPrice) (Total)
    // ----------------------------------------------------------------------
    const standardTableMatch = line.match(/^(.+?)\s+(\d+)\s+([\d,]+(?:\.\d{0,2})?)\s+([\d,]+(?:\.\d{0,2})?)$/);
    if (standardTableMatch) {
        let itemName = standardTableMatch[1].trim();
        // Clean up leading noise (numbers, dots, etc.) from item name
        itemName = itemName.replace(/^[\d\W_]+/, '').trim();
        if (itemName.length === 0) itemName = standardTableMatch[1].trim(); // Revert if empty

        const qty = parseFloat(standardTableMatch[2]);
        let unitPrice = parseFloat(standardTableMatch[3].replace(/,/g, ''));
        let total = parseFloat(standardTableMatch[4].replace(/,/g, ''));

        let calculated = qty * unitPrice;
        
        // *** LOGIC FOR MISSING DECIMAL POINT ***
        
        // Case A: Total is inflated (1500 instead of 15.00)
        if (total > 100 && Math.abs(total/100 - calculated) < 1) {
            console.log(`  Fixing missing decimal in Total: ${total} -> ${total/100}`);
            total = total / 100;
        } 
        
        // Case B: UnitPrice is inflated (1500 instead of 15.00)
        else if (unitPrice > 100 && Math.abs(total - (qty * (unitPrice/100))) < 1) {
             console.log(`  Fixing missing decimal in UnitPrice: ${unitPrice} -> ${unitPrice/100}`);
             unitPrice = unitPrice / 100;
        }

        // Case C: BOTH are inflated (e.g. 1500 1500 -> 15.00 15.00)
        else if (total > 100 && unitPrice > 100 && total % 100 === 0 && unitPrice % 100 === 0) {
             // Heuristic: If it looks like integer 1500 but generally prices are X.00
             // and total == unitPrice * qty (ignoring decimals)
             const testTotal = total / 100;
             const testUnit = unitPrice / 100;
             if (Math.abs(testTotal - (qty * testUnit)) < 1) {
                 console.log(`  Fixing missing decimal in BOTH: ${total} -> ${testTotal}`);
                 total = testTotal;
                 unitPrice = testUnit;
             }
        }

        // Re-calculate to be sure
        calculated = qty * unitPrice;

        // Tolerance check (1% or 1 unit)
        if (Math.abs(total - calculated) < Math.max(1, calculated * 0.01)) {
             lineItems.push({
                itemName,
                quantity: qty,
                unitPrice,
                amount: total,
                category: autoCategorizeItem(itemName)
            });
            console.log(`  ✓ Pattern Standard Table: "${itemName}" ${qty} x ${unitPrice} = ${total}`);
            continue;
        }
    }


    // ลองหา pattern ต่างๆ
    // Pattern 1: "ชื่อสินค้า    10.00" หรือ "ชื่อสินค้า    1 x 10.00"
    let match = line.match(/^(.+?)\s+(\d+(?:\.\d{2})?)\s*(?:x\s*(\d+(?:\.\d{2})?))?\s*(?:=\s*(\d+(?:\.\d{2})?))?$/i);
    if (match) {
      const itemName = match[1].trim();
      let price1 = parseFloat(match[2]);
      const quantity = match[3] ? parseFloat(match[3]) : 1;
      let total = match[4] ? parseFloat(match[4]) : (price1 * quantity);

      // Fix missing decimal point for Pattern 1
      if (price1 > 100 && !line.includes('.')) {          
          // Heuristic: If it looks like integer 1500 but implies 15.00
           // Could be risky, apply only if total confirms it or it's standalone
          if (match[3] && match[4]) {
              // We have all components to verify
          } else {
             // Solo price: verify logic?
             // Maybe skip safe check here to avoid breaking valid high prices
          }
      }

      // ตรวจสอบว่า price1 เป็นราคาต่อหน่วยหรือราคารวม
      if (match[3] && match[4]) {
        // มีรูปแบบ "ชื่อ ราคาต่อหน่วย x จำนวน = รวม"
        const unitPrice = price1;
        lineItems.push({
          itemName,
          quantity,
          unitPrice,
          amount: total,
          category: autoCategorizeItem(itemName)
        });
      } else if (match[3]) {
        // มีรูปแบบ "ชื่อ จำนวน x ราคาต่อหน่วย"
        const unitPrice = price1;
        lineItems.push({
          itemName,
          quantity,
          unitPrice,
          amount: unitPrice * quantity,
          category: autoCategorizeItem(itemName)
        });
      } else {
        // มีรูปแบบ "ชื่อ ราคารวม" (ไม่มีจำนวน)
        lineItems.push({
          itemName,
          quantity: 1,
          unitPrice: price1,
          amount: price1,
          category: autoCategorizeItem(itemName)
        });
      }
      continue;
    }
    
    // Pattern 2: "ชื่อสินค้า    1    10.00    10.00" (จำนวน ราคาต่อหน่วย ราคารวม)
    // รองรับ: "แก๊สโซฮอล 91    64.52    31.00    2,000.00" (รูปแบบตาราง Caltex)
    match = line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d{2})?)\s+([\d,]+(?:\.\d{2})?)$/);
    if (match) {
      const itemName = match[1].trim();
      const qty = parseFloat(match[2]);
      const unitPrice = parseFloat(match[3]);
      const totalStr = match[4].replace(/,/g, '');
      const total = parseFloat(totalStr);
      
      // ตรวจสอบความสมเหตุสมผล
      if (qty > 0 && qty <= 10000 && unitPrice > 0 && unitPrice < 100000 && total > 0 && total < 1000000) {
        // ตรวจสอบว่าคำนวณถูกต้อง (ยอมให้ต่างกันไม่เกิน 1% สำหรับจำนวนมาก)
        const calculatedTotal = qty * unitPrice;
        const diff = Math.abs(total - calculatedTotal);
        const tolerance = Math.max(1, calculatedTotal * 0.01); // 1% หรืออย่างน้อย 1 บาท
        
        if (diff <= tolerance) {
          lineItems.push({
            itemName,
            quantity: qty,
            unitPrice,
            amount: total,
            category: autoCategorizeItem(itemName)
          });
          console.log(`  ✓ Pattern 2 (Table): "${itemName}" ${qty} x ${unitPrice} = ${total}`);
          continue;
        } else {
          console.log(`  ⚠ Pattern 2 calculation mismatch: "${itemName}" ${qty} x ${unitPrice} = ${total} (calculated: ${calculatedTotal})`);
        }
      }
    }
    
    // Pattern 2b: "ชื่อสินค้า    จำนวน    ราคา    รวม" (มีช่องว่างมาก - รูปแบบตาราง)
    match = line.match(/^(.+?)\s{2,}(\d+(?:\.\d+)?)\s{2,}(\d+(?:\.\d{2})?)\s{2,}([\d,]+(?:\.\d{2})?)$/);
    if (match) {
      const itemName = match[1].trim();
      const qty = parseFloat(match[2]);
      const unitPrice = parseFloat(match[3]);
      const totalStr = match[4].replace(/,/g, '');
      const total = parseFloat(totalStr);
      
      if (qty > 0 && qty <= 10000 && unitPrice > 0 && unitPrice < 100000 && total > 0 && total < 1000000) {
        const calculatedTotal = qty * unitPrice;
        const diff = Math.abs(total - calculatedTotal);
        const tolerance = Math.max(1, calculatedTotal * 0.01);
        
        if (diff <= tolerance) {
          lineItems.push({
            itemName,
            quantity: qty,
            unitPrice,
            amount: total,
            category: autoCategorizeItem(itemName)
          });
          console.log(`  ✓ Pattern 2b (Table Spaced): "${itemName}" ${qty} x ${unitPrice} = ${total}`);
          continue;
        }
      }
    }
    
    // Pattern 3a: "ชื่อสินค้า @ 10.00 x 1 = 10.00" (รูปแบบเก่า)
    match = line.match(/^(.+?)\s+@\s+(\d+(?:\.\d{2})?)\s+x\s+(\d+(?:\.\d{2})?)\s+=\s+(\d+(?:\.\d{2})?)$/i);
    if (match) {
      const itemName = match[1].trim();
      const unitPrice = parseFloat(match[2]);
      const quantity = parseFloat(match[3]);
      const total = parseFloat(match[4]);
      
      lineItems.push({
        itemName,
        quantity,
        unitPrice,
        amount: total,
        category: autoCategorizeItem(itemName)
      });
      console.log(`  ✓ Pattern 3a: "${itemName}" x${quantity} @ ${unitPrice} = ${total}`);
      continue;
    }
    
    // Pattern 3b: "ชื่อสินค้า 1 @ 15.00 = 15.00" (รูปแบบ BK, 7-11)
    match = line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+@\s+(\d+(?:\.\d{2})?)\s+=\s+(\d+(?:\.\d{2})?)$/i);
    if (match) {
      const itemName = match[1].trim();
      const quantity = parseFloat(match[2]);
      const unitPrice = parseFloat(match[3]);
      const total = parseFloat(match[4]);
      
      // ตรวจสอบความสมเหตุสมผล
      if (quantity > 0 && quantity <= 1000 && unitPrice > 0 && unitPrice < 100000 && total > 0 && total < 100000) {
        // ตรวจสอบว่าคำนวณถูกต้อง (ยอมให้ต่างกันไม่เกิน 0.01 หรือ 1%)
        const calculatedTotal = quantity * unitPrice;
        const diff = Math.abs(total - calculatedTotal);
        if (diff < 0.01 || (calculatedTotal > 0 && diff / calculatedTotal < 0.01)) {
          lineItems.push({
            itemName,
            quantity,
            unitPrice,
            amount: total,
            category: autoCategorizeItem(itemName)
          });
          console.log(`  ✓ Pattern 3b (BK): "${itemName}" ${quantity} @ ${unitPrice} = ${total}`);
          continue;
        } else {
          console.log(`  ⚠ Pattern 3b calculation mismatch: "${itemName}" ${quantity} @ ${unitPrice} = ${total} (calculated: ${calculatedTotal})`);
        }
      } else {
        console.log(`  ⚠ Pattern 3b validation failed: "${itemName}" qty=${quantity} price=${unitPrice} total=${total}`);
      }
    }
    
    // Pattern 3c: "ชื่อสินค้า 2 @ 15.00 = 30.00" (จำนวนมากกว่า 1)
    match = line.match(/^(.+?)\s+(\d+)\s+@\s+(\d+(?:\.\d{2})?)\s+=\s+(\d+(?:\.\d{2})?)$/);
    if (match) {
      const itemName = match[1].trim();
      const quantity = parseFloat(match[2]);
      const unitPrice = parseFloat(match[3]);
      const total = parseFloat(match[4]);
      
      if (quantity > 0 && unitPrice > 0 && total > 0 && Math.abs(total - (quantity * unitPrice)) < 0.01) {
        lineItems.push({
          itemName,
          quantity,
          unitPrice,
          amount: total,
          category: autoCategorizeItem(itemName)
        });
        console.log(`  ✓ Pattern 3c: "${itemName}" ${quantity} @ ${unitPrice} = ${total}`);
        continue;
      }
    }
    
    // Pattern 4: ลองหาแค่ชื่อสินค้าและราคา (แบบง่าย) - รองรับหลายรูปแบบ
    // รูปแบบ: "ชื่อสินค้า 10.00" หรือ "ชื่อสินค้า 10" หรือ "ชื่อสินค้า 10.50 ฿"
    const pricePatterns = [
      /(.+?)\s+(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:บาท|฿|baht|thb)?$/i,
      /(.+?)\s+(\d+\.\d{2})$/,
      /(.+?)\s+(\d{2,})\s*$/  // ราคา 2 หลักขึ้นไป (อาจไม่มีทศนิยม)
    ];
    
    for (const pattern of pricePatterns) {
      const priceMatch = line.match(pattern);
      if (priceMatch) {
        const itemName = priceMatch[1].trim();
        const priceStr = priceMatch[2].replace(/,/g, '');
        let price = parseFloat(priceStr);

        // Fix missing decimal point for simple items
        // Heuristic: If price > 1000 and the name looks like a small item (e.g., Lighter)
        // This is hard to generalize safely without product knowledge.
        // But if we see '1500' for 'Lighter' ( ไฟแช็ค ), it's definitely 15.00
        if (price > 500 && !/\.\d{2}/.test(line)) {
            // Apply aggressive decimal fix if it looks like XX00 -> XX.00
            if (price % 100 === 0) {
                 price = price / 100;
            }
        }
        
        // ตรวจสอบว่าเป็นราคาที่สมเหตุสมผล
        if (price > 0 && price < 100000 && itemName.length >= 2 && itemName.length <= 100) {
          // ตรวจสอบว่า itemName ไม่ใช่แค่ตัวเลข
          if (!/^\d+$/.test(itemName) && !/^[\d\s\.]+$/.test(itemName)) {
            lineItems.push({
              itemName,
              quantity: 1,
              unitPrice: price,
              amount: price,
              category: autoCategorizeItem(itemName)
            });
            console.log(`  ✓ Extracted: "${itemName}" - ${price} THB`);
            break; // หาเจอแล้วหยุด
          }
        }
      }
    }
    
    // Pattern 5: รูปแบบ "ชื่อสินค้า x2 20.00" หรือ "ชื่อสินค้า 2x 20.00"
    const qtyPattern = line.match(/^(.+?)\s+(?:x|×)\s*(\d+)\s+(\d+(?:\.\d{2})?)$/i);
    if (qtyPattern) {
      const itemName = qtyPattern[1].trim();
      const quantity = parseFloat(qtyPattern[2]);
      const total = parseFloat(qtyPattern[3]);
      
      if (itemName.length >= 2 && quantity > 0 && total > 0 && total < 100000) {
        lineItems.push({
          itemName,
          quantity,
          unitPrice: total / quantity,
          amount: total,
          category: autoCategorizeItem(itemName)
        });
        console.log(`  ✓ Extracted: "${itemName}" x${quantity} = ${total} THB`);
        continue;
      }
    }
  }
  
  // กรองรายการที่ซ้ำซ้อนหรือไม่สมเหตุสมผล
  const filtered = lineItems.filter((item, index, self) => {
    // ลบรายการที่ชื่อสินค้าสั้นเกินไปหรือเป็นตัวเลขล้วนๆ
    if (item.itemName.length < 2 || /^\d+$/.test(item.itemName)) {
      return false;
    }
    
    // ลบรายการที่ราคาไม่สมเหตุสมผล
    if (item.amount <= 0 || item.amount > 100000 || item.unitPrice <= 0 || item.unitPrice > 100000) {
      return false;
    }
    
    // ลบรายการที่ซ้ำซ้อน (ชื่อสินค้าเหมือนกันและราคาใกล้เคียง)
    const duplicate = self.findIndex((other, otherIndex) => 
      otherIndex < index &&
      other.itemName.toLowerCase() === item.itemName.toLowerCase() &&
      Math.abs(other.amount - item.amount) < 0.01
    );
    return duplicate === -1;
  });
  
  console.log(`Extracted ${filtered.length} line items from ${lineItems.length} candidates`);
  console.log('Line items:', filtered.map(item => `${item.itemName} - ${item.amount} THB`));
  
  return filtered;
}

/**
 * ดึงข้อมูลจากข้อความที่ OCR อ่านได้
 */
function extractReceiptData(text: string): {
  amount: number;
  date: string | null;
  merchantName: string | null;
  lineItems: ReceiptLineItem[];
} {
  let amount = 0;
  let date: string | null = null;
  let merchantName: string | null = null;

  // หาราคา (รูปแบบ: จำนวนเงิน, รวม, total, บาท, ฿)
  // เพิ่มรูปแบบสำหรับ "ยอดชำระสุทธิ" และรูปแบบอื่นๆ
  const amountPatterns = [
    /(?:ยอดชำระสุทธิ|ยอดสุทธิ|ยอดรวม|รวม|total|amount|total amount)[\s:]*([\d,]+\.?\d{0,2})/i,
    /([\d,]+\.?\d{2})[\s]*(?:บาท|฿|baht|THB)/i,
    /(?:ราคา|price)[\s:]*([\d,]+\.?\d*)/i,
    /\b([\d,]{3,}\.?\d{0,2})\s*(?:บาท|฿)/i, // ตัวเลข 3 หลักขึ้นไป + บาท
    // หาเลขทศนิยม 2 ตำแหน่งที่อยู่ท้ายสุด (มักจะเป็นยอดรวม)
    /([\d,]+\.\d{2})(?:\s|$)/,
  ];

  // หาราคาจาก patterns
  for (const pattern of amountPatterns) {
    const matches = text.matchAll(new RegExp(pattern, 'gi'));
    for (const match of matches) {
      const amountStr = match[1].replace(/,/g, '');
      const parsedAmount = parseFloat(amountStr);
      if (parsedAmount > 0 && parsedAmount < 10000000) { // จำกัดไม่เกิน 10 ล้าน
        // เลือกยอดที่มากที่สุด (มักจะเป็นยอดรวม)
        if (parsedAmount > amount) {
          amount = parsedAmount;
        }
      }
    }
  }
  
  // ถ้ายังหาไม่เจอ ลองหาจากบรรทัดที่มีคำว่า "ยอด" หรือ "รวม"
  if (amount === 0) {
    const lines = text.split('\n');
    for (const line of lines) {
      if (/ยอด|รวม|total/i.test(line)) {
        const match = line.match(/([\d,]+\.?\d{0,2})/);
        if (match) {
          const amountStr = match[1].replace(/,/g, '');
          const parsedAmount = parseFloat(amountStr);
          if (parsedAmount > 0 && parsedAmount < 10000000) {
            amount = parsedAmount;
            break;
          }
        }
      }
    }
  }

  // หาวันที่ (รูปแบบ: DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, วันที่)
  const datePatterns = [
    /(?:วันที่|date|วัน)[\s:]*(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/i,
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
    /(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/,
  ];

  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      let day: number, month: number, year: number;
      
      if (match[0].includes('-') && match[1].length === 4) {
        // YYYY-MM-DD
        year = parseInt(match[1]);
        month = parseInt(match[2]);
        day = parseInt(match[3]);
      } else {
        // DD/MM/YYYY or DD-MM-YYYY
        day = parseInt(match[1]);
        month = parseInt(match[2]);
        year = parseInt(match[3]);
        if (year < 100) {
          year = year < 50 ? 2000 + year : 1900 + year;
        }
      }

      // ตรวจสอบความถูกต้องของวันที่
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
        date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        break;
      }
    }
  }

  // หาชื่อร้าน (มักจะอยู่บรรทัดแรกๆ หรือมีคำว่า "ร้าน", "shop", "store")
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  // รายชื่อร้านที่รู้จัก (เพื่อแก้ไข OCR errors)
  const knownMerchants: { [key: string]: string } = {
    'caltex': 'CALTEX',
    'cal tex': 'CALTEX',
    '7-11': '7-ELEVEN',
    'seven': '7-ELEVEN',
    'เซเว่น': '7-ELEVEN',
    'bk': 'BK',
    'big c': 'Big C',
    'tesco': 'Tesco Lotus',
    'lotus': 'Tesco Lotus',
    'makro': 'Makro',
    'central': 'Central',
    'robinson': 'Robinson',
    'the mall': 'The Mall',
    'tops': 'Tops',
    'foodland': 'Foodland',
    'maxvalu': 'MaxValu',
    'family mart': 'FamilyMart',
    'lawson': 'Lawson 108',
    'watsons': "Watson's",
    'boots': "Boots"
  };
  
  // ลองหาชื่อร้านที่รู้จักก่อน
  const textLower = text.toLowerCase();
  for (const [key, value] of Object.entries(knownMerchants)) {
    if (textLower.includes(key)) {
      merchantName = value;
      console.log(`  ✓ Found known merchant: ${value}`);
      break;
    }
  }
  
  // ถ้ายังไม่เจอ ลองหาจากบรรทัดแรกๆ (มักจะเป็นชื่อร้าน)
  // ใช้ scoring system เพื่อเลือกชื่อร้านที่ดีที่สุด
  let bestMerchant: { name: string; score: number } | null = null;
  
  // คำที่มักจะไม่ใช่ชื่อร้าน
  const excludeKeywords = /TEL|TAX|POS|ID|โทร|เลข|บิล|bill|table|โต๊ะ|พนักงาน|employee|วันที่|date|เวลา|time|address|ที่อยู่|อาคาร|building|ห้างหุ้นส่วน|limited|partnership/i;
  
  // คำที่บ่งบอกว่าเป็นชื่อร้าน
  const merchantKeywords = /ร้าน|shop|store|restaurant|restaurant|company|บริษัท/i;
  
  for (let i = 0; i < Math.min(15, lines.length); i++) {
    const line = lines[i];
    
    // ข้ามบรรทัดที่เป็นตัวเลขล้วนๆ, วันที่, หรือมีคำที่ไม่ใช่ชื่อร้าน
    if (/^\d+$/.test(line) || 
        /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(line) ||
        excludeKeywords.test(line)) {
      continue;
    }
    
    // นับตัวอักษรที่ไม่ใช่ตัวเลขและ whitespace
    const nonNumericChars = line.replace(/[\d\s\-\.:]/g, '').length;
    const totalChars = line.replace(/\s/g, '').length;
    if (totalChars === 0) continue;
    
    const numericRatio = (line.match(/\d/g) || []).length / totalChars;
    
    // คะแนน: ยิ่งมีตัวอักษรมาก, ยิ่งมีตัวเลขน้อย, ยิ่งอยู่บรรทัดแรก = คะแนนสูง
    if (nonNumericChars >= 3 && line.length <= 60 && line.length >= 2 && numericRatio < 0.3) {
      let score = nonNumericChars * 15; // ตัวอักษรมาก = คะแนนสูง (เพิ่มน้ำหนัก)
      score -= i * 8; // ยิ่งอยู่บรรทัดแรก = คะแนนสูง (เพิ่มน้ำหนัก)
      score -= numericRatio * 150; // ยิ่งมีตัวเลขน้อย = คะแนนสูง (เพิ่มน้ำหนัก)
      
      // เพิ่มคะแนนถ้ามีคำว่า "ร้าน" หรือชื่อร้านทั่วไป
      if (merchantKeywords.test(line)) {
        score += 80; // เพิ่มคะแนนมากขึ้น
      }
      
      // เพิ่มคะแนนถ้าไม่มีคำที่มักจะไม่ใช่ชื่อร้าน
      if (!excludeKeywords.test(line)) {
        score += 40;
      }
      
      // เพิ่มคะแนนถ้าบรรทัดแรกๆ (0-3)
      if (i < 4) {
        score += 50;
      }
      
      // ลดคะแนนถ้ามีตัวเลขเยอะ
      if (numericRatio > 0.1) {
        score -= 30;
      }
      
      if (!bestMerchant || score > bestMerchant.score) {
        bestMerchant = { name: line, score };
      }
    }
  }
  
  if (bestMerchant) {
    merchantName = bestMerchant.name;
  }
  
  // ถ้ายังหาไม่เจอ ลองหาแบบมีคำนำหน้า
  if (!merchantName) {
    const merchantPatterns = [
      /(?:ร้าน|shop|store|บริษัท|company)[\s:]*([A-Za-zก-๙\s]{2,40})/i,
    ];
    
    for (const pattern of merchantPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const candidate = match[1].trim();
        if (candidate.length >= 2 && candidate.length <= 50 && !/^\d+$/.test(candidate)) {
          merchantName = candidate;
          break;
        }
      }
    }
  }
  
  // ทำความสะอาดชื่อร้าน: ลบคำที่ไม่จำเป็น
  if (merchantName) {
    // ลบคำนำหน้าที่อาจติดมา
    merchantName = merchantName.replace(/^(ร้าน|shop|store|บริษัท|company|ห้างหุ้นส่วน)[\s:]*/i, '').trim();
    // ลบคำท้ายที่ไม่จำเป็น (เช่น สาขา, branch, ที่อยู่)
    merchantName = merchantName.replace(/[\s]*(สาขา|branch|สาขา\d+|สำนักงานใหญ่|head office|ที่อยู่|address).*$/i, '').trim();
    // ลบ whitespace เกิน
    merchantName = merchantName.replace(/\s+/g, ' ').trim();
    
    // ลบอักขระพิเศษที่ OCR อ่านผิด (เช่น |, ||, ตัวเลขที่อ่านผิด)
    merchantName = merchantName.replace(/[|]{1,}/g, ' ').trim();
    merchantName = merchantName.replace(/[๐-๙]/g, '').trim(); // ลบตัวเลขไทยที่อ่านผิด
    merchantName = merchantName.replace(/^\d+\s+/, '').trim(); // ลบตัวเลขที่ขึ้นต้น
    
    // แก้ไขข้อผิดพลาดที่พบบ่อยใน OCR ภาษาไทย
    const commonOCRCorrections: { [key: string]: string } = {
      'เสอก': 'ฮอก',  // เสอกไกโด -> ฮอกไกโด
      'เสอ': 'ฮอ',    // เสอ -> ฮอ
      'เส': 'ฮ',      // เส -> ฮ (ในบางกรณี)
      'oo ew': 'CALTEX', // OCR error
      '๓๓': '', // ตัวเลขไทยที่อ่านผิด
      'ซู๓': 'CALTEX', // OCR error
    };
    
    // แก้ไขข้อผิดพลาดที่พบบ่อย
    for (const [wrong, correct] of Object.entries(commonOCRCorrections)) {
      if (merchantName.toLowerCase().includes(wrong.toLowerCase())) {
        if (correct) {
          merchantName = merchantName.replace(new RegExp(wrong, 'gi'), correct);
        } else {
          merchantName = merchantName.replace(new RegExp(wrong, 'gi'), '');
        }
      }
    }
    
    // ถ้าชื่อร้านสั้นเกินไปหรือมีอักขระแปลกๆ มากเกินไป ให้ใช้ชื่อที่รู้จักแทน
    if (merchantName.length < 2 || /^[^\wก-๙]+$/.test(merchantName)) {
      // ลองหาชื่อร้านที่รู้จักอีกครั้ง
      const textLower = text.toLowerCase();
      for (const [key, value] of Object.entries(knownMerchants)) {
        if (textLower.includes(key)) {
          merchantName = value;
          break;
        }
      }
    }
    
    // ทำความสะอาดอีกครั้ง
    merchantName = merchantName.replace(/\s+/g, ' ').trim();
  }

  // ดึงรายการสินค้า
  const lineItems = extractLineItems(text);
  
  // ถ้ายังไม่มียอดรวม แต่มีรายการสินค้า ให้คำนวณยอดรวมจากรายการ
  if (amount === 0 && lineItems.length > 0) {
    amount = lineItems.reduce((sum, item) => sum + item.amount, 0);
  }
  
  return { amount, date, merchantName, lineItems };
}

