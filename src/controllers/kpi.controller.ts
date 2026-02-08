import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest } from '../middlewares/auth.middleware';

const prisma = new PrismaClient();

// Get Attendance KPI
export const getAttendanceKPI = async (req: AuthRequest, res: Response) => {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        // Set date range (default: current month)
        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        // Build query conditions
        const whereClause: any = {
            date: {
                gte: start,
                lte: end
            }
        };

        // If employee, only see own data
        if (role === 'EMPLOYEE') {
            whereClause.userId = userId;
        } else if (departmentId) {
            // If department specified, filter employees in that department
            const deptUsers = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            whereClause.userId = { in: deptUsers.map(u => u.id) };
        }

        // Get attendance data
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

        // Calculate statistics from actual attendance records
        const totalRecords = attendances.length;
        const presentCount = attendances.filter(a => a.status === 'PRESENT').length;
        const lateCount = attendances.filter(a => a.status === 'LATE').length;
        const absentCount = attendances.filter(a => a.status === 'ABSENT').length;
        const leaveCount = attendances.filter(a => a.status === 'LEAVE').length;

        // Get unique employees from attendance records (actual employees who have attendance data)
        const uniqueEmployeeIdsInRecords = new Set(attendances.map(a => a.userId));
        const uniquePresentEmployees = new Set(
            attendances.filter(a => a.status === 'PRESENT' || a.status === 'LATE').map(a => a.userId)
        ).size;

        // Get total employees who should be counted (based on same filter as attendance records)
        let totalEmployees = 0;
        if (role === 'EMPLOYEE') {
            totalEmployees = 1;
        } else if (departmentId) {
            // Count employees in the same department as attendance records
            const deptUserIds = await prisma.user.findMany({
                where: { departmentId: parseInt(departmentId as string) },
                select: { id: true }
            });
            totalEmployees = deptUserIds.length;
            
            // Also verify: if attendance records have employees not in this department, use the max
            const maxEmployees = Math.max(totalEmployees, uniqueEmployeeIdsInRecords.size);
            // Use the actual count from records if it's higher (means there are records for employees in this scope)
            totalEmployees = maxEmployees;
        } else {
            // Count all active employees (excluding HR_ADMIN)
            totalEmployees = await prisma.user.count({
                where: { 
                    role: { not: 'HR_ADMIN' },
                    // Only count employees who have attendance records or are active
                    OR: [
                        { id: { in: Array.from(uniqueEmployeeIdsInRecords) } },
                        { role: { in: ['EMPLOYEE', 'MANAGER', 'CEO'] } }
                    ]
                }
            });
            
            // Use the actual count from records if it's higher
            totalEmployees = Math.max(totalEmployees, uniqueEmployeeIdsInRecords.size);
        }

        // Calculate attendance rates
        const attendanceRate = totalRecords > 0 ? (presentCount / totalRecords) * 100 : 0;
        const lateRate = totalRecords > 0 ? (lateCount / totalRecords) * 100 : 0;
        const absentRate = totalRecords > 0 ? (absentCount / totalRecords) * 100 : 0;
        
        // Employee attendance rate: based on unique employees who attended vs total employees in scope
        // Use the actual unique employees from records as the base (who actually have attendance data)
        // This ensures we're comparing apples to apples
        const actualTotalEmployees = Math.max(totalEmployees, uniqueEmployeeIdsInRecords.size);
        const employeeAttendanceRate = actualTotalEmployees > 0 
            ? (uniquePresentEmployees / actualTotalEmployees) * 100 
            : 0;

        // Calculate average work hours
        const totalWorkHours = attendances
            .filter(a => a.workHours)
            .reduce((sum, a) => sum + (a.workHours || 0), 0);
        const avgWorkHours = totalRecords > 0 ? totalWorkHours / totalRecords : 0;

        // Daily trend statistics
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

        // Department statistics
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

        res.json({
            summary: {
                totalRecords,
                totalEmployees: actualTotalEmployees, // Use actual count based on records
                uniqueEmployeesInRecords: uniqueEmployeeIdsInRecords.size, // Total unique employees with any attendance record
                uniqueEmployeesAttended: uniquePresentEmployees, // Employees who actually attended (PRESENT or LATE)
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
        });
    } catch (error: any) {
        console.error('Get attendance KPI error:', error);
        res.status(500).json({
            message: 'Error fetching attendance KPI',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get Expense KPI
export const getExpenseKPI = async (req: AuthRequest, res: Response) => {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            createdAt: {
                gte: start,
                lte: end
            }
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

        // Summary statistics
        const totalExpenses = expenses.length;
        const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
        const pendingAmount = expenses
            .filter(e => e.status === 'PENDING')
            .reduce((sum, e) => sum + e.amount, 0);
        const approvedAmount = expenses
            .filter(e => e.status === 'APPROVED')
            .reduce((sum, e) => sum + e.amount, 0);
        const paidAmount = expenses
            .filter(e => e.status === 'PAID')
            .reduce((sum, e) => sum + e.amount, 0);
        const rejectedAmount = expenses
            .filter(e => e.status === 'REJECTED')
            .reduce((sum, e) => sum + e.amount, 0);

        // Category statistics
        const categoryStats: { [key: string]: { count: number; amount: number } } = {};
        expenses.forEach(e => {
            if (!categoryStats[e.category]) {
                categoryStats[e.category] = { count: 0, amount: 0 };
            }
            categoryStats[e.category].count++;
            categoryStats[e.category].amount += e.amount;
        });

        // Daily trend statistics
        const dailyStats: { [key: string]: { count: number; amount: number } } = {};
        expenses.forEach(e => {
            const dateKey = e.date.toISOString().split('T')[0];
            if (!dailyStats[dateKey]) {
                dailyStats[dateKey] = { count: 0, amount: 0 };
            }
            dailyStats[dateKey].count++;
            dailyStats[dateKey].amount += e.amount;
        });

        // Department statistics
        const departmentStats: { [key: string]: { count: number; amount: number } } = {};
        expenses.forEach(e => {
            const dept = e.user?.department || 'Unassigned';
            if (!departmentStats[dept]) {
                departmentStats[dept] = { count: 0, amount: 0 };
            }
            departmentStats[dept].count++;
            departmentStats[dept].amount += e.amount;
        });

        // Status statistics
        const statusStats = {
            PENDING: expenses.filter(e => e.status === 'PENDING').length,
            APPROVED: expenses.filter(e => e.status === 'APPROVED').length,
            PAID: expenses.filter(e => e.status === 'PAID').length,
            REJECTED: expenses.filter(e => e.status === 'REJECTED').length
        };

        res.json({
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
            })),
            statusBreakdown: statusStats
        });
    } catch (error: any) {
        console.error('Get expense KPI error:', error);
        res.status(500).json({
            message: 'Error fetching expense KPI',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get Employee KPI
export const getEmployeeKPI = async (req: AuthRequest, res: Response) => {
    try {
        const { departmentId } = req.query;

        const whereClause: any = {};
        if (departmentId) {
            whereClause.departmentId = parseInt(departmentId as string);
        }

        // Get all employees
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

        // Department statistics
        const departmentStats: { [key: string]: number } = {};
        employees.forEach(e => {
            const dept = e.departmentRef?.name || e.department || 'Unassigned';
            departmentStats[dept] = (departmentStats[dept] || 0) + 1;
        });

        // Position statistics
        const positionStats: { [key: string]: number } = {};
        employees.forEach(e => {
            const pos = e.position || 'Unassigned';
            positionStats[pos] = (positionStats[pos] || 0) + 1;
        });

        // Role statistics
        const roleStats: { [key: string]: number } = {};
        employees.forEach(e => {
            roleStats[e.role] = (roleStats[e.role] || 0) + 1;
        });

        // Probation statistics
        const probations = await prisma.probation.findMany({
            where: {
                userId: whereClause.departmentId ? { in: employees.map(e => e.id) } : undefined
            },
            include: {
                user: {
                    select: {
                        department: true
                    }
                }
            }
        });

        const probationStats = {
            inProgress: probations.filter(p => p.status === 'In Progress').length,
            passed: probations.filter(p => p.status === 'Passed').length,
            failed: probations.filter(p => p.status === 'Failed').length,
            extended: probations.filter(p => p.status === 'Extended').length
        };

        const probationPassRate = probations.length > 0
            ? parseFloat(((probationStats.passed / probations.length) * 100).toFixed(2))
            : 0;

        // Resignation statistics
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

        // Calculate turnover rate (last 3 months)
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        const recentResignations = resignations.filter(r => 
            new Date(r.submitDate) >= threeMonthsAgo
        ).length;
        const turnoverRate = totalEmployees > 0
            ? parseFloat(((recentResignations / totalEmployees) * 100).toFixed(2))
            : 0;

        // Hiring trend (last 12 months)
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

        res.json({
            summary: {
                totalEmployees,
                probationPassRate,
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
        });
    } catch (error: any) {
        console.error('Get employee KPI error:', error);
        res.status(500).json({
            message: 'Error fetching employee KPI',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get Payroll KPI
export const getPayrollKPI = async (req: AuthRequest, res: Response) => {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            calculatedAt: {
                gte: start,
                lte: end
            }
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

        // Only get confirmed/paid payroll records (exclude Draft status)
        whereClause.status = { not: 'Draft' };
        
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
            },
            orderBy: {
                calculatedAt: 'desc'
            }
        });

        // Filter out records with invalid or zero salaries (likely test data)
        const validPayrollRecords = payrollRecords.filter(p => 
            p.netSalary > 0 && 
            p.baseSalary >= 0 && 
            p.status !== 'Draft'
        );

        // Summary statistics - only from valid records
        const totalRecords = validPayrollRecords.length;
        const totalBaseSalary = validPayrollRecords.reduce((sum, p) => sum + p.baseSalary, 0);
        const totalAllowances = validPayrollRecords.reduce((sum, p) => sum + p.allowances, 0);
        const totalDeductions = validPayrollRecords.reduce((sum, p) => sum + p.deductions, 0);
        const totalOvertime = validPayrollRecords.reduce((sum, p) => sum + p.overtime, 0);
        const totalBonus = validPayrollRecords.reduce((sum, p) => sum + p.bonus, 0);
        const totalNetSalary = validPayrollRecords.reduce((sum, p) => sum + p.netSalary, 0);

        // Department statistics - only from valid records
        const departmentStats: { [key: string]: { count: number; totalSalary: number; avgSalary: number } } = {};
        validPayrollRecords.forEach(p => {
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

        // Monthly trend statistics (parse from period field) - only from valid records
        const monthlyStats: { [key: string]: { count: number; totalSalary: number } } = {};
        validPayrollRecords.forEach(p => {
            // period format is usually "YYYY-MM" or similar
            let monthKey = p.period;
            if (!monthKey) {
                // If no period, extract from calculatedAt
                const date = new Date(p.calculatedAt);
                monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            }
            if (!monthlyStats[monthKey]) {
                monthlyStats[monthKey] = { count: 0, totalSalary: 0 };
            }
            monthlyStats[monthKey].count++;
            monthlyStats[monthKey].totalSalary += p.netSalary;
        });

        // Salary distribution (by range)
        const salaryRanges = {
            '0-20000': 0,
            '20001-40000': 0,
            '40001-60000': 0,
            '60001-80000': 0,
            '80001-100000': 0,
            '100000+': 0
        };

        validPayrollRecords.forEach(p => {
            const salary = p.netSalary;
            if (salary <= 20000) salaryRanges['0-20000']++;
            else if (salary <= 40000) salaryRanges['20001-40000']++;
            else if (salary <= 60000) salaryRanges['40001-60000']++;
            else if (salary <= 80000) salaryRanges['60001-80000']++;
            else if (salary <= 100000) salaryRanges['80001-100000']++;
            else salaryRanges['100000+']++;
        });

        res.json({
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
        });
    } catch (error: any) {
        console.error('Get payroll KPI error:', error);
        res.status(500).json({
            message: 'Error fetching payroll KPI',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get Leave KPI
export const getLeaveKPI = async (req: AuthRequest, res: Response) => {
    try {
        const { startDate, endDate, departmentId } = req.query;
        const userId = req.user?.id;
        const role = req.user?.role;

        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        const whereClause: any = {
            createdAt: {
                gte: start,
                lte: end
            }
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

        // Summary statistics
        const totalRequests = leaveRequests.length;
        const totalDays = leaveRequests.reduce((sum, l) => sum + l.days, 0);
        const pendingCount = leaveRequests.filter(l => l.status === 'PENDING').length;
        const approvedCount = leaveRequests.filter(l => l.status === 'APPROVED').length;
        const rejectedCount = leaveRequests.filter(l => l.status === 'REJECTED').length;

        // Type statistics
        const typeStats: { [key: string]: { count: number; days: number } } = {};
        leaveRequests.forEach(l => {
            if (!typeStats[l.type]) {
                typeStats[l.type] = { count: 0, days: 0 };
            }
            typeStats[l.type].count++;
            typeStats[l.type].days += l.days;
        });

        // Department statistics
        const departmentStats: { [key: string]: { count: number; days: number } } = {};
        leaveRequests.forEach(l => {
            const dept = l.user?.department || 'Unassigned';
            if (!departmentStats[dept]) {
                departmentStats[dept] = { count: 0, days: 0 };
            }
            departmentStats[dept].count++;
            departmentStats[dept].days += l.days;
        });

        // Daily trend statistics
        const dailyStats: { [key: string]: { count: number; days: number } } = {};
        leaveRequests.forEach(l => {
            const dateKey = l.createdAt.toISOString().split('T')[0];
            if (!dailyStats[dateKey]) {
                dailyStats[dateKey] = { count: 0, days: 0 };
            }
            dailyStats[dateKey].count++;
            dailyStats[dateKey].days += l.days;
        });

        // Approval rate
        const approvalRate = totalRequests > 0
            ? parseFloat(((approvedCount / totalRequests) * 100).toFixed(2))
            : 0;

        res.json({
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
        });
    } catch (error: any) {
        console.error('Get leave KPI error:', error);
        res.status(500).json({
            message: 'Error fetching leave KPI',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get Dashboard KPI
export const getDashboardKPI = async (req: AuthRequest, res: Response) => {
    try {
        const { startDate, endDate } = req.query;
        const now = new Date();
        const start = startDate ? new Date(startDate as string) : new Date(now.getFullYear(), now.getMonth(), 1);
        const end = endDate ? new Date(endDate as string) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        // Get data directly from database
        const attendanceData = await prisma.attendance.findMany({
            where: {
                date: { gte: start, lte: end }
            }
        });

        const expenseData = await prisma.expense.findMany({
            where: {
                createdAt: { gte: start, lte: end }
            }
        });

        const employeeData = await prisma.user.findMany({});
        const payrollData = await prisma.payrollRecord.findMany({
            where: {
                calculatedAt: { gte: start, lte: end }
            }
        });
        const leaveData = await prisma.leaveRequest.findMany({
            where: {
                createdAt: { gte: start, lte: end }
            }
        });

        // Calculate quick statistics
        const attendanceSummary = {
            totalRecords: attendanceData.length,
            presentCount: attendanceData.filter(a => a.status === 'PRESENT').length,
            lateCount: attendanceData.filter(a => a.status === 'LATE').length,
            absentCount: attendanceData.filter(a => a.status === 'ABSENT').length
        };

        const expenseSummary = {
            totalAmount: expenseData.reduce((sum, e) => sum + e.amount, 0),
            pendingAmount: expenseData.filter(e => e.status === 'PENDING').reduce((sum, e) => sum + e.amount, 0),
            paidAmount: expenseData.filter(e => e.status === 'PAID').reduce((sum, e) => sum + e.amount, 0)
        };

        const employeeSummary = {
            totalEmployees: employeeData.length,
            activeEmployees: employeeData.length
        };

        const payrollSummary = {
            totalNetSalary: payrollData.reduce((sum, p) => sum + p.netSalary, 0),
            totalRecords: payrollData.length
        };

        const leaveSummary = {
            totalRequests: leaveData.length,
            totalDays: leaveData.reduce((sum, l) => sum + l.days, 0),
            pendingCount: leaveData.filter(l => l.status === 'PENDING').length
        };

        res.json({
            period: {
                start: start.toISOString(),
                end: end.toISOString()
            },
            attendance: attendanceSummary,
            expense: expenseSummary,
            employee: employeeSummary,
            payroll: payrollSummary,
            leave: leaveSummary
        });
    } catch (error: any) {
        console.error('Get dashboard KPI error:', error);
        res.status(500).json({
            message: 'Error fetching dashboard KPI',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

