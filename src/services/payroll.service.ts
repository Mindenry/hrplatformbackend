/**
 * คำนวณเงินเดือนตามหลักกฎหมายไทย
 * - ค่าจ้างรายวัน = เงินเดือน ÷ 30, รายชั่วโมง = ÷ 240 (พ.ร.บ.คุ้มครองแรงงาน)
 * - OT: วันทำงาน 1.5 เท่า, วันหยุดพักผ่อน/วันหยุดนักขัตฤกษ์ทำงานปกติ 2 เท่า, OT ในวันหยุด 3 เท่า
 * - ประกันสังคม 5% ฐาน 1,650–15,000
 * - ภาษีหัก ณ ที่จ่ายแบบประมาณการรายปี (ภ.ง.ด.1) พร้อมค่าลดหย่อนตามกฎหมาย
 */

export interface PayrollRules {
    socialSecurityRate: number;
    socialSecurityMaxBase: number;
    socialSecurityMinBase: number;
    otRateWeekday: number;
    otRateHoliday: number;
    otRateRestDay: number;
    workingDaysPerMonth: number;
    workingHoursPerDay: number;
    wageDaysPerMonth: number;
    lateGraceMinutes: number;
    lateDeductionPerMinute: number;
    personalAllowance: number;
    expenseAllowanceRate: number;
    expenseAllowanceMax: number;
    providentFundRate?: number;
}

/** ค่าลดหย่อนภาษีของพนักงานแต่ละคน (ต่อปี) */
export interface TaxProfile {
    spouse: boolean;
    children: number;
    parents: number;
    lifeInsurance: number;
    healthInsurance: number;
    mortgageInterest: number;
    declared: number;
}

export interface PayrollInput {
    baseSalary: number;
    overtimeWeekdayHours?: number;
    overtimeRestDayHours?: number;
    overtimeHolidayHours?: number;
    allowances?: number;
    bonus?: number;
    unpaidLeaveDays?: number;
    absentDays?: number;
    lateMinutes?: number;
    taxProfile?: Partial<TaxProfile>;
    /// ยอดสะสมต้นปี (ใช้วิธีภาษีแบบสะสมตาม ภ.ง.ด.1)
    yearToDate?: {
        gross: number;
        taxWithheld: number;
        monthsElapsed: number;
    };
}

export interface PayrollResult {
    baseSalary: number;
    overtimePay: number;
    allowances: number;
    bonus: number;
    grossSalary: number;
    unpaidLeaveDeduction: number;
    lateDeduction: number;
    socialSecurity: number;
    providentFund: number;
    personalIncomeTax: number;
    netSalary: number;
    breakdown: {
        dailyRate: number;
        hourlyRate: number;
        overtimeWeekdayHours: number;
        overtimeRestDayHours: number;
        overtimeHolidayHours: number;
        unpaidLeaveDays: number;
        absentDays: number;
        lateMinutes: number;
        taxableIncomePerYear: number;
        expenseAllowance: number;
        personalDeduction: number;
        spouseDeduction: number;
        childrenDeduction: number;
        parentsDeduction: number;
        insuranceDeduction: number;
        mortgageDeduction: number;
        socialSecurityPerYear: number;
        providentFundPerYear: number;
        declaredDeductions: number;
        taxBrackets: Array<{ from: number; to: number | null; rate: number; tax: number }>;
    };
}

export const DEFAULT_RULES: PayrollRules = {
    socialSecurityRate: 0.05,
    socialSecurityMaxBase: 15000,
    socialSecurityMinBase: 1650,
    otRateWeekday: 1.5,
    otRateHoliday: 3,
    otRateRestDay: 2,
    workingDaysPerMonth: 22,
    workingHoursPerDay: 8,
    wageDaysPerMonth: 30,
    lateGraceMinutes: 0,
    lateDeductionPerMinute: 0,
    personalAllowance: 60000,
    expenseAllowanceRate: 0.5,
    expenseAllowanceMax: 100000,
    providentFundRate: 0,
};

// ค่าลดหย่อนตามประมวลรัษฎากร
const SPOUSE_ALLOWANCE = 60000;
const CHILD_ALLOWANCE = 30000;
const PARENT_ALLOWANCE = 30000;
const MAX_PARENTS = 4;
const LIFE_INSURANCE_MAX = 100000;
const HEALTH_INSURANCE_MAX = 25000;
const MORTGAGE_INTEREST_MAX = 100000;
const PROVIDENT_FUND_MAX = 500000;

const TAX_BRACKETS = [
    { from: 0, to: 150000, rate: 0 },
    { from: 150000, to: 300000, rate: 0.05 },
    { from: 300000, to: 500000, rate: 0.1 },
    { from: 500000, to: 750000, rate: 0.15 },
    { from: 750000, to: 1000000, rate: 0.2 },
    { from: 1000000, to: 2000000, rate: 0.25 },
    { from: 2000000, to: 5000000, rate: 0.3 },
    { from: 5000000, to: null as number | null, rate: 0.35 },
];

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const calculateProgressiveTax = (
    taxableIncome: number
): { tax: number; brackets: Array<{ from: number; to: number | null; rate: number; tax: number }> } => {
    let remaining = Math.max(0, taxableIncome);
    let total = 0;
    const used: Array<{ from: number; to: number | null; rate: number; tax: number }> = [];

    for (const bracket of TAX_BRACKETS) {
        if (remaining <= 0) break;

        const span = bracket.to === null ? remaining : Math.min(remaining, bracket.to - bracket.from);
        if (span <= 0) continue;

        const tax = span * bracket.rate;
        total += tax;
        used.push({ from: bracket.from, to: bracket.to, rate: bracket.rate, tax: round2(tax) });
        remaining -= span;
    }

    return { tax: round2(total), brackets: used };
};

export const calculatePayroll = (input: PayrollInput, rules: PayrollRules = DEFAULT_RULES): PayrollResult => {    const baseSalary = Math.max(0, input.baseSalary || 0);
    const allowances = Math.max(0, input.allowances || 0);
    const bonus = Math.max(0, input.bonus || 0);
    const overtimeWeekdayHours = Math.max(0, input.overtimeWeekdayHours || 0);
    const overtimeRestDayHours = Math.max(0, input.overtimeRestDayHours || 0);
    const overtimeHolidayHours = Math.max(0, input.overtimeHolidayHours || 0);
    const unpaidLeaveDays = Math.max(0, input.unpaidLeaveDays || 0);
    const absentDays = Math.max(0, input.absentDays || 0);
    const lateMinutes = Math.max(0, input.lateMinutes || 0);

    // ฐานค่าจ้างตามกฎหมาย: 30 วัน/เดือน และ 8 ชั่วโมง/วัน
    const wageDays = rules.wageDaysPerMonth || 30;
    const hoursPerDay = rules.workingHoursPerDay || 8;
    const dailyRate = baseSalary / wageDays;
    const hourlyRate = dailyRate / hoursPerDay;

    const overtimePay = round2(
        overtimeWeekdayHours * hourlyRate * rules.otRateWeekday +
            overtimeRestDayHours * hourlyRate * rules.otRateRestDay +
            overtimeHolidayHours * hourlyRate * rules.otRateHoliday
    );

    const unpaidLeaveDeduction = round2((unpaidLeaveDays + absentDays) * dailyRate);

    const chargeableLateMinutes = Math.max(0, lateMinutes - rules.lateGraceMinutes);
    const lateDeduction = round2(chargeableLateMinutes * rules.lateDeductionPerMinute);

    const grossSalary = round2(
        Math.max(0, baseSalary + overtimePay + allowances + bonus - unpaidLeaveDeduction - lateDeduction)
    );

    // ประกันสังคม (มาตรา 33): 5% ของค่าจ้าง ไม่เกินฐาน 15,000
    const ssoBase = clamp(baseSalary, rules.socialSecurityMinBase, rules.socialSecurityMaxBase);
    const socialSecurity = round2(ssoBase * rules.socialSecurityRate);

    // กองทุนสำรองเลี้ยงชีพ (เงินสะสมลูกจ้าง)
    const providentFund = round2(baseSalary * Math.max(0, rules.providentFundRate ?? 0));

    // ---- ภาษีเงินได้บุคคลธรรมดา (ประมาณการรายปี ÷ 12) ----
    const profile: TaxProfile = {
        spouse: input.taxProfile?.spouse ?? false,
        children: Math.max(0, input.taxProfile?.children ?? 0),
        parents: clamp(input.taxProfile?.parents ?? 0, 0, MAX_PARENTS),
        lifeInsurance: Math.max(0, input.taxProfile?.lifeInsurance ?? 0),
        healthInsurance: Math.max(0, input.taxProfile?.healthInsurance ?? 0),
        mortgageInterest: Math.max(0, input.taxProfile?.mortgageInterest ?? 0),
        declared: Math.max(0, input.taxProfile?.declared ?? 0),
    };

    const annualIncome = grossSalary * 12;
    const expenseAllowance = Math.min(annualIncome * rules.expenseAllowanceRate, rules.expenseAllowanceMax);
    const personalDeduction = rules.personalAllowance;
    const spouseDeduction = profile.spouse ? SPOUSE_ALLOWANCE : 0;
    const childrenDeduction = profile.children * CHILD_ALLOWANCE;
    const parentsDeduction = profile.parents * PARENT_ALLOWANCE;
    const insuranceDeduction =
        Math.min(profile.lifeInsurance, LIFE_INSURANCE_MAX) + Math.min(profile.healthInsurance, HEALTH_INSURANCE_MAX);
    const mortgageDeduction = Math.min(profile.mortgageInterest, MORTGAGE_INTEREST_MAX);

    const socialSecurityPerYear = socialSecurity * 12;
    const providentFundPerYear = Math.min(providentFund * 12, PROVIDENT_FUND_MAX);

    // ---- คำนวณภาษี ----
    // ถ้ามีข้อมูลสะสมต้นปี ใช้วิธีสะสม (cumulative) ตาม ภ.ง.ด.1
    const ytd = input.yearToDate;
    let taxableIncome: number;
    let personalIncomeTax: number;
    let brackets: Array<{ from: number; to: number | null; rate: number; tax: number }> = [];

    if (ytd && ytd.monthsElapsed > 0 && ytd.monthsElapsed <= 12) {
        const ytdGross = Math.max(0, ytd.gross) + grossSalary;
        const projectedAnnualIncome = (ytdGross / ytd.monthsElapsed) * 12;
        const projectedExpense = Math.min(
            projectedAnnualIncome * rules.expenseAllowanceRate,
            rules.expenseAllowanceMax
        );

        taxableIncome = Math.max(
            0,
            projectedAnnualIncome -
                projectedExpense -
                personalDeduction -
                spouseDeduction -
                childrenDeduction -
                parentsDeduction -
                insuranceDeduction -
                mortgageDeduction -
                socialSecurityPerYear -
                providentFundPerYear -
                profile.declared
        );

        const projection = calculateProgressiveTax(taxableIncome);
        brackets = projection.brackets;

        // ภาษีที่ควรหักสะสมถึงเดือนนี้ ลบที่หักไปแล้ว
        const shouldHaveWithheld = (projection.tax * ytd.monthsElapsed) / 12;
        personalIncomeTax = round2(Math.max(0, shouldHaveWithheld - Math.max(0, ytd.taxWithheld)));
    } else {
        taxableIncome = Math.max(
            0,
            annualIncome -
                expenseAllowance -
                personalDeduction -
                spouseDeduction -
                childrenDeduction -
                parentsDeduction -
                insuranceDeduction -
                mortgageDeduction -
                socialSecurityPerYear -
                providentFundPerYear -
                profile.declared
        );

        const projection = calculateProgressiveTax(taxableIncome);
        brackets = projection.brackets;
        personalIncomeTax = round2(projection.tax / 12);
    }

    const netSalary = round2(
        Math.max(0, grossSalary - socialSecurity - providentFund - personalIncomeTax)
    );

    return {
        baseSalary: round2(baseSalary),
        overtimePay,
        allowances,
        bonus,
        grossSalary,
        unpaidLeaveDeduction,
        lateDeduction,
        socialSecurity,
        providentFund,
        personalIncomeTax,
        netSalary,
        breakdown: {
            dailyRate: round2(dailyRate),
            hourlyRate: round2(hourlyRate),
            overtimeWeekdayHours,
            overtimeRestDayHours,
            overtimeHolidayHours,
            unpaidLeaveDays,
            absentDays,
            lateMinutes: chargeableLateMinutes,
            taxableIncomePerYear: round2(taxableIncome),
            expenseAllowance: round2(expenseAllowance),
            personalDeduction,
            spouseDeduction,
            childrenDeduction,
            parentsDeduction,
            insuranceDeduction: round2(insuranceDeduction),
            mortgageDeduction: round2(mortgageDeduction),
            socialSecurityPerYear: round2(socialSecurityPerYear),
            providentFundPerYear: round2(providentFundPerYear),
            declaredDeductions: round2(profile.declared),
            taxBrackets: brackets,
        },
    };
};

/**
 * ??????????? ?.?.?.?????????????? ????? 118
 * ??????????????????: <1 ?? 30 ???, 1-3 ?? 90, 3-6 ?? 180, 6-10 ?? 240, 10-20 ?? 300, 20 ???????? 400
 */
export const calculateSeverance = (
    baseSalary: number,
    startDate: Date,
    endDate: Date
): { yearsOfService: number; days: number; dailyRate: number; amount: number } => {
    const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
    const yearsOfService = Math.max(0, (endDate.getTime() - startDate.getTime()) / msPerYear);

    let days = 30;
    if (yearsOfService >= 20) days = 400;
    else if (yearsOfService >= 10) days = 300;
    else if (yearsOfService >= 6) days = 240;
    else if (yearsOfService >= 3) days = 180;
    else if (yearsOfService >= 1) days = 90;

    const dailyRate = Math.max(0, baseSalary) / 30;

    return {
        yearsOfService: Math.round(yearsOfService * 100) / 100,
        days,
        dailyRate: round2(dailyRate),
        amount: round2(dailyRate * days),
    };
};

