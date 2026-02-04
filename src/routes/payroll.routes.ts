import { Router } from 'express';
import * as payrollController from '../controllers/payroll.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.get('/my', authenticate, payrollController.getMyPayroll);
router.post('/upload', authenticate, authorize('HR_ADMIN', 'CEO'), upload.single('document'), payrollController.uploadPayroll);
router.get('/', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.getAllPayrolls);
router.post('/generate', authenticate, payrollController.generatePayslip);
router.post('/generate/bulk', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.generateBulkPayslips);
router.post('/send/bulk', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.sendBulkPayslips);
router.post('/:id/send', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.sendPayslip);
router.get('/:id/download', authenticate, payrollController.downloadPayroll);
router.delete('/:id', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.deletePayroll);

// Bank export routes
router.get('/export/bank', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.exportBankFile);
router.get('/export/pnd', authenticate, authorize('HR_ADMIN', 'CEO'), payrollController.exportPND);

export default router;
