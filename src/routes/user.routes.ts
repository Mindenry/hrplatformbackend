import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticate, authorize('HR_ADMIN', 'CEO', 'MANAGER'), userController.getUsers);
router.post('/', authenticate, authorize('HR_ADMIN', 'CEO'), userController.createUser);
router.get('/:id', authenticate, userController.getUserById);
router.put('/:id', authenticate, userController.updateUser);
router.delete('/:id', authenticate, authorize('HR_ADMIN', 'CEO'), userController.deleteUser);

export default router;
