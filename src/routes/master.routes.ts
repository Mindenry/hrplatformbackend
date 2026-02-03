import { Router } from 'express';
import * as masterController from '../controllers/master.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';


const router = Router();


// Departments
router.get('/departments', authenticate, masterController.getDepartments);
router.post('/departments', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createDepartment);
router.put('/departments/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateDepartment);
router.delete('/departments/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteDepartment);

// Positions
router.get('/positions', authenticate, masterController.getPositions);
router.post('/positions', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createPosition);
router.put('/positions/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updatePosition);
router.delete('/positions/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deletePosition);

// News
router.get('/news', authenticate, masterController.getNews);
router.put('/news/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateNews);
router.delete('/news/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteNews);

// Leave Types
router.get('/leave-types', authenticate, masterController.getLeaveTypes);
router.post('/leave-types', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createLeaveType);
router.put('/leave-types/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateLeaveType);
router.delete('/leave-types/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteLeaveType);

// Payroll Records
router.get('/payroll-records', authenticate, masterController.getPayrollRecords);
router.post('/payroll-records', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createPayrollRecord);
router.put('/payroll-records/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updatePayrollRecord);

// Probations
router.get('/probations', authenticate, masterController.getProbations);
router.post('/probations', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createProbation);
router.put('/probations/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateProbation);
router.delete('/probations/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteProbation);

// Resignations
router.get('/resignations', authenticate, masterController.getResignations);
router.post('/resignations', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createResignation);
router.put('/resignations/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateResignation);
router.delete('/resignations/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteResignation);

// Shifts
router.get('/shifts', authenticate, masterController.getShifts);
router.post('/shifts', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createShift);
router.put('/shifts/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateShift);
router.delete('/shifts/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteShift);

// Time Groups
router.get('/time-groups', authenticate, masterController.getTimeGroups);
router.post('/time-groups', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createTimeGroup);
router.put('/time-groups/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateTimeGroup);
router.delete('/time-groups/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteTimeGroup);

// Overtime Rules
router.get('/overtime-rules', authenticate, masterController.getOvertimeRules);
router.post('/overtime-rules', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.createOvertimeRule);
router.put('/overtime-rules/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateOvertimeRule);
router.delete('/overtime-rules/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.deleteOvertimeRule);

// Retroactive Policy
router.get('/retroactive-policy', authenticate, masterController.getRetroactivePolicy);
router.put('/retroactive-policy/:id', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateRetroactivePolicy);

// Leave Quotas
router.get('/leave-quotas', authenticate, masterController.getLeaveQuotas);
router.put('/leave-quotas', authenticate, authorize('HR_ADMIN', 'CEO'), masterController.updateLeaveQuota);

export default router;
