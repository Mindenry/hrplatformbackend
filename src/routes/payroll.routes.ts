import { Router } from 'express';
import * as payrollController from '../controllers/payroll.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// ลิงก์ดาวน์โหลดสลิปอายุสั้น (ไม่ต้องใช้ header) — ใช้จากมือถือ/แชร์ให้พนักงาน
router.get('/payslip/:id', payrollController.downloadPayslipByToken);

router.use(authenticate);

// Employee: ดูสลิปของตัวเอง + ดาวน์โหลด PDF
router.get('/my', payrollController.getMyPayroll);
router.get('/:id/payslip.pdf', payrollController.downloadPayslip);
router.post('/:id/share-link', payrollController.createPayslipLink);

// HR: ตั้งค่า, คำนวณ, อนุมัติ, จ่าย, export
router.get('/settings', authorize('HR_ADMIN', 'CEO'), payrollController.getSettings);
router.put('/settings', authorize('HR_ADMIN', 'CEO'), payrollController.updateSettings);

router.post('/generate', authorize('HR_ADMIN', 'CEO'), payrollController.generatePayroll);
router.get('/summary', authorize('HR_ADMIN', 'CEO'), payrollController.getYearlySummary);
router.get('/export/bank', authorize('HR_ADMIN', 'CEO'), payrollController.exportBankFile);
router.get('/export/pnd1', authorize('HR_ADMIN', 'CEO'), payrollController.exportPnd1);
router.get('/export/sso', authorize('HR_ADMIN', 'CEO'), payrollController.exportSso);
router.get('/export/50tawi', authorize('HR_ADMIN', 'CEO'), payrollController.export50Tawi);
router.get('/severance/:userId', authorize('HR_ADMIN', 'CEO'), payrollController.getSeverance);
router.get('/', authorize('HR_ADMIN', 'CEO'), payrollController.listPayroll);

router.patch('/:id/approve', authorize('HR_ADMIN', 'CEO'), payrollController.approvePayroll);
router.patch('/:id/pay', authorize('HR_ADMIN', 'CEO'), payrollController.payPayroll);

export default router;
