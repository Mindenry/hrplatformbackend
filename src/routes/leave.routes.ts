import { Router } from 'express';
import * as leaveController from '../controllers/leave.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();



// Employee Routes
router.post('/', authenticate, leaveController.submitLeave);
router.get('/balances', authenticate, leaveController.getMyBalances);
router.get('/my', authenticate, leaveController.getMyLeaves);
router.put('/:id/cancel', authenticate, leaveController.cancelLeave);

// HR/Manager/CEO Routes - Must come after /my to avoid route conflict
router.get('/all', authenticate, authorize('HR_ADMIN', 'MANAGER', 'CEO'), leaveController.getAllLeaves);

router.put('/:id/status', authenticate, authorize('HR_ADMIN', 'MANAGER', 'CEO'), leaveController.updateStatus);

export default router;
