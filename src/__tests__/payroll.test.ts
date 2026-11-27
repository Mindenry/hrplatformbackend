import { calculatePayroll, calculateProgressiveTax, calculateSeverance, DEFAULT_RULES } from '../services/payroll.service';

describe('Payroll calculation (Thai labour law)', () => {
    it('computes net salary for a standard employee', () => {
        const result = calculatePayroll({ baseSalary: 30000 });

        expect(result.breakdown.dailyRate).toBe(1000); // 30,000 / 30 วัน
        expect(result.breakdown.hourlyRate).toBe(125); // 1,000 / 8 ชั่วโมง
        expect(result.grossSalary).toBe(30000);
        expect(result.socialSecurity).toBe(750); // 15,000 x 5% (เพดาน)
        // taxable = 360,000 - 100,000 - 60,000 - 9,000 = 191,000 → 2,050/ปี → 170.83/เดือน
        expect(result.personalIncomeTax).toBe(170.83);
        expect(result.netSalary).toBe(29079.17);
    });

    it('clamps social security base to the legal range', () => {
        expect(calculatePayroll({ baseSalary: 1000 }).socialSecurity).toBe(82.5); // 1,650 x 5%
        expect(calculatePayroll({ baseSalary: 100000 }).socialSecurity).toBe(750); // 15,000 x 5%
    });

    it('pays overtime at 1.5x on workdays', () => {
        const result = calculatePayroll({ baseSalary: 30000, overtimeWeekdayHours: 10 });

        expect(result.overtimePay).toBe(1875); // 10 x 125 x 1.5
        expect(result.grossSalary).toBe(31875);
    });

    it('pays overtime at 2x on rest days and 3x on holidays', () => {
        const restDay = calculatePayroll({ baseSalary: 30000, overtimeRestDayHours: 4 });
        expect(restDay.overtimePay).toBe(1000); // 4 x 125 x 2

        const holiday = calculatePayroll({ baseSalary: 30000, overtimeHolidayHours: 4 });
        expect(holiday.overtimePay).toBe(1500); // 4 x 125 x 3
    });

    it('deducts unpaid leave and absence at the legal daily rate', () => {
        const result = calculatePayroll({
            baseSalary: 30000,
            unpaidLeaveDays: 2,
            absentDays: 1,
        });

        expect(result.unpaidLeaveDeduction).toBe(3000); // 3 วัน x 1,000
        expect(result.grossSalary).toBe(27000);
    });

    it('applies the late deduction only after the grace period', () => {
        const rules = { ...DEFAULT_RULES, lateGraceMinutes: 15, lateDeductionPerMinute: 5 };
        const result = calculatePayroll({ baseSalary: 22000, lateMinutes: 40 }, rules);

        expect(result.breakdown.lateMinutes).toBe(25);
        expect(result.lateDeduction).toBe(125);
    });

    it('follows the progressive tax brackets', () => {
        expect(calculateProgressiveTax(150000).tax).toBe(0);
        expect(calculateProgressiveTax(300000).tax).toBe(7500);
        expect(calculateProgressiveTax(500000).tax).toBe(27500);
        expect(calculateProgressiveTax(1000000).tax).toBe(115000);
    });

    it('never returns a negative net salary', () => {
        const result = calculatePayroll({ baseSalary: 5000, unpaidLeaveDays: 30 });
        expect(result.netSalary).toBeGreaterThanOrEqual(0);
    });

    it('handles provident fund and declared deductions', () => {
        const rules = { ...DEFAULT_RULES, providentFundRate: 0.05 };
        const result = calculatePayroll({ baseSalary: 30000 }, rules);

        expect(result.providentFund).toBe(1500);
        expect(result.personalIncomeTax).toBe(95.83);
        expect(result.netSalary).toBe(27654.17);
    });

    it('applies spouse, children and insurance deductions', () => {
        const result = calculatePayroll({
            baseSalary: 60000,
            taxProfile: {
                spouse: true,
                children: 2,
                parents: 2,
                lifeInsurance: 100000,
                healthInsurance: 25000,
                mortgageInterest: 100000,
            },
        });

        const b = result.breakdown;
        expect(b.spouseDeduction).toBe(60000);
        expect(b.childrenDeduction).toBe(60000);
        expect(b.parentsDeduction).toBe(60000);
        expect(b.insuranceDeduction).toBe(125000);
        expect(b.mortgageDeduction).toBe(100000);
        // 720,000 - ค่าใช้จ่าย 100,000 - ส่วนตัว 60,000 - คู่สมรส 60,000 - บุตร 60,000
        //          - บิดามารดา 60,000 - ประกัน 125,000 - ดอกเบี้ยบ้าน 100,000 - SSO 9,000 = 146,000
        expect(b.taxableIncomePerYear).toBe(146000);
    });

    it('caps insurance and parent allowances at the legal limits', () => {
        const result = calculatePayroll({
            baseSalary: 30000,
            taxProfile: {
                parents: 10,
                lifeInsurance: 500000,
                healthInsurance: 90000,
                mortgageInterest: 400000,
            },
        });

        const b = result.breakdown;
        expect(b.parentsDeduction).toBe(120000); // ไม่เกิน 4 คน
        expect(b.insuranceDeduction).toBe(125000); // ประกันชีวิต 100k + สุขภาพ 25k
        expect(b.mortgageDeduction).toBe(100000); // ดอกเบี้ยบ้านไม่เกิน 100k
    });

    it('withholds tax cumulatively when year-to-date data exists', () => {
        // เดือนที่ 2: รายได้สะสม 30,000 และหักภาษีไปแล้ว 170.83
        const result = calculatePayroll({
            baseSalary: 30000,
            yearToDate: { gross: 30000, taxWithheld: 170.83, monthsElapsed: 2 },
        });

        // ภาษีที่ควรหักสะสม 2 เดือน = 2,050 x 2/12 = 341.67 → ควรหักเพิ่ม 170.84
        expect(result.personalIncomeTax).toBe(170.84);
        expect(result.netSalary).toBe(29079.16);
    });

    it('withholds more in the month a bonus is paid', () => {
        const base = calculatePayroll({ baseSalary: 30000 });
        const withBonus = calculatePayroll({ baseSalary: 30000, bonus: 100000 });

        expect(withBonus.grossSalary).toBe(130000);
        expect(withBonus.personalIncomeTax).toBeGreaterThan(base.personalIncomeTax);
    });

    it('calculates severance per section 118', () => {
        const start = new Date('2023-01-15T00:00:00Z');

        const underOneYear = calculateSeverance(30000, new Date('2023-06-15T00:00:00Z'), new Date('2023-12-31T00:00:00Z'));
        expect(underOneYear.days).toBe(30);
        expect(underOneYear.amount).toBe(30000); // 1,000 x 30

        const threeYears = calculateSeverance(30000, start, new Date('2026-03-01T00:00:00Z'));
        expect(threeYears.days).toBe(180);
        expect(threeYears.amount).toBe(180000);

        const tenYears = calculateSeverance(30000, start, new Date('2033-06-01T00:00:00Z'));
        expect(tenYears.days).toBe(300);
        expect(tenYears.amount).toBe(300000);
    });
});
