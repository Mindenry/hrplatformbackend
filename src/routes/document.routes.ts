import { Router } from 'express';
import { 
    createDocumentRequest, 
    getMyRequests, 
    getAllRequests,
    getRequestById,
    downloadDocument,
    updateRequestStatus
} from '../controllers/document.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// Employee routes
router.post('/', createDocumentRequest);
router.get('/my-requests', getMyRequests);

// HR routes - must be before /:id routes
router.get('/', authorize('HR_ADMIN', 'CEO'), getAllRequests);

// Common routes (must be after specific routes)
router.get('/:id', getRequestById);
router.get('/:id/download', downloadDocument);
router.patch('/:id/status', authorize('HR_ADMIN', 'CEO'), updateRequestStatus);

export default router;
