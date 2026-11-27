import { Router } from 'express';
import * as holidayController from '../controllers/holiday.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', holidayController.listHolidays);
router.post('/', authorize('HR_ADMIN', 'CEO'), holidayController.createHoliday);
router.put('/:id', authorize('HR_ADMIN', 'CEO'), holidayController.updateHoliday);
router.delete('/:id', authorize('HR_ADMIN', 'CEO'), holidayController.deleteHoliday);

export default router;
