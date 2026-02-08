import { Router } from 'express';
import { 
    getAttendanceKPI, 
    getExpenseKPI, 
    getEmployeeKPI, 
    getPayrollKPI, 
    getLeaveKPI,
    getDashboardKPI 
} from '../controllers/kpi.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// All KPI routes require HR_ADMIN, CEO, or MANAGER permissions
router.get('/attendance', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getAttendanceKPI);
router.get('/expense', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getExpenseKPI);
router.get('/employee', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getEmployeeKPI);
router.get('/payroll', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getPayrollKPI);
router.get('/leave', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getLeaveKPI);
router.get('/dashboard', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getDashboardKPI);

export default router;

