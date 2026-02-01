import { Router } from 'express';
import { upload } from '../middlewares/upload.middleware';
import { uploadFile } from '../controllers/upload.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { uploadLimiter } from '../middlewares/rateLimiter.middleware';

const router = Router();

// Allow 'file', 'image', 'document', 'attendance', 'profileImage' as field names
// Apply upload rate limiting to all upload routes
router.post('/', authenticate, uploadLimiter, upload.single('file'), uploadFile);
router.post('/image', authenticate, uploadLimiter, upload.single('image'), uploadFile); // For news etc
router.post('/attendance', authenticate, uploadLimiter, upload.single('attendance'), uploadFile); // For attendance photos
router.post('/profile', authenticate, uploadLimiter, upload.single('profileImage'), uploadFile); // For profile images

export default router;
