import { Router } from 'express';
import * as setupController from '../controllers/setup.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// เส้นทางสาธารณะสำหรับการติดตั้งครั้งแรก (ยังไม่มีผู้ใช้ในระบบ)
router.get('/public', setupController.getPublicStatus);
router.post('/first-admin', setupController.createFirstAdmin);

router.use(authenticate);

// สถานะการตั้งค่าเริ่มต้น — ทุก role ดูได้ เพื่อให้ frontend ตัดสินใจแสดง wizard
router.get('/status', setupController.getSetupStatus);

// สร้างข้อมูลตั้งต้น (HR เท่านั้น)
router.post('/bootstrap', authorize('HR_ADMIN', 'CEO'), setupController.bootstrap);
router.post('/complete', authorize('HR_ADMIN', 'CEO'), setupController.completeSetup);

export default router;
