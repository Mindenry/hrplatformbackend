import { Router } from 'express';
import { getAIInsights } from '../controllers/aiAnalysis.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// AI insights route - requires HR_ADMIN, CEO, or MANAGER permissions
router.get('/insights', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getAIInsights);

export default router;

