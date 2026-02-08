# Debug OCR Line Items

## วิธีตรวจสอบว่า OCR ดึงรายการสินค้าได้หรือไม่

### 1. ตรวจสอบ Backend Logs

เมื่อสแกนใบเสร็จ ดู logs ใน backend console:

```
=== OCR Line Items Extraction ===
Total lines: 25
Item section: lines 3 to 18
  ✓ Pattern 3b (BK): "coke" 1 @ 15.00 = 15.00
  ✓ Pattern 3b (BK): "LEO" 1 @ 69.00 = 69.00
  ✓ Pattern 3b (BK): "น้ำ" 2 @ 15.00 = 30.00
Extracted 15 line items from 20 candidates
```

### 2. ตรวจสอบ API Response

ดู response จาก `/api/ocr/scan-receipt`:

```json
{
  "success": true,
  "amount": 1300.00,
  "lineItems": [
    {
      "itemName": "coke",
      "quantity": 1,
      "unitPrice": 15.00,
      "amount": 15.00,
      "category": "FOOD"
    }
  ]
}
```

### 3. ตรวจสอบ Frontend Console

ดู console.log ใน mobile app:

```javascript
console.log('OCR Result:', JSON.stringify(ocrResult, null, 2));
```

### 4. ปัญหาที่พบบ่อย

#### ไม่พบรายการสินค้า
- ตรวจสอบว่า OCR อ่านข้อความได้หรือไม่ (ดู `text` field)
- ตรวจสอบว่า pattern matching ตรงกับรูปแบบใบเสร็จหรือไม่
- ดู logs ใน backend ว่ามี pattern match หรือไม่

#### Pattern ไม่ Match
รูปแบบที่รองรับ:
- ✅ `coke 1 @ 15.00 = 15.00` (Pattern 3b)
- ✅ `ชื่อสินค้า @ 10.00 x 1 = 10.00` (Pattern 3a)
- ✅ `ชื่อสินค้า 10.00` (Pattern 4)

#### Frontend ไม่แสดง
- ตรวจสอบว่า `ocrResult.lineItems` มีข้อมูลหรือไม่
- ตรวจสอบว่า `lineItems.length > 0` หรือไม่
- ตรวจสอบ console.log ใน mobile app

### 5. Test Pattern

ลองทดสอบ pattern ด้วย regex:

```javascript
const line = "coke 1 @ 15.00 = 15.00";
const match = line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+@\s+(\d+(?:\.\d{2})?)\s+=\s+(\d+(?:\.\d{2})?)$/i);
console.log(match); // ควรได้ match
```

### 6. แก้ไขปัญหา

ถ้ายังไม่ทำงาน:
1. ตรวจสอบ raw text จาก OCR
2. ดูว่าแต่ละบรรทัดเป็นอย่างไร
3. ปรับ pattern ให้ตรงกับรูปแบบจริง
4. เพิ่ม logging เพิ่มเติม

