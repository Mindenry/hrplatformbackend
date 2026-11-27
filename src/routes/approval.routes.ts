import { Router } from 'express';
import * as approvalController from '../controllers/approval.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// กล่องอนุมัติรวม (กรองตามขั้นปัจจุบัน + การมอบอำนาจ)
router.get('/', authorize('HR_ADMIN', 'MANAGER', 'CEO'), approvalController.getApprovals);
router.put('/:id/approve', authorize('HR_ADMIN', 'MANAGER', 'CEO'), approvalController.approve);
router.put('/:id/reject', authorize('HR_ADMIN', 'MANAGER', 'CEO'), approvalController.reject);

// การมอบอำนาจ
router.get('/delegations', approvalController.listDelegations);
router.post('/delegations', approvalController.createDelegation);
router.delete('/delegations/:id', approvalController.deleteDelegation);
router.get('/delegated-to-me', approvalController.delegatedToMe);

// ตั้งค่า chain (หลายขั้น)
router.get('/chains', authorize('HR_ADMIN', 'CEO'), approvalController.listChains);
router.post('/chains', authorize('HR_ADMIN', 'CEO'), approvalController.createChain);
router.put('/chains/:id', authorize('HR_ADMIN', 'CEO'), approvalController.updateChain);
router.delete('/chains/:id', authorize('HR_ADMIN', 'CEO'), approvalController.deleteChain);

export default router;
