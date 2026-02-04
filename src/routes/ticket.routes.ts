import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import * as ticketController from '../controllers/ticket.controller';

const router = Router();

// Ticket Routes
router.get('/', authenticate, ticketController.getTickets);
router.get('/my', authenticate, ticketController.getMyTickets);
router.get('/stats', authenticate, ticketController.getTicketStats);
router.get('/:id', authenticate, ticketController.getTicket);
router.post('/', authenticate, ticketController.createTicket);
router.put('/:id/status', authenticate, ticketController.updateTicketStatus);
router.post('/:id/comments', authenticate, ticketController.addComment);
router.delete('/:id', authenticate, ticketController.deleteTicket);

export default router;
