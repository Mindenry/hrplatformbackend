import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { scanReceiptImage } from '../controllers/ocr.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// Configure storage for receipt images
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'receipt-scan-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('กรุณาอัปโหลดไฟล์รูปภาพเท่านั้น (jpg, png, gif, webp)'));
        }
    }
});

router.use(authenticate);

// สแกนใบเสร็จ
router.post('/scan-receipt', upload.single('image'), scanReceiptImage);

export default router;

