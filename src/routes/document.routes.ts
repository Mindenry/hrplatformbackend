import { Router } from 'express';
import { createDocumentRequest, getMyRequests, getAllRequests } from '../controllers/document.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// Employee routes
router.post('/', createDocumentRequest);
router.get('/my-requests', getMyRequests);

// HR routes
router.get('/', authorize('HR_ADMIN', 'CEO'), getAllRequests);

export default router;
