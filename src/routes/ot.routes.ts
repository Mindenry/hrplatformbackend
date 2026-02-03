import { Router } from 'express';
import * as otController from '../controllers/ot.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// Employee routes - Must come before /all to avoid route conflict
router.post('/', authenticate, otController.submitOT);
router.get('/my', authenticate, otController.getMyOTs);

// HR/Manager/CEO routes
router.get('/all', authenticate, authorize('HR_ADMIN', 'MANAGER', 'CEO'), otController.getAllOTs);
router.put('/:id/status', authenticate, authorize('HR_ADMIN', 'MANAGER', 'CEO'), otController.updateStatus);

export default router;
