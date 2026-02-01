import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import attendanceRoutes from './attendance.routes';
import leaveRoutes from './leave.routes';
import otRoutes from './ot.routes';
import payrollRoutes from './payroll.routes';
import payrollRecordRoutes from './payrollRecord.routes';
import notificationRoutes from './notification.routes';
import masterRoutes from './master.routes';
import newsRoutes from './news.routes';
import positionLevelRoutes from './position-level.routes';
import appointmentRoutes from './appointment.routes';
import organizationRoutes from './organization.routes';
import companyRoutes from './company.routes';

import uploadRoutes from './upload.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/leaves', leaveRoutes);
router.use('/ot', otRoutes);
router.use('/payroll', payrollRoutes);
router.use('/payroll-records', payrollRecordRoutes);
router.use('/notifications', notificationRoutes);
router.use('/news', newsRoutes);
router.use('/position-levels', positionLevelRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/organization', organizationRoutes);
router.use('/company', companyRoutes);
router.use('/upload', uploadRoutes); // Register upload route
router.use('/', masterRoutes);

export default router;
