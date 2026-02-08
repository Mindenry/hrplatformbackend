import { Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';
import { PerformanceInsightService } from '../services/performanceInsight.service';

// Performance Score Calculation
// ใช้สูตรพิเศษที่คำนวณจากข้อมูลจริงทั้งหมด
interface PerformanceMetrics {
    attendanceScore: number;      // 0-100 (มาสาย, ขาดงาน, เข้างาน)
    punctualityScore: number;     // 0-100 (ความตรงต่อเวลา)
    leaveScore: number;           // 0-100 (การลา - ลาเยอะ = ลดคะแนน)
    expenseScore: number;         // 0-100 (ค่าใช้จ่าย - ใช้เยอะเกิน = ลดคะแนน)
    otScore: number;               // 0-100 (OT - OT เยอะ = เพิ่มคะแนน)
    productivityScore: number;    // 0-100 (ประสิทธิภาพการทำงาน)
    overallScore: number;          // 0-100 (คะแนนรวม)
    grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';  // เกรด
    insights: string[];          // Performance insights
    trends: {
        attendance: 'improving' | 'stable' | 'declining';
        productivity: 'improving' | 'stable' | 'declining';
    };
}

// คำนวณคะแนนด้วย Algorithm พิเศษ
function calculatePerformanceScore(metrics: {
    attendanceRate: number;
    lateCount: number;
    absentCount: number;
    leaveDays: number;
    expenseAmount: number;
    expenseCount: number;
    otHours: number;
    workingDays: number;
}): PerformanceMetrics {
    const { attendanceRate, lateCount, absentCount, leaveDays, expenseAmount, expenseCount, otHours, workingDays } = metrics;

    // 1. Attendance Score (40% weight) - มาสายและขาดงานหักคะแนน
    const latePenalty = Math.min(lateCount * 2, 30); // มาสาย 1 ครั้ง = -2 คะแนน, สูงสุด -30
    const absentPenalty = Math.min(absentCount * 5, 50); // ขาดงาน 1 ครั้ง = -5 คะแนน, สูงสุด -50
    const attendanceScore = Math.max(0, Math.min(100,
        (attendanceRate * 100) - latePenalty - absentPenalty
    ));

    // 2. Punctuality Score (15% weight) - ความตรงต่อเวลา
    const punctualityScore = Math.max(0, Math.min(100,
        100 - (lateCount / Math.max(workingDays, 1)) * 100
    ));

    // 3. Leave Score (15% weight) - การลา (ลาเยอะ = ลดคะแนน แต่ไม่หักมาก)
    const leavePenalty = Math.min(leaveDays * 1.5, 30); // ลา 1 วัน = -1.5 คะแนน, สูงสุด -30
    const leaveScore = Math.max(0, Math.min(100, 100 - leavePenalty));

    // 4. Expense Score (10% weight) - ค่าใช้จ่าย (ใช้เยอะเกิน = ลดคะแนน)
    const avgExpensePerRequest = expenseCount > 0 ? expenseAmount / expenseCount : 0;
    const expensePenalty = avgExpensePerRequest > 5000 ? Math.min((avgExpensePerRequest - 5000) / 100, 20) : 0;
    const expenseScore = Math.max(0, Math.min(100, 100 - expensePenalty));

    // 5. OT Score (10% weight) - OT (OT เยอะ = เพิ่มคะแนน แต่มีขีดจำกัด)
    const otBonus = Math.min(otHours / 10, 20); // OT 10 ชั่วโมง = +20 คะแนน, สูงสุด +20
    const otScore = Math.max(0, Math.min(100, 50 + otBonus)); // เริ่มที่ 50, เพิ่มได้สูงสุด 100

    // 6. Productivity Score (10% weight) - ประสิทธิภาพ (คำนวณจากหลายปัจจัย)
    const productivityFactors = {
        attendance: attendanceRate,
        punctuality: punctualityScore / 100,
        ot: Math.min(otHours / 40, 1), // OT 40 ชม. = 1.0
        expense: expenseCount > 0 ? Math.min(expenseCount / 5, 1) : 0.5 // มีค่าใช้จ่าย = ดี
    };
    const productivityScore = (
        productivityFactors.attendance * 0.4 +
        productivityFactors.punctuality * 0.3 +
        productivityFactors.ot * 0.2 +
        productivityFactors.expense * 0.1
    ) * 100;

    // Overall Score - Weighted Average
    const overallScore = Math.round(
        attendanceScore * 0.40 +
        punctualityScore * 0.15 +
        leaveScore * 0.15 +
        expenseScore * 0.10 +
        otScore * 0.10 +
        productivityScore * 0.10
    );

    // Grade Assignment
    let grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
    if (overallScore >= 95) grade = 'S';
    else if (overallScore >= 85) grade = 'A';
    else if (overallScore >= 75) grade = 'B';
    else if (overallScore >= 65) grade = 'C';
    else if (overallScore >= 50) grade = 'D';
    else grade = 'F';

    // Generate actionable insights using enhanced service
    const performanceInsights = PerformanceInsightService.generateInsights({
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
        employeeId: 0, // Will be set later
        employeeName: ''
    });
    
    // Convert to simple string array for backward compatibility
    const insights: string[] = performanceInsights.map(insight => {
        // Use Thai if available, otherwise English
        return insight.titleTh || insight.title;
    });

    // Trends (simplified - compare with previous period)
    const trends = {
        attendance: (attendanceScore >= 80 ? 'stable' : 'declining') as 'improving' | 'stable' | 'declining',
        productivity: (overallScore >= 75 ? 'stable' : 'declining') as 'improving' | 'stable' | 'declining'
    };

    return {
        attendanceScore: Math.round(attendanceScore),
        punctualityScore: Math.round(punctualityScore),
        leaveScore: Math.round(leaveScore),
        expenseScore: Math.round(expenseScore),
        otScore: Math.round(otScore),
        productivityScore: Math.round(productivityScore),
        overallScore,
        grade,
        insights,
        trends
    };
}

// Get Employee Performance KPI
export const getEmployeePerformance = async (req: AuthRequest, res: Response) => {
    try {
        const { userId, startDate, endDate, departmentId } = req.query;
        const currentUserId = req.user?.id;
        const role = req.user?.role;

        // Set date range (default: current month)
        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        // Build user filter
        let userIds: number[] = [];
        if (userId) {
            userIds = [parseInt(userId as string)];
        } else if (role === 'EMPLOYEE') {
            userIds = [currentUserId!];
        } else if (departmentId) {
            const deptUsers = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            userIds = deptUsers.map(u => u.id);
        } else {
            // Get all active employees
            const allUsers = await prisma.user.findMany({
                where: { role: { in: ['EMPLOYEE', 'MANAGER', 'CEO'] } },
                select: { id: true }
            });
            userIds = allUsers.map(u => u.id);
        }

        // Get all data for each employee
        const performanceData = await Promise.all(userIds.map(async (uid) => {
            // Get attendance data
            const attendances = await prisma.attendance.findMany({
                where: {
                    userId: uid,
                    date: { gte: start, lte: end }
                }
            });

            // Get leave data
            const leaves = await prisma.leaveRequest.findMany({
                where: {
                    userId: uid,
                    status: 'APPROVED',
                    OR: [
                        { startDate: { gte: start, lte: end } },
                        { endDate: { gte: start, lte: end } }
                    ]
                }
            });

            // Get expense data
            const expenses = await prisma.expense.findMany({
                where: {
                    userId: uid,
                    date: { gte: start, lte: end }
                }
            });

            // Get OT data
            const otRequests = await prisma.oTRequest.findMany({
                where: {
                    userId: uid,
                    status: 'APPROVED',
                    date: { gte: start, lte: end }
                }
            });

            // Get user info
            const user = await prisma.user.findUnique({
                where: { id: uid },
                select: {
                    id: true,
                    employeeId: true,
                    firstName: true,
                    lastName: true,
                    firstNameTh: true,
                    lastNameTh: true,
                    department: true,
                    position: true,
                    profileImage: true,
                    role: true
                }
            });

            if (!user) return null;

            // Calculate metrics
            const workingDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
            const presentCount = attendances.filter(a => a.status === 'PRESENT').length;
            const lateCount = attendances.filter(a => a.status === 'LATE').length;
            const absentCount = attendances.filter(a => a.status === 'ABSENT').length;
            const leaveDays = leaves.reduce((sum, l) => sum + l.days, 0);
            const expenseAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
            const expenseCount = expenses.length;
            const otHours = otRequests.reduce((sum, ot) => sum + (ot.hours || 0), 0);
            const attendanceRate = workingDays > 0 ? (presentCount + lateCount) / workingDays : 0;

            // Calculate Performance Score
            const performance = calculatePerformanceScore({
                attendanceRate,
                lateCount,
                absentCount,
                leaveDays,
                expenseAmount,
                expenseCount,
                otHours,
                workingDays
            });

            // Generate enhanced insights with employee context
            const performanceInsights = PerformanceInsightService.generateInsights({
                ...performance,
                attendanceRate,
                lateCount,
                absentCount,
                leaveDays,
                expenseAmount,
                expenseCount,
                otHours,
                workingDays,
                employeeId: user.id,
                employeeName: `${user.firstName} ${user.lastName}`
            });
            
            // Override insights with enhanced version (use Thai by default)
            performance.insights = performanceInsights.map(insight => {
                // Format: "Title: Description - Recommendation"
                return `${insight.titleTh}: ${insight.descriptionTh} - ${insight.recommendationTh}`;
            });

            return {
                employee: {
                    id: user.id,
                    employeeId: user.employeeId,
                    name: `${user.firstName} ${user.lastName}`,
                    nameTh: user.firstNameTh && user.lastNameTh
                        ? `${user.firstNameTh} ${user.lastNameTh}`
                        : `${user.firstName} ${user.lastName}`,
                    department: user.department || 'Unassigned',
                    position: user.position || 'Staff',
                    profileImage: user.profileImage,
                    role: user.role
                },
                metrics: {
                    workingDays,
                    presentCount,
                    lateCount,
                    absentCount,
                    leaveDays,
                    expenseAmount: parseFloat(expenseAmount.toFixed(2)),
                    expenseCount,
                    otHours: parseFloat(otHours.toFixed(1)),
                    attendanceRate: parseFloat((attendanceRate * 100).toFixed(2))
                },
                performance
            };
        }));

        // Filter out nulls
        const validData = performanceData.filter(d => d !== null);

        // Sort by overall score (descending)
        validData.sort((a, b) => b!.performance.overallScore - a!.performance.overallScore);

        // Calculate statistics
        const totalEmployees = validData.length;
        const avgScore = totalEmployees > 0
            ? validData.reduce((sum, d) => sum + d!.performance.overallScore, 0) / totalEmployees
            : 0;
        const gradeDistribution = {
            S: validData.filter(d => d!.performance.grade === 'S').length,
            A: validData.filter(d => d!.performance.grade === 'A').length,
            B: validData.filter(d => d!.performance.grade === 'B').length,
            C: validData.filter(d => d!.performance.grade === 'C').length,
            D: validData.filter(d => d!.performance.grade === 'D').length,
            F: validData.filter(d => d!.performance.grade === 'F').length
        };

        res.json({
            period: {
                start: start.toISOString().split('T')[0],
                end: end.toISOString().split('T')[0]
            },
            summary: {
                totalEmployees,
                avgScore: parseFloat(avgScore.toFixed(2)),
                gradeDistribution
            },
            employees: validData
        });
    } catch (error: any) {
        logger.error('Get employee performance error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching employee performance',
            code: 'SERVER_ERROR'
        });
    }
};

// Get single employee performance detail
export const getEmployeePerformanceDetail = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { startDate, endDate } = req.query;
        const currentUserId = req.user?.id;
        const role = req.user?.role;

        // Check permission
        if (role === 'EMPLOYEE' && parseInt(id) !== currentUserId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Set date range (default: last 3 months)
        const now = new Date();
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth() - 2, 1);

        const userId = parseInt(id);

        // Get user info
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                employeeId: true,
                firstName: true,
                lastName: true,
                firstNameTh: true,
                lastNameTh: true,
                department: true,
                position: true,
                profileImage: true,
                role: true,
                startDate: true
            }
        });

        if (!user) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        // Get monthly performance data
        const monthlyData = [];
        for (let month = 0; month < 3; month++) {
            const monthStart = new Date(now.getFullYear(), now.getMonth() - month, 1);
            const monthEnd = new Date(now.getFullYear(), now.getMonth() - month + 1, 0);

            const attendances = await prisma.attendance.findMany({
                where: {
                    userId,
                    date: { gte: monthStart, lte: monthEnd }
                }
            });

            const leaves = await prisma.leaveRequest.findMany({
                where: {
                    userId,
                    status: 'APPROVED',
                    OR: [
                        { startDate: { gte: monthStart, lte: monthEnd } },
                        { endDate: { gte: monthStart, lte: monthEnd } }
                    ]
                }
            });

            const expenses = await prisma.expense.findMany({
                where: {
                    userId,
                    date: { gte: monthStart, lte: monthEnd }
                }
            });

            const otRequests = await prisma.oTRequest.findMany({
                where: {
                    userId: userId,
                    status: 'APPROVED',
                    date: { gte: monthStart, lte: monthEnd }
                }
            });

            const workingDays = Math.ceil((monthEnd.getTime() - monthStart.getTime()) / (1000 * 60 * 60 * 24));
            const presentCount = attendances.filter(a => a.status === 'PRESENT').length;
            const lateCount = attendances.filter(a => a.status === 'LATE').length;
            const absentCount = attendances.filter(a => a.status === 'ABSENT').length;
            const leaveDays = leaves.reduce((sum, l) => sum + l.days, 0);
            const expenseAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
            const expenseCount = expenses.length;
            const otHours = otRequests.reduce((sum, ot) => sum + (ot.hours || 0), 0);
            const attendanceRate = workingDays > 0 ? (presentCount + lateCount) / workingDays : 0;

            const performance = calculatePerformanceScore({
                attendanceRate,
                lateCount,
                absentCount,
                leaveDays,
                expenseAmount,
                expenseCount,
                otHours,
                workingDays
            });

            // Generate enhanced insights for this month
            const performanceInsights = PerformanceInsightService.generateInsights({
                ...performance,
                attendanceRate,
                lateCount,
                absentCount,
                leaveDays,
                expenseAmount,
                expenseCount,
                otHours,
                workingDays,
                employeeId: userId,
                employeeName: `${user.firstName} ${user.lastName}`
            });
            
            // Override insights with enhanced version
            performance.insights = performanceInsights.map(insight => {
                return `${insight.titleTh}: ${insight.descriptionTh} - ${insight.recommendationTh}`;
            });

            monthlyData.push({
                month: `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, '0')}`,
                monthName: monthStart.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }),
                metrics: {
                    workingDays,
                    presentCount,
                    lateCount,
                    absentCount,
                    leaveDays,
                    expenseAmount: parseFloat(expenseAmount.toFixed(2)),
                    expenseCount,
                    otHours: parseFloat(otHours.toFixed(1)),
                    attendanceRate: parseFloat((attendanceRate * 100).toFixed(2))
                },
                performance
            });
        }

        res.json({
            employee: {
                id: user.id,
                employeeId: user.employeeId,
                name: `${user.firstName} ${user.lastName}`,
                nameTh: user.firstNameTh && user.lastNameTh
                    ? `${user.firstNameTh} ${user.lastNameTh}`
                    : `${user.firstName} ${user.lastName}`,
                department: user.department || 'Unassigned',
                position: user.position || 'Staff',
                profileImage: user.profileImage,
                role: user.role,
                startDate: user.startDate
            },
            monthlyData: monthlyData.reverse() // Oldest first
        });
    } catch (error: any) {
        logger.error('Get employee performance detail error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error fetching employee performance detail',
            code: 'SERVER_ERROR'
        });
    }
};

