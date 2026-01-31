import { Router } from 'express';
import { getNews, createNews, updateNews, deleteNews } from '../controllers/news.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticate, getNews);
router.post('/', authenticate, authorize('HR_ADMIN'), createNews);
router.put('/:id', authenticate, authorize('HR_ADMIN'), updateNews);
router.delete('/:id', authenticate, authorize('HR_ADMIN'), deleteNews);

export default router;
