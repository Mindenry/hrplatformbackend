import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.get('/', authenticate, authorize('HR_ADMIN', 'CEO', 'MANAGER'), userController.getUsers);
router.get('/org-chart', authenticate, userController.getOrgChart);
router.post('/', authenticate, authorize('HR_ADMIN', 'CEO'), userController.createUser);
router.post(
    '/import',
    authenticate,
    authorize('HR_ADMIN', 'CEO'),
    upload.single('file'),
    userController.importUsersFromCsv
);
router.get('/:id', authenticate, userController.getUserById);
router.put('/:id', authenticate, userController.updateUser);
router.delete('/:id', authenticate, authorize('HR_ADMIN', 'CEO'), userController.deleteUser);

export default router;
