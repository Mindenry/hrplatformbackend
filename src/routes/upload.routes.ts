import { Router } from 'express';
import { upload } from '../middlewares/upload.middleware';
import { uploadFile } from '../controllers/upload.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// Allow 'file', 'image', 'document' as field names. Middleware defaults to 'others' if not profileImage/document
// But we should use 'file' as generic or specific ones. 
// Let's allow a generic upload route.
router.post('/', authenticate, upload.single('file'), uploadFile);
router.post('/image', authenticate, upload.single('image'), uploadFile); // For news etc using 'image' key if needed, but 'file' is safer generic

export default router;
