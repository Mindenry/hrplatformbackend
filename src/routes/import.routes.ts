import { Router } from 'express';
import multer from 'multer';
import { importEmployees } from '../controllers/import.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Authenticated and Authorized (Admin/HR only)
// POST /api/import/users
router.post('/users', 
  authenticate,
  authorize('HR_ADMIN', 'CEO'), 
  upload.single('file'), 
  importEmployees
);

export default router;
