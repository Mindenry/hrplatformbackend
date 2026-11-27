import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import attendanceRoutes from './attendance.routes';
import leaveRoutes from './leave.routes';
import otRoutes from './ot.routes';
// Payroll routes removed - Payroll system completely removed
import notificationRoutes from './notification.routes';
import masterRoutes from './master.routes';
import newsRoutes from './news.routes';
import approvalRoutes from './approval.routes';
import payrollRoutes from './payroll.routes';
import setupRoutes from './setup.routes';
import holidayRoutes from './holiday.routes';
// import appointmentRoutes from './appointment.routes';
// Organization routes removed - Organization chart system completely removed
import companyRoutes from './company.routes';
import uploadRoutes from './upload.routes';

// New Enhanced HR Feature Routes
import contractRoutes from './contract.routes';
import shiftRoutes from './shift.routes';
import assetRoutes from './asset.routes';
import expenseRoutes from './expense.routes';
import documentRoutes from './document.routes';
import importRoutes from './import.routes';
import kpiRoutes from './kpi.routes';
import aiAnalysisRoutes from './aiAnalysis.routes';
import ocrRoutes from './ocr.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/leaves', leaveRoutes);
router.use('/ot', otRoutes);
// Payroll routes removed - Payroll system completely removed
router.use('/notifications', notificationRoutes);
router.use('/news', newsRoutes);
router.use('/approvals', approvalRoutes);
router.use('/payroll', payrollRoutes);
router.use('/setup', setupRoutes);
router.use('/holidays', holidayRoutes);
// router.use('/appointments', appointmentRoutes);
// Organization routes removed - Organization chart system completely removed
router.use('/company', companyRoutes);
router.use('/upload', uploadRoutes);

// New Enhanced HR Feature Routes
router.use('/ocr', ocrRoutes);
router.use('/contracts', contractRoutes);
router.use('/shifts', shiftRoutes);
router.use('/assets', assetRoutes);
// router.use('/expenses', expenseRoutes); // Already added
router.use('/expenses', expenseRoutes);
router.use('/documents', documentRoutes);
// router.use('/tickets', ticketRoutes);
// router.use('/quests', questRoutes);
router.use('/import', importRoutes);
router.use('/kpi', kpiRoutes);
router.use('/ai', aiAnalysisRoutes);

router.use('/', masterRoutes);

export default router;
