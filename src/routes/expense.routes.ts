import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { createExpense, getExpenses, updateExpenseStatus, getExpenseStats } from '../controllers/expense.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// Configure storage for receipts
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/'); // Ensure this directory exists
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'receipt-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

router.use(authenticate);

// List/Get
router.get('/', getExpenses);
router.get('/stats', authorize('HR_ADMIN', 'CEO', 'MANAGER'), getExpenseStats);

// Create
router.post('/', upload.single('receipt'), createExpense);

// Approve/Reject
router.patch('/:id/status', authorize('HR_ADMIN', 'CEO', 'MANAGER'), updateExpenseStatus);

export default router;
