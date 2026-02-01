import { Router } from 'express';
import * as controller from '../controllers/payrollRecord.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticate, controller.getAllPayrollRecords);
router.post('/', authenticate, controller.createPayrollRecord);
router.put('/:id', authenticate, controller.updatePayrollRecord);
router.delete('/:id', authenticate, controller.deletePayrollRecord);

export default router;
