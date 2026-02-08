import { Router } from 'express';
import { 
    getAttendanceKPI, 
    getExpenseKPI, 
    getEmployeeKPI, 
    getLeaveKPI,
    getDashboardKPI 
} from '../controllers/kpi.controller';
import { 
    getEmployeePerformance,
    getEmployeePerformanceDetail
} from '../controllers/employeePerformance.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// All KPI routes require HR_ADMIN, CEO, or MANAGER permissions
router.get('/attendance', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getAttendanceKPI);
router.get('/expense', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getExpenseKPI);
router.get('/employee', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getEmployeeKPI);
router.get('/leave', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getLeaveKPI);
router.get('/dashboard', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getDashboardKPI);

// Employee Performance KPI
router.get('/performance', getEmployeePerformance); // All authenticated users can see
router.get('/performance/:id', getEmployeePerformanceDetail); // All authenticated users can see

export default router;

