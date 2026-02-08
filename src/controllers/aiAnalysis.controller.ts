import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { AIAnalysisService } from '../services/aiAnalysis.service';
import { getAttendanceKPI, getExpenseKPI, getEmployeeKPI, getPayrollKPI, getLeaveKPI } from './kpi.controller';

// Get AI insights for all KPIs
export const getAIInsights = async (req: AuthRequest, res: Response) => {
    try {
        const { startDate, endDate, departmentId } = req.query;

        // Get all KPI data directly
        const [attendanceData, expenseData, employeeData, payrollData, leaveData] = await Promise.all([
            getAttendanceKPIData(req),
            getExpenseKPIData(req),
            getEmployeeKPIData(req),
            getPayrollKPIData(req),
            getLeaveKPIData(req)
        ]);

        // Generate AI insights
        const insights = await AIAnalysisService.generateComprehensiveInsights({
            attendance: attendanceData,
            expense: expenseData,
            employee: employeeData,
            payroll: payrollData,
            leave: leaveData
        });

        // Ensure insights is always an array
        const safeInsights = Array.isArray(insights) ? insights : [];

        res.json({
            insights: safeInsights,
            summary: {
                total: safeInsights.length,
                critical: safeInsights.filter(i => i.severity === 'critical').length,
                high: safeInsights.filter(i => i.severity === 'high').length,
                medium: safeInsights.filter(i => i.severity === 'medium').length,
                low: safeInsights.filter(i => i.severity === 'low').length
            },
            generatedAt: new Date().toISOString()
        });
    } catch (error: any) {
        console.error('Get AI insights error:', error);
        res.status(500).json({
            message: 'Error generating AI insights',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Helper functions to get KPI data (extracted logic from controllers)
async function getAttendanceKPIData(req: AuthRequest): Promise<any> {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            date: { gte: start, lte: end }
        };

        if (role === 'EMPLOYEE') {
            whereClause.userId = userId;
        } else if (departmentId) {
            const deptUsers = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            whereClause.userId = { in: deptUsers.map(u => u.id) };
        }

        const attendances = await prisma.attendance.findMany({
            where: whereClause,
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        department: true,
                        departmentId: true
                    }
                }
            }
        });

        // Get total employees in scope
        let totalEmployees = 0;
        if (role === 'EMPLOYEE') {
            totalEmployees = 1;
        } else if (departmentId) {
            totalEmployees = await prisma.user.count({
                where: { departmentId: parseInt(departmentId as string) }
            });
        } else {
            totalEmployees = await prisma.user.count({
                where: { role: { not: 'HR_ADMIN' } }
            });
        }

        const totalRecords = attendances.length;
        const presentCount = attendances.filter(a => a.status === 'PRESENT').length;
        const lateCount = attendances.filter(a => a.status === 'LATE').length;
        const absentCount = attendances.filter(a => a.status === 'ABSENT').length;
        const leaveCount = attendances.filter(a => a.status === 'LEAVE').length;
        
        const uniquePresentEmployees = new Set(
            attendances.filter(a => a.status === 'PRESENT' || a.status === 'LATE').map(a => a.userId)
        ).size;
        
        const attendanceRate = totalRecords > 0 ? (presentCount / totalRecords) * 100 : 0;
        const employeeAttendanceRate = totalEmployees > 0 
            ? (uniquePresentEmployees / totalEmployees) * 100 
            : 0;
        const lateRate = totalRecords > 0 ? (lateCount / totalRecords) * 100 : 0;
        const absentRate = totalRecords > 0 ? (absentCount / totalRecords) * 100 : 0;

        const totalWorkHours = attendances
            .filter(a => a.workHours)
            .reduce((sum, a) => sum + (a.workHours || 0), 0);
        const avgWorkHours = totalRecords > 0 ? totalWorkHours / totalRecords : 0;

        const dailyStats: { [key: string]: { present: number; late: number; absent: number; leave: number } } = {};
        attendances.forEach(a => {
            const dateKey = a.date.toISOString().split('T')[0];
            if (!dailyStats[dateKey]) {
                dailyStats[dateKey] = { present: 0, late: 0, absent: 0, leave: 0 };
            }
            if (a.status === 'PRESENT') dailyStats[dateKey].present++;
            else if (a.status === 'LATE') dailyStats[dateKey].late++;
            else if (a.status === 'ABSENT') dailyStats[dateKey].absent++;
            else if (a.status === 'LEAVE') dailyStats[dateKey].leave++;
        });

        const departmentStats: { [key: string]: { present: number; late: number; absent: number; total: number } } = {};
        attendances.forEach(a => {
            const dept = a.user?.department || 'Unassigned';
            if (!departmentStats[dept]) {
                departmentStats[dept] = { present: 0, late: 0, absent: 0, total: 0 };
            }
            departmentStats[dept].total++;
            if (a.status === 'PRESENT') departmentStats[dept].present++;
            else if (a.status === 'LATE') departmentStats[dept].late++;
            else if (a.status === 'ABSENT') departmentStats[dept].absent++;
        });

        return {
            summary: {
                totalRecords,
                totalEmployees,
                uniqueEmployeesAttended: uniquePresentEmployees,
                presentCount,
                lateCount,
                absentCount,
                leaveCount,
                attendanceRate: parseFloat(attendanceRate.toFixed(2)),
                employeeAttendanceRate: parseFloat(employeeAttendanceRate.toFixed(2)),
                lateRate: parseFloat(lateRate.toFixed(2)),
                absentRate: parseFloat(absentRate.toFixed(2)),
                avgWorkHours: parseFloat(avgWorkHours.toFixed(2))
            },
            dailyTrend: Object.entries(dailyStats).map(([date, stats]) => ({
                date,
                ...stats
            })).sort((a, b) => a.date.localeCompare(b.date)),
            departmentBreakdown: Object.entries(departmentStats).map(([department, stats]) => ({
                department,
                ...stats,
                attendanceRate: stats.total > 0 ? parseFloat(((stats.present / stats.total) * 100).toFixed(2)) : 0
            }))
        };
    } catch (error) {
        console.error('Error getting attendance KPI data:', error);
        return null;
    }
}

async function getExpenseKPIData(req: AuthRequest): Promise<any> {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            createdAt: { gte: start, lte: end }
        };

        if (role === 'EMPLOYEE') {
            whereClause.userId = userId;
        } else if (departmentId) {
            const deptUsers = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            whereClause.userId = { in: deptUsers.map(u => u.id) };
        }

        const expenses = await prisma.expense.findMany({
            where: whereClause,
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        department: true
                    }
                }
            }
        });

        const totalExpenses = expenses.length;
        const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
        const pendingAmount = expenses.filter(e => e.status === 'PENDING').reduce((sum, e) => sum + e.amount, 0);
        const approvedAmount = expenses.filter(e => e.status === 'APPROVED').reduce((sum, e) => sum + e.amount, 0);
        const paidAmount = expenses.filter(e => e.status === 'PAID').reduce((sum, e) => sum + e.amount, 0);
        const rejectedAmount = expenses.filter(e => e.status === 'REJECTED').reduce((sum, e) => sum + e.amount, 0);

        const categoryStats: { [key: string]: { count: number; amount: number } } = {};
        expenses.forEach(e => {
            if (!categoryStats[e.category]) {
                categoryStats[e.category] = { count: 0, amount: 0 };
            }
            categoryStats[e.category].count++;
            categoryStats[e.category].amount += e.amount;
        });

        const dailyStats: { [key: string]: { count: number; amount: number } } = {};
        expenses.forEach(e => {
            const dateKey = e.date.toISOString().split('T')[0];
            if (!dailyStats[dateKey]) {
                dailyStats[dateKey] = { count: 0, amount: 0 };
            }
            dailyStats[dateKey].count++;
            dailyStats[dateKey].amount += e.amount;
        });

        const departmentStats: { [key: string]: { count: number; amount: number } } = {};
        expenses.forEach(e => {
            const dept = e.user?.department || 'Unassigned';
            if (!departmentStats[dept]) {
                departmentStats[dept] = { count: 0, amount: 0 };
            }
            departmentStats[dept].count++;
            departmentStats[dept].amount += e.amount;
        });

        return {
            summary: {
                totalExpenses,
                totalAmount: parseFloat(totalAmount.toFixed(2)),
                pendingAmount: parseFloat(pendingAmount.toFixed(2)),
                approvedAmount: parseFloat(approvedAmount.toFixed(2)),
                paidAmount: parseFloat(paidAmount.toFixed(2)),
                rejectedAmount: parseFloat(rejectedAmount.toFixed(2)),
                avgExpenseAmount: totalExpenses > 0 ? parseFloat((totalAmount / totalExpenses).toFixed(2)) : 0
            },
            categoryBreakdown: Object.entries(categoryStats).map(([category, stats]) => ({
                category,
                count: stats.count,
                amount: parseFloat(stats.amount.toFixed(2)),
                percentage: totalAmount > 0 ? parseFloat(((stats.amount / totalAmount) * 100).toFixed(2)) : 0
            })),
            dailyTrend: Object.entries(dailyStats).map(([date, stats]) => ({
                date,
                count: stats.count,
                amount: parseFloat(stats.amount.toFixed(2))
            })).sort((a, b) => a.date.localeCompare(b.date)),
            departmentBreakdown: Object.entries(departmentStats).map(([department, stats]) => ({
                department,
                count: stats.count,
                amount: parseFloat(stats.amount.toFixed(2)),
                percentage: totalAmount > 0 ? parseFloat(((stats.amount / totalAmount) * 100).toFixed(2)) : 0
            }))
        };
    } catch (error) {
        console.error('Error getting expense KPI data:', error);
        return null;
    }
}

async function getEmployeeKPIData(req: AuthRequest): Promise<any> {
    try {
        const { departmentId } = req.query;

        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        const whereClause: any = {};
        if (departmentId) {
            whereClause.departmentId = parseInt(departmentId as string);
        }

        const employees = await prisma.user.findMany({
            where: whereClause,
            include: {
                departmentRef: {
                    select: {
                        id: true,
                        name: true,
                        nameTh: true
                    }
                }
            }
        });

        const totalEmployees = employees.length;

        const departmentStats: { [key: string]: number } = {};
        employees.forEach(e => {
            const dept = e.departmentRef?.name || e.department || 'Unassigned';
            departmentStats[dept] = (departmentStats[dept] || 0) + 1;
        });

        const positionStats: { [key: string]: number } = {};
        employees.forEach(e => {
            const pos = e.position || 'Unassigned';
            positionStats[pos] = (positionStats[pos] || 0) + 1;
        });

        const roleStats: { [key: string]: number } = {};
        employees.forEach(e => {
            roleStats[e.role] = (roleStats[e.role] || 0) + 1;
        });

        const probations = await prisma.probation.findMany({
            where: {
                userId: whereClause.departmentId ? { in: employees.map(e => e.id) } : undefined
            }
        });

        const probationStats = {
            inProgress: probations.filter(p => p.status === 'In Progress').length,
            passed: probations.filter(p => p.status === 'Passed').length,
            failed: probations.filter(p => p.status === 'Failed').length,
            extended: probations.filter(p => p.status === 'Extended').length
        };

        const resignations = await prisma.resignation.findMany({
            where: {
                userId: whereClause.departmentId ? { in: employees.map(e => e.id) } : undefined
            }
        });

        const resignationStats = {
            pending: resignations.filter(r => r.status === 'Pending').length,
            approved: resignations.filter(r => r.status === 'Approved').length,
            completed: resignations.filter(r => r.status === 'Completed').length
        };

        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        const recentResignations = resignations.filter(r => 
            new Date(r.submitDate) >= threeMonthsAgo
        ).length;
        const turnoverRate = totalEmployees > 0
            ? parseFloat(((recentResignations / totalEmployees) * 100).toFixed(2))
            : 0;

        const twelveMonthsAgo = new Date();
        twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
        const monthlyHires: { [key: string]: number } = {};
        employees.forEach(e => {
            const hireDate = new Date(e.startDate);
            if (hireDate >= twelveMonthsAgo) {
                const monthKey = `${hireDate.getFullYear()}-${String(hireDate.getMonth() + 1).padStart(2, '0')}`;
                monthlyHires[monthKey] = (monthlyHires[monthKey] || 0) + 1;
            }
        });

        return {
            summary: {
                totalEmployees,
                probationPassRate: probations.length > 0
                    ? parseFloat(((probationStats.passed / probations.length) * 100).toFixed(2))
                    : 0,
                turnoverRate,
                activeEmployees: totalEmployees - resignationStats.completed
            },
            departmentBreakdown: Object.entries(departmentStats).map(([department, count]) => ({
                department,
                count,
                percentage: totalEmployees > 0 ? parseFloat(((count / totalEmployees) * 100).toFixed(2)) : 0
            })),
            positionBreakdown: Object.entries(positionStats).map(([position, count]) => ({
                position,
                count,
                percentage: totalEmployees > 0 ? parseFloat(((count / totalEmployees) * 100).toFixed(2)) : 0
            })),
            roleBreakdown: Object.entries(roleStats).map(([role, count]) => ({
                role,
                count,
                percentage: totalEmployees > 0 ? parseFloat(((count / totalEmployees) * 100).toFixed(2)) : 0
            })),
            probationStats,
            resignationStats,
            monthlyHires: Object.entries(monthlyHires).map(([month, count]) => ({
                month,
                count
            })).sort((a, b) => a.month.localeCompare(b.month))
        };
    } catch (error) {
        console.error('Error getting employee KPI data:', error);
        return null;
    }
}

async function getPayrollKPIData(req: AuthRequest): Promise<any> {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            calculatedAt: { gte: start, lte: end }
        };

        if (role === 'EMPLOYEE') {
            whereClause.userId = userId;
        } else if (departmentId) {
            const deptUsers = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            whereClause.userId = { in: deptUsers.map(u => u.id) };
        }

        const payrollRecords = await prisma.payrollRecord.findMany({
            where: whereClause,
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        department: true
                    }
                }
            }
        });

        const totalRecords = payrollRecords.length;
        const totalBaseSalary = payrollRecords.reduce((sum, p) => sum + p.baseSalary, 0);
        const totalAllowances = payrollRecords.reduce((sum, p) => sum + p.allowances, 0);
        const totalDeductions = payrollRecords.reduce((sum, p) => sum + p.deductions, 0);
        const totalOvertime = payrollRecords.reduce((sum, p) => sum + p.overtime, 0);
        const totalBonus = payrollRecords.reduce((sum, p) => sum + p.bonus, 0);
        const totalNetSalary = payrollRecords.reduce((sum, p) => sum + p.netSalary, 0);

        const departmentStats: { [key: string]: { count: number; totalSalary: number; avgSalary: number } } = {};
        payrollRecords.forEach(p => {
            const dept = p.user?.department || 'Unassigned';
            if (!departmentStats[dept]) {
                departmentStats[dept] = { count: 0, totalSalary: 0, avgSalary: 0 };
            }
            departmentStats[dept].count++;
            departmentStats[dept].totalSalary += p.netSalary;
        });

        Object.keys(departmentStats).forEach(dept => {
            departmentStats[dept].avgSalary = departmentStats[dept].totalSalary / departmentStats[dept].count;
        });

        const monthlyStats: { [key: string]: { count: number; totalSalary: number } } = {};
        payrollRecords.forEach(p => {
            let monthKey = p.period;
            if (!monthKey) {
                const date = new Date(p.calculatedAt);
                monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            }
            if (!monthlyStats[monthKey]) {
                monthlyStats[monthKey] = { count: 0, totalSalary: 0 };
            }
            monthlyStats[monthKey].count++;
            monthlyStats[monthKey].totalSalary += p.netSalary;
        });

        const salaryRanges = {
            '0-20000': 0,
            '20001-40000': 0,
            '40001-60000': 0,
            '60001-80000': 0,
            '80001-100000': 0,
            '100000+': 0
        };

        payrollRecords.forEach(p => {
            const salary = p.netSalary;
            if (salary <= 20000) salaryRanges['0-20000']++;
            else if (salary <= 40000) salaryRanges['20001-40000']++;
            else if (salary <= 60000) salaryRanges['40001-60000']++;
            else if (salary <= 80000) salaryRanges['60001-80000']++;
            else if (salary <= 100000) salaryRanges['80001-100000']++;
            else salaryRanges['100000+']++;
        });

        return {
            summary: {
                totalRecords,
                totalBaseSalary: parseFloat(totalBaseSalary.toFixed(2)),
                totalAllowances: parseFloat(totalAllowances.toFixed(2)),
                totalDeductions: parseFloat(totalDeductions.toFixed(2)),
                totalOvertime: parseFloat(totalOvertime.toFixed(2)),
                totalBonus: parseFloat(totalBonus.toFixed(2)),
                totalNetSalary: parseFloat(totalNetSalary.toFixed(2)),
                avgNetSalary: totalRecords > 0 ? parseFloat((totalNetSalary / totalRecords).toFixed(2)) : 0
            },
            departmentBreakdown: Object.entries(departmentStats).map(([department, stats]) => ({
                department,
                count: stats.count,
                totalSalary: parseFloat(stats.totalSalary.toFixed(2)),
                avgSalary: parseFloat(stats.avgSalary.toFixed(2)),
                percentage: totalNetSalary > 0 ? parseFloat(((stats.totalSalary / totalNetSalary) * 100).toFixed(2)) : 0
            })),
            monthlyTrend: Object.entries(monthlyStats).map(([month, stats]) => ({
                month,
                count: stats.count,
                totalSalary: parseFloat(stats.totalSalary.toFixed(2))
            })).sort((a, b) => a.month.localeCompare(b.month)),
            salaryDistribution: Object.entries(salaryRanges).map(([range, count]) => ({
                range,
                count,
                percentage: totalRecords > 0 ? parseFloat(((count / totalRecords) * 100).toFixed(2)) : 0
            }))
        };
    } catch (error) {
        console.error('Error getting payroll KPI data:', error);
        return null;
    }
}

async function getLeaveKPIData(req: AuthRequest): Promise<any> {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const { PrismaClient } = await import('@prisma/client');
        const prisma = new PrismaClient();

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            createdAt: { gte: start, lte: end }
        };

        if (role === 'EMPLOYEE') {
            whereClause.userId = userId;
        } else if (departmentId) {
            const deptUsers = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            whereClause.userId = { in: deptUsers.map(u => u.id) };
        }

        const leaveRequests = await prisma.leaveRequest.findMany({
            where: whereClause,
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        department: true
                    }
                }
            }
        });

        const totalRequests = leaveRequests.length;
        const totalDays = leaveRequests.reduce((sum, l) => sum + l.days, 0);
        const pendingCount = leaveRequests.filter(l => l.status === 'PENDING').length;
        const approvedCount = leaveRequests.filter(l => l.status === 'APPROVED').length;
        const rejectedCount = leaveRequests.filter(l => l.status === 'REJECTED').length;

        const typeStats: { [key: string]: { count: number; days: number } } = {};
        leaveRequests.forEach(l => {
            if (!typeStats[l.type]) {
                typeStats[l.type] = { count: 0, days: 0 };
            }
            typeStats[l.type].count++;
            typeStats[l.type].days += l.days;
        });

        const departmentStats: { [key: string]: { count: number; days: number } } = {};
        leaveRequests.forEach(l => {
            const dept = l.user?.department || 'Unassigned';
            if (!departmentStats[dept]) {
                departmentStats[dept] = { count: 0, days: 0 };
            }
            departmentStats[dept].count++;
            departmentStats[dept].days += l.days;
        });

        const dailyStats: { [key: string]: { count: number; days: number } } = {};
        leaveRequests.forEach(l => {
            const dateKey = l.createdAt.toISOString().split('T')[0];
            if (!dailyStats[dateKey]) {
                dailyStats[dateKey] = { count: 0, days: 0 };
            }
            dailyStats[dateKey].count++;
            dailyStats[dateKey].days += l.days;
        });

        const approvalRate = totalRequests > 0
            ? parseFloat(((approvedCount / totalRequests) * 100).toFixed(2))
            : 0;

        return {
            summary: {
                totalRequests,
                totalDays: parseFloat(totalDays.toFixed(2)),
                pendingCount,
                approvedCount,
                rejectedCount,
                approvalRate,
                avgDaysPerRequest: totalRequests > 0 ? parseFloat((totalDays / totalRequests).toFixed(2)) : 0
            },
            typeBreakdown: Object.entries(typeStats).map(([type, stats]) => ({
                type,
                count: stats.count,
                days: parseFloat(stats.days.toFixed(2)),
                percentage: totalDays > 0 ? parseFloat(((stats.days / totalDays) * 100).toFixed(2)) : 0
            })),
            departmentBreakdown: Object.entries(departmentStats).map(([department, stats]) => ({
                department,
                count: stats.count,
                days: parseFloat(stats.days.toFixed(2)),
                percentage: totalDays > 0 ? parseFloat(((stats.days / totalDays) * 100).toFixed(2)) : 0
            })),
            dailyTrend: Object.entries(dailyStats).map(([date, stats]) => ({
                date,
                count: stats.count,
                days: parseFloat(stats.days.toFixed(2))
            })).sort((a, b) => a.date.localeCompare(b.date))
        };
    } catch (error) {
        console.error('Error getting leave KPI data:', error);
        return null;
    }
}

