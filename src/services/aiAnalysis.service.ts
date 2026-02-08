import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface AIInsight {
    type: 'warning' | 'success' | 'info' | 'critical';
    title: string;
    titleTh: string;
    description: string;
    descriptionTh: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    recommendation: string;
    recommendationTh: string;
    impact: string;
    impactTh: string;
    data: any;
}

// AI-powered analysis service
export class AIAnalysisService {
    
    // Analyze attendance patterns and provide insights
    static async analyzeAttendance(data: {
        summary: any;
        dailyTrend: any[];
        departmentBreakdown: any[];
    }): Promise<AIInsight[]> {
        const insights: AIInsight[] = [];
        const { summary, dailyTrend, departmentBreakdown } = data;

        // Check attendance rate - use employeeAttendanceRate if available, otherwise use attendanceRate
        const effectiveAttendanceRate = summary.employeeAttendanceRate !== undefined 
            ? summary.employeeAttendanceRate 
            : summary.attendanceRate;
            
        if (effectiveAttendanceRate < 80) {
            insights.push({
                type: 'critical',
                title: 'Low Attendance Rate Detected',
                titleTh: 'ตรวจพบอัตราการเข้างานต่ำ',
                description: `Employee attendance rate is ${effectiveAttendanceRate.toFixed(1)}%, which is below the recommended 80% threshold.`,
                descriptionTh: `อัตราการเข้างานของพนักงานอยู่ที่ ${effectiveAttendanceRate.toFixed(1)}% ซึ่งต่ำกว่าเกณฑ์ที่แนะนำ 80%`,
                severity: 'high',
                recommendation: 'Review attendance policies, identify root causes, and consider flexible work arrangements.',
                recommendationTh: 'ตรวจสอบนโยบายการเข้างาน ระบุสาเหตุหลัก และพิจารณาการทำงานแบบยืดหยุ่น',
                impact: 'Low attendance can affect productivity and team morale.',
                impactTh: 'การเข้างานต่ำอาจส่งผลกระทบต่อประสิทธิภาพการทำงานและขวัญกำลังใจของทีม',
                data: { attendanceRate: summary.attendanceRate }
            });
        }

        // Check late rate
        if (summary.lateRate > 15) {
            insights.push({
                type: 'warning',
                title: 'High Late Arrival Rate',
                titleTh: 'อัตราการมาสายสูง',
                description: `${summary.lateRate.toFixed(1)}% of attendance records show late arrivals.`,
                descriptionTh: `${summary.lateRate.toFixed(1)}% ของการเข้างานเป็นการมาสาย`,
                severity: 'medium',
                recommendation: 'Consider flexible start times or investigate transportation issues. Monitor patterns by department.',
                recommendationTh: 'พิจารณาเวลาทำงานที่ยืดหยุ่นหรือตรวจสอบปัญหาการเดินทาง ติดตามรูปแบบตามแผนก',
                impact: 'Frequent late arrivals can disrupt workflow and reduce productivity.',
                impactTh: 'การมาสายบ่อยอาจรบกวนการทำงานและลดประสิทธิภาพ',
                data: { lateRate: summary.lateRate, lateCount: summary.lateCount }
            });
        }

        // Analyze daily trends for patterns
        if (dailyTrend.length > 0) {
            const recentTrend = dailyTrend.slice(-7); // Last 7 days
            const avgPresent = recentTrend.reduce((sum, d) => sum + d.present, 0) / recentTrend.length;
            const firstHalfAvg = dailyTrend.slice(0, Math.floor(dailyTrend.length / 2))
                .reduce((sum, d) => sum + d.present, 0) / Math.floor(dailyTrend.length / 2);
            const secondHalfAvg = dailyTrend.slice(Math.floor(dailyTrend.length / 2))
                .reduce((sum, d) => sum + d.present, 0) / Math.ceil(dailyTrend.length / 2);

            if (secondHalfAvg < firstHalfAvg * 0.9) {
                insights.push({
                    type: 'warning',
                    title: 'Declining Attendance Trend',
                    titleTh: 'แนวโน้มการเข้างานลดลง',
                    description: 'Attendance has decreased by more than 10% in the second half of the period.',
                    descriptionTh: 'การเข้างานลดลงมากกว่า 10% ในครึ่งหลังของช่วงเวลา',
                    severity: 'medium',
                    recommendation: 'Investigate causes of declining attendance. Check for burnout, workload issues, or seasonal factors.',
                    recommendationTh: 'ตรวจสอบสาเหตุของการเข้างานลดลง ตรวจสอบความเหนื่อยล้า ปัญหาภาระงาน หรือปัจจัยตามฤดูกาล',
                    impact: 'Declining attendance may indicate employee dissatisfaction or operational issues.',
                    impactTh: 'การเข้างานลดลงอาจบ่งชี้ถึงความไม่พอใจของพนักงานหรือปัญหาด้านการดำเนินงาน',
                    data: { firstHalfAvg, secondHalfAvg, decline: ((firstHalfAvg - secondHalfAvg) / firstHalfAvg * 100).toFixed(1) }
                });
            }
        }

        // Department analysis
        if (departmentBreakdown.length > 0) {
            const lowestDept = departmentBreakdown.reduce((min, dept) => 
                dept.attendanceRate < min.attendanceRate ? dept : min
            );
            
            if (lowestDept.attendanceRate < 75) {
                insights.push({
                    type: 'warning',
                    title: 'Department with Low Attendance',
                    titleTh: 'แผนกที่มีการเข้างานต่ำ',
                    description: `${lowestDept.department} has an attendance rate of ${lowestDept.attendanceRate.toFixed(1)}%.`,
                    descriptionTh: `${lowestDept.department} มีอัตราการเข้างาน ${lowestDept.attendanceRate.toFixed(1)}%`,
                    severity: 'medium',
                    recommendation: `Schedule a meeting with ${lowestDept.department} management to address attendance issues.`,
                    recommendationTh: `นัดประชุมกับฝ่ายจัดการของ ${lowestDept.department} เพื่อแก้ไขปัญหาการเข้างาน`,
                    impact: 'Department-specific issues may require targeted interventions.',
                    impactTh: 'ปัญหาตามแผนกอาจต้องมีการแทรกแซงที่เฉพาะเจาะจง',
                    data: { department: lowestDept.department, attendanceRate: lowestDept.attendanceRate }
                });
            }
        }

        // Positive insights
        if (effectiveAttendanceRate >= 95) {
            insights.push({
                type: 'success',
                title: 'Excellent Attendance Rate',
                titleTh: 'อัตราการเข้างานยอดเยี่ยม',
                description: `Outstanding employee attendance rate of ${effectiveAttendanceRate.toFixed(1)}%!`,
                descriptionTh: `อัตราการเข้างานของพนักงานยอดเยี่ยม ${effectiveAttendanceRate.toFixed(1)}%!`,
                severity: 'low',
                recommendation: 'Maintain current policies and recognize departments/employees with perfect attendance.',
                recommendationTh: 'รักษานโยบายปัจจุบันและให้การยอมรับแผนก/พนักงานที่มีการเข้างานสมบูรณ์แบบ',
                impact: 'High attendance indicates good employee engagement and organizational health.',
                impactTh: 'การเข้างานสูงบ่งชี้ถึงการมีส่วนร่วมของพนักงานที่ดีและสุขภาพองค์กรที่ดี',
                data: { attendanceRate: effectiveAttendanceRate, employeeAttendanceRate: summary.employeeAttendanceRate }
            });
        }

        return insights;
    }

    // Analyze expense patterns
    static async analyzeExpenses(data: {
        summary: any;
        categoryBreakdown: any[];
        departmentBreakdown: any[];
        dailyTrend: any[];
    }): Promise<AIInsight[]> {
        const insights: AIInsight[] = [];
        const { summary, categoryBreakdown, departmentBreakdown, dailyTrend } = data;

        // Check pending expenses
        if (summary.pendingAmount > summary.totalAmount * 0.3) {
            insights.push({
                type: 'warning',
                title: 'High Pending Expense Amount',
                titleTh: 'จำนวนค่าใช้จ่ายรออนุมัติสูง',
                description: `${((summary.pendingAmount / summary.totalAmount) * 100).toFixed(1)}% of expenses are pending approval.`,
                descriptionTh: `${((summary.pendingAmount / summary.totalAmount) * 100).toFixed(1)}% ของค่าใช้จ่ายรอการอนุมัติ`,
                severity: 'medium',
                recommendation: 'Review and process pending expenses promptly to avoid cash flow issues.',
                recommendationTh: 'ตรวจสอบและดำเนินการค่าใช้จ่ายที่รอการอนุมัติโดยเร็วเพื่อหลีกเลี่ยงปัญหาการเงิน',
                impact: 'Delayed approvals can affect employee satisfaction and financial planning.',
                impactTh: 'การอนุมัติที่ล่าช้าอาจส่งผลกระทบต่อความพึงพอใจของพนักงานและการวางแผนทางการเงิน',
                data: { pendingAmount: summary.pendingAmount, totalAmount: summary.totalAmount }
            });
        }

        // Check expense growth
        if (dailyTrend.length > 7) {
            const firstWeek = dailyTrend.slice(0, 7).reduce((sum, d) => sum + d.amount, 0);
            const lastWeek = dailyTrend.slice(-7).reduce((sum, d) => sum + d.amount, 0);
            const growth = ((lastWeek - firstWeek) / firstWeek) * 100;

            if (growth > 30) {
                insights.push({
                    type: 'warning',
                    title: 'Rapid Expense Growth',
                    titleTh: 'ค่าใช้จ่ายเพิ่มขึ้นอย่างรวดเร็ว',
                    description: `Expenses have increased by ${growth.toFixed(1)}% compared to the beginning of the period.`,
                    descriptionTh: `ค่าใช้จ่ายเพิ่มขึ้น ${growth.toFixed(1)}% เมื่อเทียบกับต้นงวด`,
                    severity: 'high',
                    recommendation: 'Review expense policies and identify unusual spending patterns. Consider budget controls.',
                    recommendationTh: 'ตรวจสอบนโยบายค่าใช้จ่ายและระบุรูปแบบการใช้จ่ายที่ผิดปกติ พิจารณาการควบคุมงบประมาณ',
                    impact: 'Uncontrolled expense growth can impact profitability.',
                    impactTh: 'ค่าใช้จ่ายที่เพิ่มขึ้นอย่างไม่สามารถควบคุมได้อาจส่งผลกระทบต่อผลกำไร',
                    data: { growth: growth.toFixed(1), firstWeek, lastWeek }
                });
            }
        }

        // Category analysis
        if (categoryBreakdown.length > 0) {
            const topCategory = categoryBreakdown.reduce((max, cat) => 
                cat.amount > max.amount ? cat : max
            );

            if (topCategory.percentage > 50) {
                insights.push({
                    type: 'info',
                    title: 'Expense Concentration',
                    titleTh: 'ความเข้มข้นของค่าใช้จ่าย',
                    description: `${topCategory.category} accounts for ${topCategory.percentage.toFixed(1)}% of total expenses.`,
                    descriptionTh: `${topCategory.category} คิดเป็น ${topCategory.percentage.toFixed(1)}% ของค่าใช้จ่ายทั้งหมด`,
                    severity: 'low',
                    recommendation: 'Consider diversifying expense categories and negotiating better rates with suppliers.',
                    recommendationTh: 'พิจารณาเพิ่มความหลากหลายของหมวดหมู่ค่าใช้จ่ายและเจรจาอัตราที่ดีกว่ากับซัพพลายเออร์',
                    impact: 'High concentration in one category may indicate dependency risks.',
                    impactTh: 'ความเข้มข้นสูงในหมวดหมู่เดียวอาจบ่งชี้ถึงความเสี่ยงด้านการพึ่งพา',
                    data: { category: topCategory.category, percentage: topCategory.percentage }
                });
            }
        }

        return insights;
    }

    // Analyze employee metrics
    static async analyzeEmployees(data: {
        summary: any;
        departmentBreakdown: any[];
        probationStats: any;
        resignationStats: any;
        monthlyHires: any[];
    }): Promise<AIInsight[]> {
        const insights: AIInsight[] = [];
        const { summary, probationStats, resignationStats, monthlyHires } = data;

        // Check turnover rate
        if (summary.turnoverRate > 10) {
            insights.push({
                type: 'critical',
                title: 'High Employee Turnover',
                titleTh: 'อัตราการลาออกสูง',
                description: `Turnover rate is ${summary.turnoverRate.toFixed(1)}%, which exceeds the healthy threshold of 10%.`,
                descriptionTh: `อัตราการลาออกอยู่ที่ ${summary.turnoverRate.toFixed(1)}% ซึ่งเกินเกณฑ์ที่ดีที่ 10%`,
                severity: 'high',
                recommendation: 'Conduct exit interviews, review compensation, improve work culture, and address retention issues.',
                recommendationTh: 'ดำเนินการสัมภาษณ์การลาออก ตรวจสอบค่าตอบแทน ปรับปรุงวัฒนธรรมการทำงาน และแก้ไขปัญหาการรักษาพนักงาน',
                impact: 'High turnover increases recruitment costs and disrupts team stability.',
                impactTh: 'การลาออกสูงเพิ่มต้นทุนการสรรหาและรบกวนความมั่นคงของทีม',
                data: { turnoverRate: summary.turnoverRate }
            });
        }

        // Check probation pass rate
        if (probationStats.inProgress + probationStats.passed + probationStats.failed > 0) {
            const totalProbations = probationStats.inProgress + probationStats.passed + probationStats.failed;
            const passRate = (probationStats.passed / totalProbations) * 100;

            if (passRate < 70) {
                insights.push({
                    type: 'warning',
                    title: 'Low Probation Pass Rate',
                    titleTh: 'อัตราการผ่านทดลองงานต่ำ',
                    description: `Only ${passRate.toFixed(1)}% of employees pass probation.`,
                    descriptionTh: `มีเพียง ${passRate.toFixed(1)}% ของพนักงานที่ผ่านการทดลองงาน`,
                    severity: 'medium',
                    recommendation: 'Review hiring process, improve onboarding, and provide better support during probation period.',
                    recommendationTh: 'ตรวจสอบกระบวนการสรรหา ปรับปรุงการปฐมนิเทศ และให้การสนับสนุนที่ดีขึ้นในช่วงทดลองงาน',
                    impact: 'Low pass rate may indicate issues with recruitment or onboarding.',
                    impactTh: 'อัตราการผ่านต่ำอาจบ่งชี้ถึงปัญหากับการสรรหาหรือการปฐมนิเทศ',
                    data: { passRate: passRate.toFixed(1), totalProbations }
                });
            }
        }

        // Hiring trend analysis
        if (monthlyHires.length > 0) {
            const recentHires = monthlyHires.slice(-3).reduce((sum, m) => sum + m.count, 0);
            const earlierHires = monthlyHires.slice(0, Math.max(0, monthlyHires.length - 3))
                .reduce((sum, m) => sum + m.count, 0) / Math.max(1, monthlyHires.length - 3);

            if (recentHires > earlierHires * 1.5) {
                insights.push({
                    type: 'info',
                    title: 'Active Hiring Period',
                    titleTh: 'ช่วงการรับพนักงานที่กระตือรือร้น',
                    description: 'Recent hiring activity has increased significantly.',
                    descriptionTh: 'กิจกรรมการรับพนักงานล่าสุดเพิ่มขึ้นอย่างมาก',
                    severity: 'low',
                    recommendation: 'Ensure onboarding processes can handle the increased volume. Monitor integration success.',
                    recommendationTh: 'ตรวจสอบให้แน่ใจว่ากระบวนการปฐมนิเทศสามารถจัดการกับปริมาณที่เพิ่มขึ้น ติดตามความสำเร็จในการรวม',
                    impact: 'Rapid growth requires careful management to maintain quality and culture.',
                    impactTh: 'การเติบโตอย่างรวดเร็วต้องมีการจัดการอย่างระมัดระวังเพื่อรักษาคุณภาพและวัฒนธรรม',
                    data: { recentHires, earlierHires: earlierHires.toFixed(1) }
                });
            }
        }

        return insights;
    }

    // Analyze payroll patterns
    static async analyzePayroll(data: {
        summary: any;
        departmentBreakdown: any[];
        monthlyTrend: any[];
        salaryDistribution: any[];
    }): Promise<AIInsight[]> {
        const insights: AIInsight[] = [];
        const { summary, departmentBreakdown, monthlyTrend, salaryDistribution } = data;

        // Check payroll growth
        if (monthlyTrend.length > 1) {
            const firstMonth = monthlyTrend[0].totalSalary;
            const lastMonth = monthlyTrend[monthlyTrend.length - 1].totalSalary;
            const growth = ((lastMonth - firstMonth) / firstMonth) * 100;

            if (growth > 20) {
                insights.push({
                    type: 'warning',
                    title: 'Significant Payroll Growth',
                    titleTh: 'เงินเดือนเพิ่มขึ้นอย่างมีนัยสำคัญ',
                    description: `Payroll has increased by ${growth.toFixed(1)}% over the period.`,
                    descriptionTh: `เงินเดือนเพิ่มขึ้น ${growth.toFixed(1)}% ตลอดช่วงเวลา`,
                    severity: 'medium',
                    recommendation: 'Review salary structure, overtime policies, and ensure growth is sustainable.',
                    recommendationTh: 'ตรวจสอบโครงสร้างเงินเดือน นโยบายล่วงเวลา และตรวจสอบให้แน่ใจว่าการเติบโตยั่งยืน',
                    impact: 'Rapid payroll growth can impact profitability if not managed properly.',
                    impactTh: 'เงินเดือนที่เพิ่มขึ้นอย่างรวดเร็วอาจส่งผลกระทบต่อผลกำไรหากไม่ได้รับการจัดการอย่างเหมาะสม',
                    data: { growth: growth.toFixed(1), firstMonth, lastMonth }
                });
            }
        }

        // Department salary analysis
        if (departmentBreakdown.length > 1) {
            const salaries = departmentBreakdown.map(d => d.avgSalary);
            const maxSalary = Math.max(...salaries);
            const minSalary = Math.min(...salaries);
            const salaryGap = ((maxSalary - minSalary) / minSalary) * 100;

            if (salaryGap > 50) {
                insights.push({
                    type: 'info',
                    title: 'Significant Salary Gap Between Departments',
                    titleTh: 'ช่องว่างเงินเดือนระหว่างแผนกอย่างมีนัยสำคัญ',
                    description: `Salary difference between highest and lowest paid departments is ${salaryGap.toFixed(1)}%.`,
                    descriptionTh: `ความแตกต่างของเงินเดือนระหว่างแผนกที่ได้รับค่าตอบแทนสูงสุดและต่ำสุดคือ ${salaryGap.toFixed(1)}%`,
                    severity: 'low',
                    recommendation: 'Review salary equity and ensure fair compensation across departments.',
                    recommendationTh: 'ตรวจสอบความเท่าเทียมของเงินเดือนและตรวจสอบให้แน่ใจว่ามีค่าตอบแทนที่ยุติธรรมระหว่างแผนก',
                    impact: 'Large salary gaps may affect employee morale and retention.',
                    impactTh: 'ช่องว่างเงินเดือนขนาดใหญ่อาจส่งผลกระทบต่อขวัญกำลังใจและการรักษาพนักงาน',
                    data: { salaryGap: salaryGap.toFixed(1), maxSalary, minSalary }
                });
            }
        }

        // Overtime analysis
        if (summary.totalOvertime > summary.totalNetSalary * 0.15) {
            insights.push({
                type: 'warning',
                title: 'High Overtime Costs',
                titleTh: 'ต้นทุนค่าล่วงเวลาสูง',
                description: `Overtime accounts for ${((summary.totalOvertime / summary.totalNetSalary) * 100).toFixed(1)}% of total payroll.`,
                descriptionTh: `ค่าล่วงเวลาคิดเป็น ${((summary.totalOvertime / summary.totalNetSalary) * 100).toFixed(1)}% ของเงินเดือนทั้งหมด`,
                severity: 'medium',
                recommendation: 'Review workload distribution, consider hiring additional staff, or optimize work processes.',
                recommendationTh: 'ตรวจสอบการกระจายงาน พิจารณาจ้างพนักงานเพิ่มเติม หรือปรับปรุงกระบวนการทำงาน',
                impact: 'High overtime may indicate understaffing or inefficient processes.',
                impactTh: 'ค่าล่วงเวลาสูงอาจบ่งชี้ว่ามีพนักงานไม่เพียงพอหรือกระบวนการไม่มีประสิทธิภาพ',
                data: { overtimePercentage: ((summary.totalOvertime / summary.totalNetSalary) * 100).toFixed(1) }
            });
        }

        return insights;
    }

    // Analyze leave patterns
    static async analyzeLeave(data: {
        summary: any;
        typeBreakdown: any[];
        departmentBreakdown: any[];
        dailyTrend: any[];
    }): Promise<AIInsight[]> {
        const insights: AIInsight[] = [];
        const { summary, typeBreakdown, departmentBreakdown } = data;

        // Check approval rate
        if (summary.approvalRate < 70) {
            insights.push({
                type: 'warning',
                title: 'Low Leave Approval Rate',
                titleTh: 'อัตราการอนุมัติการลาต่ำ',
                description: `Only ${summary.approvalRate.toFixed(1)}% of leave requests are approved.`,
                descriptionTh: `มีเพียง ${summary.approvalRate.toFixed(1)}% ของคำขอลาที่ได้รับการอนุมัติ`,
                severity: 'medium',
                recommendation: 'Review leave policies, ensure they are fair and communicated clearly. Consider flexible leave options.',
                recommendationTh: 'ตรวจสอบนโยบายการลา ตรวจสอบให้แน่ใจว่ายุติธรรมและสื่อสารอย่างชัดเจน พิจารณาตัวเลือกการลาที่ยืดหยุ่น',
                impact: 'Low approval rates may indicate policy issues or employee dissatisfaction.',
                impactTh: 'อัตราการอนุมัติต่ำอาจบ่งชี้ถึงปัญหานโยบายหรือความไม่พอใจของพนักงาน',
                data: { approvalRate: summary.approvalRate }
            });
        }

        // Check pending leave requests
        if (summary.pendingCount > summary.totalRequests * 0.3) {
            insights.push({
                type: 'warning',
                title: 'High Number of Pending Leave Requests',
                titleTh: 'จำนวนคำขอลารออนุมัติสูง',
                description: `${((summary.pendingCount / summary.totalRequests) * 100).toFixed(1)}% of leave requests are pending approval.`,
                descriptionTh: `${((summary.pendingCount / summary.totalRequests) * 100).toFixed(1)}% ของคำขอลารอการอนุมัติ`,
                severity: 'medium',
                recommendation: 'Process pending requests promptly to avoid employee frustration and planning issues.',
                recommendationTh: 'ดำเนินการคำขอที่รอการอนุมัติโดยเร็วเพื่อหลีกเลี่ยงความหงุดหงิดของพนักงานและปัญหาการวางแผน',
                impact: 'Delayed approvals can affect employee morale and work-life balance.',
                impactTh: 'การอนุมัติที่ล่าช้าอาจส่งผลกระทบต่อขวัญกำลังใจของพนักงานและสมดุลชีวิตการทำงาน',
                data: { pendingCount: summary.pendingCount, totalRequests: summary.totalRequests }
            });
        }

        // Department leave analysis
        if (departmentBreakdown.length > 0) {
            const highestDept = departmentBreakdown.reduce((max, dept) => 
                dept.days > max.days ? dept : max
            );
            const avgDays = departmentBreakdown.reduce((sum, dept) => sum + dept.days, 0) / departmentBreakdown.length;

            if (highestDept.days > avgDays * 1.5) {
                insights.push({
                    type: 'info',
                    title: 'Department with High Leave Usage',
                    titleTh: 'แผนกที่ใช้การลาสูง',
                    description: `${highestDept.department} uses ${highestDept.days.toFixed(0)} leave days, significantly above average.`,
                    descriptionTh: `${highestDept.department} ใช้ ${highestDept.days.toFixed(0)} วันลา ซึ่งสูงกว่าค่าเฉลี่ยอย่างมาก`,
                    severity: 'low',
                    recommendation: 'Investigate if this is due to workload, burnout, or seasonal factors. Provide support if needed.',
                    recommendationTh: 'ตรวจสอบว่าสาเหตุมาจากภาระงาน ความเหนื่อยล้า หรือปัจจัยตามฤดูกาล ให้การสนับสนุนหากจำเป็น',
                    impact: 'High leave usage may indicate stress or workload issues in the department.',
                    impactTh: 'การใช้การลาสูงอาจบ่งชี้ถึงความเครียดหรือปัญหาภาระงานในแผนก',
                    data: { department: highestDept.department, days: highestDept.days, avgDays: avgDays.toFixed(1) }
                });
            }
        }

        return insights;
    }

    // Generate comprehensive AI insights from all KPI data
    static async generateComprehensiveInsights(kpiData: {
        attendance?: any;
        expense?: any;
        employee?: any;
        payroll?: any;
        leave?: any;
    }): Promise<AIInsight[]> {
        const allInsights: AIInsight[] = [];

        if (kpiData.attendance) {
            const attendanceInsights = await this.analyzeAttendance(kpiData.attendance);
            allInsights.push(...attendanceInsights);
        }

        if (kpiData.expense) {
            const expenseInsights = await this.analyzeExpenses(kpiData.expense);
            allInsights.push(...expenseInsights);
        }

        if (kpiData.employee) {
            const employeeInsights = await this.analyzeEmployees(kpiData.employee);
            allInsights.push(...employeeInsights);
        }

        if (kpiData.payroll) {
            const payrollInsights = await this.analyzePayroll(kpiData.payroll);
            allInsights.push(...payrollInsights);
        }

        if (kpiData.leave) {
            const leaveInsights = await this.analyzeLeave(kpiData.leave);
            allInsights.push(...leaveInsights);
        }

        // Sort by severity (critical > high > medium > low)
        const severityOrder: { [key: string]: number } = { critical: 0, high: 1, medium: 2, low: 3 };
        allInsights.sort((a, b) => (severityOrder[a.severity] || 3) - (severityOrder[b.severity] || 3));

        return allInsights;
    }
}

