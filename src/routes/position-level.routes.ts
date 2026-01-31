import { Router } from 'express';
import { getPositionLevels, createPositionLevel, updatePositionLevel, deletePositionLevel } from '../controllers/position-level.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticate, getPositionLevels);
router.post('/', authenticate, authorize('HR_ADMIN', 'MANAGER'), createPositionLevel);
router.put('/:id', authenticate, authorize('HR_ADMIN', 'MANAGER'), updatePositionLevel);
router.delete('/:id', authenticate, authorize('HR_ADMIN', 'MANAGER'), deletePositionLevel);

export default router;
