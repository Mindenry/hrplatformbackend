import { Router } from 'express';
import * as appointmentController from '../controllers/appointment.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// HR/Manager routes - MUST come before /:id to avoid route conflict
router.get('/all', authenticate, authorize('HR_ADMIN', 'MANAGER'), appointmentController.getAllAppointments);

// Employee routes
router.get('/my', authenticate, appointmentController.getMyAppointments);
router.get('/:id', authenticate, appointmentController.getAppointmentById);
router.post('/', authenticate, appointmentController.createAppointment);
router.put('/:id', authenticate, appointmentController.updateAppointment);
router.delete('/:id', authenticate, appointmentController.deleteAppointment);
router.put('/:id/status', authenticate, appointmentController.updateParticipantStatus);

export default router;

