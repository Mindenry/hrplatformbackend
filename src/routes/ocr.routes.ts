import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { authenticate } from '../middlewares/auth.middleware';
import * as ocrController from '../controllers/ocr.controller';

const router = Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'doc-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|bmp|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// OCR Routes
router.post('/scan-id', authenticate, upload.single('image'), ocrController.scanIdCard);
router.post('/scan-passport', authenticate, upload.single('image'), ocrController.scanPassport);
router.post('/scan-receipt', authenticate, upload.single('image'), ocrController.scanReceipt);
router.get('/documents/:id', authenticate, ocrController.getDocument);
router.post('/documents/link', authenticate, ocrController.linkDocumentToUser);

export default router;
