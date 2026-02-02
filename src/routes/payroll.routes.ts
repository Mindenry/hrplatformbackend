import { Router } from 'express';
import * as payrollController from '../controllers/payroll.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.get('/my', authenticate, payrollController.getMyPayroll);
router.post('/upload', authenticate, authorize('HR_ADMIN'), upload.single('document'), payrollController.uploadPayroll);
router.get('/', authenticate, authorize('HR_ADMIN'), payrollController.getAllPayrolls);
router.post('/generate', authenticate, payrollController.generatePayslip);
router.post('/generate/bulk', authenticate, authorize('HR_ADMIN'), payrollController.generateBulkPayslips);
router.post('/send/bulk', authenticate, authorize('HR_ADMIN'), payrollController.sendBulkPayslips);
router.post('/:id/send', authenticate, authorize('HR_ADMIN'), payrollController.sendPayslip);
router.get('/:id/download', authenticate, payrollController.downloadPayroll);
router.delete('/:id', authenticate, authorize('HR_ADMIN'), payrollController.deletePayroll);

export default router;
