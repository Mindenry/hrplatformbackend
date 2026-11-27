import { Router } from 'express';
import * as attendanceController from '../controllers/attendance.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.post('/clock-in', authenticate, attendanceController.clockIn);
router.post('/clock-out', authenticate, attendanceController.clockOut);
router.get('/history', authenticate, attendanceController.getHistory);
router.get('/today', authenticate, attendanceController.getTodayStatus);
router.get('/', authenticate, authorize('HR_ADMIN', 'CEO', 'MANAGER'), attendanceController.getAllAttendance);
router.get('/export', authenticate, authorize('HR_ADMIN', 'CEO', 'MANAGER'), attendanceController.exportMonthlyCsv);

export default router;
