import { Router } from 'express';
import * as otController from '../controllers/ot.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.post('/', authenticate, otController.submitOT);
router.get('/my', authenticate, otController.getMyOTs);

// HR
router.get('/', authenticate, authorize('HR_ADMIN', 'MANAGER'), otController.getAllOTs);
router.put('/:id/status', authenticate, authorize('HR_ADMIN', 'MANAGER'), otController.updateStatus);

export default router;
