import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import * as shiftController from '../controllers/shift.controller';

const router = Router();

// Shift Assignment Routes
router.get('/assignments', authenticate, shiftController.getShiftAssignments);
router.post('/assignments', authenticate, shiftController.createAssignment);
router.post('/auto-schedule', authenticate, shiftController.autoSchedule);
router.get('/my-schedule', authenticate, shiftController.getMySchedule);

// Shift Swap Routes
router.post('/swap-request', authenticate, shiftController.requestSwap);
router.put('/swap/:id/respond', authenticate, shiftController.respondToSwap);
router.put('/swap/:id/approve', authenticate, shiftController.approveSwap);
router.get('/swap/pending', authenticate, shiftController.getPendingSwaps);

export default router;
