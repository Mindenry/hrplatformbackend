import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import * as contractController from '../controllers/contract.controller';

const router = Router();

// Contract Routes
router.post('/generate/:userId', authenticate, contractController.generateContract);
router.post('/:id/sign', authenticate, contractController.signContract);
router.get('/:id', authenticate, contractController.getContract);
router.get('/user/:userId', authenticate, contractController.getUserContracts);
router.get('/:id/download', authenticate, contractController.downloadContract);

export default router;
