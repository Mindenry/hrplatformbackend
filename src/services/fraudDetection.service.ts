import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface FraudCheckResult {
  isFraud: boolean;
  warnings: string[];
  riskLevel: 'low' | 'medium' | 'high';
}

/**
 * ตรวจสอบ fraud สำหรับค่าใช้จ่าย
 */
export async function checkExpenseFraud(
  userId: number,
  amount: number,
  receiptDate: Date | string,
  category?: string
): Promise<FraudCheckResult> {
  const warnings: string[] = [];
  let riskLevel: 'low' | 'medium' | 'high' = 'low';

  // 1. ตรวจสอบวันที่ในใบเสร็จเก่าเกิน 30 วัน
  const receiptDateObj = typeof receiptDate === 'string' ? new Date(receiptDate) : receiptDate;
  const today = new Date();
  const daysDiff = Math.floor((today.getTime() - receiptDateObj.getTime()) / (1000 * 60 * 60 * 24));

  if (daysDiff > 30) {
    warnings.push(`ใบเสร็จมีอายุเก่าเกิน 30 วัน (${daysDiff} วัน)`);
    riskLevel = 'high';
  } else if (daysDiff > 14) {
    warnings.push(`ใบเสร็จมีอายุ ${daysDiff} วัน (ควรส่งภายใน 30 วัน)`);
    if (riskLevel === 'low') riskLevel = 'medium';
  }

  // 2. ตรวจสอบยอดเงินสูงผิดปกติ
  // หาค่าเฉลี่ยและค่าเบี่ยงเบนมาตรฐานของค่าใช้จ่ายของผู้ใช้
  const userExpenses = await prisma.expense.findMany({
    where: {
      userId,
      status: { in: ['APPROVED', 'PAID'] }
    },
    select: {
      amount: true
    }
  });

  if (userExpenses.length > 0) {
    const amounts = userExpenses.map(e => e.amount);
    const avgAmount = amounts.reduce((sum, a) => sum + a, 0) / amounts.length;
    const variance = amounts.reduce((sum, a) => sum + Math.pow(a - avgAmount, 2), 0) / amounts.length;
    const stdDev = Math.sqrt(variance);

    // ถ้ายอดเงินสูงกว่า 3 เท่าของค่าเบี่ยงเบนมาตรฐาน หรือสูงกว่า 50,000 บาท
    const threshold = Math.max(avgAmount + (3 * stdDev), 50000);

    if (amount > threshold) {
      warnings.push(`ยอดเงินสูงผิดปกติ (${amount.toLocaleString()} บาท) เมื่อเทียบกับค่าใช้จ่ายเฉลี่ย (${avgAmount.toLocaleString()} บาท)`);
      if (riskLevel !== 'high') riskLevel = 'high';
    } else if (amount > avgAmount * 2 && amount > 20000) {
      warnings.push(`ยอดเงินสูงกว่าค่าเฉลี่ยมาก (${amount.toLocaleString()} บาท)`);
      if (riskLevel === 'low') riskLevel = 'medium';
    }
  } else {
    // ถ้ายังไม่มีประวัติค่าใช้จ่าย และยอดเงินสูง
    if (amount > 50000) {
      warnings.push(`ยอดเงินสูงมาก (${amount.toLocaleString()} บาท) สำหรับผู้ใช้ที่ยังไม่มีประวัติค่าใช้จ่าย`);
      riskLevel = 'medium';
    }
  }

  // 3. ตรวจสอบความถี่ในการส่งค่าใช้จ่าย (ถ้าส่งบ่อยเกินไป)
  const recentExpenses = await prisma.expense.count({
    where: {
      userId,
      createdAt: {
        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 วันล่าสุด
      }
    }
  });

  if (recentExpenses > 10) {
    warnings.push(`มีการส่งค่าใช้จ่ายบ่อยเกินไป (${recentExpenses} รายการใน 7 วันล่าสุด)`);
    if (riskLevel === 'low') riskLevel = 'medium';
  }

  // 4. ตรวจสอบยอดรวมในเดือนนี้
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthlyExpenses = await prisma.expense.findMany({
    where: {
      userId,
      createdAt: {
        gte: firstDayOfMonth
      },
      status: { in: ['PENDING', 'APPROVED', 'PAID'] }
    },
    select: {
      amount: true
    }
  });

  const monthlyTotal = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0) + amount;
  
  if (monthlyTotal > 100000) {
    warnings.push(`ยอดรวมค่าใช้จ่ายในเดือนนี้สูงมาก (${monthlyTotal.toLocaleString()} บาท)`);
    if (riskLevel === 'low') riskLevel = 'medium';
  }

  return {
    isFraud: warnings.length > 0 && riskLevel === 'high',
    warnings,
    riskLevel
  };
}

