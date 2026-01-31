import { Router } from 'express';
import * as payrollController from '../controllers/payroll.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.get('/my', authenticate, payrollController.getMyPayroll);
router.post('/upload', authenticate, authorize('HR_ADMIN'), upload.single('document'), payrollController.uploadPayroll);
router.get('/', authenticate, authorize('HR_ADMIN'), payrollController.getAllPayrolls);

export default router;
