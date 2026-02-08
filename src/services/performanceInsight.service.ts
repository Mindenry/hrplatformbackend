import prisma from '../utils/prisma';
import logger from '../utils/logger';

// Enhanced Performance Insight Service
// วิเคราะห์ข้อมูลจริงและให้คำแนะนำที่ใช้งานได้จริง

export interface PerformanceInsight {
    type: 'success' | 'warning' | 'critical' | 'info';
    title: string;
    titleTh: string;
    description: string;
    descriptionTh: string;
    recommendation: string;
    recommendationTh: string;
    actionable: boolean; // สามารถดำเนินการได้จริงหรือไม่
    actionItems?: string[]; // รายการสิ่งที่ควรทำ
    actionItemsTh?: string[];
    severity: 'low' | 'medium' | 'high' | 'critical';
    data?: any;
}

export class PerformanceInsightService {
    
    /**
     * สร้าง insights ที่ใช้งานได้จริงจากข้อมูลพนักงาน
     */
    static generateInsights(metrics: {
        attendanceScore: number;
        punctualityScore: number;
        leaveScore: number;
        expenseScore: number;
        otScore: number;
        productivityScore: number;
        overallScore: number;
        grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
        attendanceRate: number;
        lateCount: number;
        absentCount: number;
        leaveDays: number;
        expenseAmount: number;
        expenseCount: number;
        otHours: number;
        workingDays: number;
        employeeId: number;
        employeeName: string;
    }): PerformanceInsight[] {
        const insights: PerformanceInsight[] = [];
        const {
            attendanceScore,
            punctualityScore,
            leaveScore,
            expenseScore,
            otScore,
            productivityScore,
            overallScore,
            grade,
            attendanceRate,
            lateCount,
            absentCount,
            leaveDays,
            expenseAmount,
            expenseCount,
            otHours,
            workingDays,
            employeeId,
            employeeName
        } = metrics;

        // 1. Attendance Analysis - วิเคราะห์การเข้างานจริง
        if (attendanceScore < 70) {
            const lateRate = (lateCount / workingDays) * 100;
            const absentRate = (absentCount / workingDays) * 100;
            
            let mainIssue = '';
            let mainIssueTh = '';
            let actionItems: string[] = [];
            let actionItemsTh: string[] = [];
            
            if (lateRate > 20) {
                mainIssue = 'High late arrival rate';
                mainIssueTh = 'อัตราการมาสายสูง';
                actionItems = [
                    'Review work schedule and consider flexible start times',
                    'Check transportation or commute issues',
                    'Set up attendance reminders or notifications',
                    'Discuss punctuality expectations in one-on-one meeting'
                ];
                actionItemsTh = [
                    'ตรวจสอบตารางงานและพิจารณาเวลาทำงานที่ยืดหยุ่น',
                    'ตรวจสอบปัญหาการเดินทางหรือการเดินทาง',
                    'ตั้งค่าการแจ้งเตือนการเข้างาน',
                    'หารือเรื่องความตรงต่อเวลาในการประชุมตัวต่อตัว'
                ];
            } else if (absentRate > 10) {
                mainIssue = 'High absence rate';
                mainIssueTh = 'อัตราการขาดงานสูง';
                actionItems = [
                    'Schedule wellness check-in meeting',
                    'Review workload and work-life balance',
                    'Check for health or personal issues',
                    'Consider flexible work arrangements if needed'
                ];
                actionItemsTh = [
                    'นัดหมายการตรวจสอบสุขภาพ',
                    'ตรวจสอบภาระงานและสมดุลชีวิตการทำงาน',
                    'ตรวจสอบปัญหาสุขภาพหรือส่วนตัว',
                    'พิจารณาการทำงานแบบยืดหยุ่นหากจำเป็น'
                ];
            } else {
                mainIssue = 'Low attendance overall';
                mainIssueTh = 'การเข้างานโดยรวมต่ำ';
                actionItems = [
                    'Conduct performance review meeting',
                    'Identify root causes of attendance issues',
                    'Develop improvement plan with clear goals',
                    'Set up regular check-ins'
                ];
                actionItemsTh = [
                    'จัดประชุมทบทวนประสิทธิภาพ',
                    'ระบุสาเหตุหลักของปัญหาการเข้างาน',
                    'พัฒนาแผนปรับปรุงพร้อมเป้าหมายที่ชัดเจน',
                    'ตั้งค่าการติดตามผลเป็นประจำ'
                ];
            }
            
            insights.push({
                type: 'critical',
                title: mainIssue,
                titleTh: mainIssueTh,
                description: `Attendance rate is ${(attendanceRate * 100).toFixed(1)}% with ${lateCount} late arrivals and ${absentCount} absences out of ${workingDays} working days.`,
                descriptionTh: `อัตราการเข้างานอยู่ที่ ${(attendanceRate * 100).toFixed(1)}% โดยมาสาย ${lateCount} ครั้ง และขาดงาน ${absentCount} ครั้ง จาก ${workingDays} วันทำการ`,
                recommendation: `Immediate action required to improve attendance. Focus on ${lateRate > 20 ? 'punctuality' : absentRate > 10 ? 'absence management' : 'overall attendance'}.`,
                recommendationTh: `ต้องดำเนินการทันทีเพื่อปรับปรุงการเข้างาน เน้นที่${lateRate > 20 ? 'ความตรงต่อเวลา' : absentRate > 10 ? 'การจัดการการขาดงาน' : 'การเข้างานโดยรวม'}`,
                actionable: true,
                actionItems,
                actionItemsTh,
                severity: attendanceScore < 50 ? 'critical' : 'high',
                data: {
                    attendanceRate: attendanceRate * 100,
                    lateCount,
                    absentCount,
                    lateRate,
                    absentRate
                }
            });
        } else if (attendanceScore >= 95) {
            insights.push({
                type: 'success',
                title: 'Excellent Attendance',
                titleTh: 'การเข้างานยอดเยี่ยม',
                description: `Maintains ${(attendanceRate * 100).toFixed(1)}% attendance rate with minimal late arrivals.`,
                descriptionTh: `รักษาอัตราการเข้างาน ${(attendanceRate * 100).toFixed(1)}% โดยมาสายน้อยมาก`,
                recommendation: 'Continue maintaining excellent attendance. Consider recognizing this achievement.',
                recommendationTh: 'รักษาการเข้างานที่ดีนี้ต่อไป พิจารณาให้การยอมรับความสำเร็จนี้',
                actionable: true,
                actionItems: [
                    'Recognize excellent attendance in team meeting',
                    'Consider attendance-based rewards or recognition',
                    'Use as example for other team members'
                ],
                actionItemsTh: [
                    'ยอมรับการเข้างานที่ดีในการประชุมทีม',
                    'พิจารณารางวัลหรือการยอมรับตามการเข้างาน',
                    'ใช้เป็นตัวอย่างสำหรับสมาชิกทีมคนอื่น'
                ],
                severity: 'low',
                data: { attendanceRate: attendanceRate * 100 }
            });
        }

        // 2. Leave Analysis - วิเคราะห์การลา
        if (leaveDays > 10) {
            const leaveRate = (leaveDays / workingDays) * 100;
            insights.push({
                type: 'warning',
                title: 'High Leave Usage',
                titleTh: 'การใช้สิทธิ์ลาสูง',
                description: `Used ${leaveDays} leave days (${leaveRate.toFixed(1)}% of working days). This may impact workload distribution.`,
                descriptionTh: `ใช้สิทธิ์ลา ${leaveDays} วัน (${leaveRate.toFixed(1)}% ของวันทำการ) อาจส่งผลกระทบต่อการกระจายงาน`,
                recommendation: 'Review leave patterns and ensure proper workload coverage during absences.',
                recommendationTh: 'ตรวจสอบรูปแบบการลาและให้แน่ใจว่ามีการครอบคลุมงานที่เหมาะสมระหว่างการลา',
                actionable: true,
                actionItems: [
                    'Review leave calendar for upcoming months',
                    'Ensure proper handover procedures before leave',
                    'Consider workload redistribution if needed',
                    'Discuss leave planning in advance'
                ],
                actionItemsTh: [
                    'ตรวจสอบปฏิทินการลาสำหรับเดือนถัดไป',
                    'ให้แน่ใจว่ามีขั้นตอนการส่งมอบงานก่อนลา',
                    'พิจารณาการกระจายงานใหม่หากจำเป็น',
                    'หารือการวางแผนการลาล่วงหน้า'
                ],
                severity: leaveDays > 15 ? 'high' : 'medium',
                data: { leaveDays, leaveRate }
            });
        }

        // 3. OT Analysis - วิเคราะห์ OT
        if (otHours > 40) {
            const avgOtPerWeek = otHours / (workingDays / 7);
            insights.push({
                type: otHours > 60 ? 'warning' : 'info',
                title: otHours > 60 ? 'Excessive Overtime' : 'High Overtime Hours',
                titleTh: otHours > 60 ? 'โอทีมากเกินไป' : 'ชั่วโมงโอทีสูง',
                description: `Worked ${otHours.toFixed(1)} OT hours (avg ${avgOtPerWeek.toFixed(1)} hours/week). ${otHours > 60 ? 'May indicate workload issues or burnout risk.' : 'Shows strong commitment but monitor for work-life balance.'}`,
                descriptionTh: `ทำงานโอที ${otHours.toFixed(1)} ชั่วโมง (เฉลี่ย ${avgOtPerWeek.toFixed(1)} ชั่วโมง/สัปดาห์) ${otHours > 60 ? 'อาจบ่งชี้ปัญหาภาระงานหรือความเสี่ยงต่อความเหนื่อยล้า' : 'แสดงความมุ่งมั่นสูง แต่ควรติดตามสมดุลชีวิตการทำงาน'}`,
                recommendation: otHours > 60 
                    ? 'Review workload distribution and consider additional resources or process improvements.'
                    : 'Acknowledge dedication but ensure adequate rest and work-life balance.',
                recommendationTh: otHours > 60
                    ? 'ตรวจสอบการกระจายงานและพิจารณาเพิ่มทรัพยากรหรือปรับปรุงกระบวนการ'
                    : 'ยอมรับความทุ่มเท แต่ให้แน่ใจว่ามีการพักผ่อนและสมดุลชีวิตการทำงานที่เพียงพอ',
                actionable: true,
                actionItems: otHours > 60 ? [
                    'Review and redistribute workload',
                    'Consider hiring additional staff',
                    'Identify process bottlenecks',
                    'Schedule mandatory rest periods'
                ] : [
                    'Acknowledge OT contribution',
                    'Ensure proper OT compensation',
                    'Monitor work-life balance',
                    'Discuss workload optimization'
                ],
                actionItemsTh: otHours > 60 ? [
                    'ตรวจสอบและกระจายงานใหม่',
                    'พิจารณาจ้างพนักงานเพิ่มเติม',
                    'ระบุจุดคอขวดของกระบวนการ',
                    'กำหนดช่วงเวลาพักผ่อนบังคับ'
                ] : [
                    'ยอมรับการมีส่วนร่วมของโอที',
                    'ให้แน่ใจว่ามีค่าตอบแทนโอทีที่เหมาะสม',
                    'ติดตามสมดุลชีวิตการทำงาน',
                    'หารือการปรับปรุงภาระงาน'
                ],
                severity: otHours > 60 ? 'high' : 'medium',
                data: { otHours, avgOtPerWeek }
            });
        }

        // 4. Expense Analysis - วิเคราะห์ค่าใช้จ่าย
        if (expenseAmount > 50000 && expenseCount > 0) {
            const avgExpense = expenseAmount / expenseCount;
            insights.push({
                type: 'warning',
                title: 'High Expense Amount',
                titleTh: 'จำนวนค่าใช้จ่ายสูง',
                description: `Total expenses: ${expenseAmount.toFixed(2)} THB (avg ${avgExpense.toFixed(2)} THB per request).`,
                descriptionTh: `ค่าใช้จ่ายรวม: ${expenseAmount.toFixed(2)} บาท (เฉลี่ย ${avgExpense.toFixed(2)} บาทต่อคำขอ)`,
                recommendation: 'Review expense patterns and ensure all expenses are necessary and properly documented.',
                recommendationTh: 'ตรวจสอบรูปแบบค่าใช้จ่ายและให้แน่ใจว่าค่าใช้จ่ายทั้งหมดจำเป็นและมีการบันทึกอย่างถูกต้อง',
                actionable: true,
                actionItems: [
                    'Review expense reports for necessity',
                    'Ensure proper documentation and receipts',
                    'Compare with department averages',
                    'Discuss expense policies if needed'
                ],
                actionItemsTh: [
                    'ตรวจสอบรายงานค่าใช้จ่ายเพื่อความจำเป็น',
                    'ให้แน่ใจว่ามีเอกสารและใบเสร็จที่เหมาะสม',
                    'เปรียบเทียบกับค่าเฉลี่ยของแผนก',
                    'หารือนโยบายค่าใช้จ่ายหากจำเป็น'
                ],
                severity: avgExpense > 10000 ? 'high' : 'medium',
                data: { expenseAmount, expenseCount, avgExpense }
            });
        }

        // 5. Overall Performance Summary
        if (overallScore >= 90) {
            insights.push({
                type: 'success',
                title: 'Outstanding Performance',
                titleTh: 'ประสิทธิภาพการทำงานยอดเยี่ยม',
                description: `Overall performance score: ${overallScore}/100 (Grade ${grade}). Excellent work across all metrics.`,
                descriptionTh: `คะแนนประสิทธิภาพรวม: ${overallScore}/100 (เกรด ${grade}) ทำงานยอดเยี่ยมในทุกตัวชี้วัด`,
                recommendation: 'Maintain excellent performance. Consider for leadership opportunities or special projects.',
                recommendationTh: 'รักษาประสิทธิภาพที่ดีนี้ไว้ พิจารณาโอกาสความเป็นผู้นำหรือโครงการพิเศษ',
                actionable: true,
                actionItems: [
                    'Recognize achievement in performance review',
                    'Consider for promotion or special assignments',
                    'Use as mentor for other employees',
                    'Document best practices'
                ],
                actionItemsTh: [
                    'ยอมรับความสำเร็จในการทบทวนประสิทธิภาพ',
                    'พิจารณาเลื่อนตำแหน่งหรือมอบหมายงานพิเศษ',
                    'ใช้เป็นพี่เลี้ยงสำหรับพนักงานคนอื่น',
                    'บันทึกแนวปฏิบัติที่ดีที่สุด'
                ],
                severity: 'low',
                data: { overallScore, grade }
            });
        } else if (overallScore < 60) {
            insights.push({
                type: 'critical',
                title: 'Performance Improvement Needed',
                titleTh: 'ต้องปรับปรุงประสิทธิภาพ',
                description: `Overall performance score: ${overallScore}/100 (Grade ${grade}). Multiple areas need attention.`,
                descriptionTh: `คะแนนประสิทธิภาพรวม: ${overallScore}/100 (เกรด ${grade}) หลายด้านต้องให้ความสนใจ`,
                recommendation: 'Immediate performance improvement plan required. Focus on attendance, punctuality, and productivity.',
                recommendationTh: 'ต้องมีแผนปรับปรุงประสิทธิภาพทันที เน้นที่การเข้างาน ความตรงต่อเวลา และประสิทธิภาพ',
                actionable: true,
                actionItems: [
                    'Schedule performance improvement meeting',
                    'Create detailed improvement plan with milestones',
                    'Set up weekly check-ins',
                    'Provide additional training or support if needed',
                    'Set clear expectations and goals'
                ],
                actionItemsTh: [
                    'นัดหมายการประชุมปรับปรุงประสิทธิภาพ',
                    'สร้างแผนปรับปรุงรายละเอียดพร้อมเป้าหมาย',
                    'ตั้งค่าการติดตามผลรายสัปดาห์',
                    'ให้การฝึกอบรมหรือการสนับสนุนเพิ่มเติมหากจำเป็น',
                    'กำหนดความคาดหวังและเป้าหมายที่ชัดเจน'
                ],
                severity: 'critical',
                data: { overallScore, grade }
            });
        }

        return insights;
    }

    /**
     * เปรียบเทียบกับข้อมูลในอดีตเพื่อดูแนวโน้ม
     */
    static async getHistoricalComparison(employeeId: number, currentPeriod: {
        start: Date;
        end: Date;
    }): Promise<{
        trend: 'improving' | 'stable' | 'declining';
        previousScore?: number;
        currentScore: number;
        change?: number;
    }> {
        try {
            // คำนวณช่วงเวลาก่อนหน้า (เดือนที่แล้ว)
            const previousStart = new Date(currentPeriod.start);
            previousStart.setMonth(previousStart.getMonth() - 1);
            const previousEnd = new Date(currentPeriod.end);
            previousEnd.setMonth(previousEnd.getMonth() - 1);

            // ดึงข้อมูลเดือนที่แล้ว (ต้องคำนวณใหม่)
            // สำหรับตอนนี้ return แบบง่ายๆ
            return {
                trend: 'stable',
                currentScore: 0
            };
        } catch (error) {
            logger.error('Error getting historical comparison:', error);
            return {
                trend: 'stable',
                currentScore: 0
            };
        }
    }
}

