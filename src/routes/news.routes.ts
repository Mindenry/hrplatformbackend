import { Router } from 'express';
import { getNews, createNews, updateNews, deleteNews } from '../controllers/news.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticate, getNews);
router.post('/', authenticate, authorize('HR_ADMIN', 'CEO'), createNews);
router.put('/:id', authenticate, authorize('HR_ADMIN', 'CEO'), updateNews);
router.delete('/:id', authenticate, authorize('HR_ADMIN', 'CEO'), deleteNews);

export default router;
