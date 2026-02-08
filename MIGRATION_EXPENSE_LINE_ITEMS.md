# Expense Line Items Migration Guide

## 概述
ระบบ Expense OCR ได้รับการอัพเดทให้สามารถดึงรายการสินค้าทุกบรรทัดจากใบเสร็จและจำแนกหมวดหมู่อัตโนมัติ

## 数据库变更
1. เพิ่ม model `ExpenseLineItem` ใน schema.prisma
2. เพิ่ม relation จาก `Expense` ไปยัง `ExpenseLineItem`

## Migration Steps

### 1. Generate Prisma Migration
```bash
cd hrplatformbackend
npx prisma migrate dev --name add_expense_line_items
```

### 2. (Optional) Generate Prisma Client
```bash
npx prisma generate
```

## 新功能

### Backend
- ✅ OCR Service: ดึงรายการสินค้าทุกบรรทัดจากใบเสร็จ
- ✅ Auto-categorization: จำแนกหมวดหมู่อัตโนมัติ (FOOD, TRAVEL, OFFICE_SUPPLIES, ACCOMMODATION, OTHER)
- ✅ Expense Controller: รองรับการบันทึกรายการสินค้า

### Mobile App
- ✅ แสดงรายการสินค้าที่ดึงมาจาก OCR
- ✅ แก้ไขรายการสินค้า (จำนวน, ราคา, หมวดหมู่)
- ✅ ลบรายการสินค้า
- ✅ คำนวณยอดรวมอัตโนมัติ

## API Changes

### POST /api/ocr/scan-receipt
Response เพิ่ม field:
```json
{
  "lineItems": [
    {
      "itemName": "ชื่อสินค้า",
      "quantity": 1,
      "unitPrice": 10.00,
      "amount": 10.00,
      "category": "FOOD"
    }
  ]
}
```

### POST /api/expenses
Request body เพิ่ม field (optional):
```json
{
  "lineItems": [
    {
      "itemName": "ชื่อสินค้า",
      "quantity": 1,
      "unitPrice": 10.00,
      "amount": 10.00,
      "category": "FOOD"
    }
  ]
}
```

## 测试建议

1. ทดสอบ OCR ด้วยใบเสร็จ 7-11
2. ตรวจสอบว่าระบบดึงรายการสินค้าได้ครบถ้วน
3. ตรวจสอบการจำแนกหมวดหมู่อัตโนมัติ
4. ทดสอบการแก้ไขและลบรายการสินค้า
5. ตรวจสอบการคำนวณยอดรวม

## Notes

- ระบบรองรับทั้งภาษาไทยและอังกฤษ
- Auto-categorization ใช้ keyword matching
- สามารถแก้ไขหมวดหมู่ได้ manual ใน UI

