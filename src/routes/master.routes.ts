import { Router } from 'express';
import * as masterController from '../controllers/master.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';


const router = Router();


// Departments
router.get('/departments', authenticate, masterController.getDepartments);
router.post('/departments', authenticate, authorize('HR_ADMIN'), masterController.createDepartment);
router.put('/departments/:id', authenticate, authorize('HR_ADMIN'), masterController.updateDepartment);
router.delete('/departments/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteDepartment);

// Positions
router.get('/positions', authenticate, masterController.getPositions);
router.post('/positions', authenticate, authorize('HR_ADMIN'), masterController.createPosition);
router.put('/positions/:id', authenticate, authorize('HR_ADMIN'), masterController.updatePosition);
router.delete('/positions/:id', authenticate, authorize('HR_ADMIN'), masterController.deletePosition);

// News
router.get('/news', authenticate, masterController.getNews);
router.put('/news/:id', authenticate, authorize('HR_ADMIN'), masterController.updateNews);
router.delete('/news/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteNews);

// Leave Types
router.get('/leave-types', authenticate, masterController.getLeaveTypes);
router.post('/leave-types', authenticate, authorize('HR_ADMIN'), masterController.createLeaveType);
router.put('/leave-types/:id', authenticate, authorize('HR_ADMIN'), masterController.updateLeaveType);
router.delete('/leave-types/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteLeaveType);

// Payroll Records
router.get('/payroll-records', authenticate, masterController.getPayrollRecords);
router.post('/payroll-records', authenticate, authorize('HR_ADMIN'), masterController.createPayrollRecord);
router.put('/payroll-records/:id', authenticate, authorize('HR_ADMIN'), masterController.updatePayrollRecord);

// Probations
router.get('/probations', authenticate, masterController.getProbations);
router.post('/probations', authenticate, authorize('HR_ADMIN'), masterController.createProbation);
router.put('/probations/:id', authenticate, authorize('HR_ADMIN'), masterController.updateProbation);
router.delete('/probations/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteProbation);

// Resignations
router.get('/resignations', authenticate, masterController.getResignations);
router.post('/resignations', authenticate, authorize('HR_ADMIN'), masterController.createResignation);
router.put('/resignations/:id', authenticate, authorize('HR_ADMIN'), masterController.updateResignation);
router.delete('/resignations/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteResignation);

// Shifts
router.get('/shifts', authenticate, masterController.getShifts);
router.post('/shifts', authenticate, authorize('HR_ADMIN'), masterController.createShift);
router.put('/shifts/:id', authenticate, authorize('HR_ADMIN'), masterController.updateShift);
router.delete('/shifts/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteShift);

// Time Groups
router.get('/time-groups', authenticate, masterController.getTimeGroups);
router.post('/time-groups', authenticate, authorize('HR_ADMIN'), masterController.createTimeGroup);
router.put('/time-groups/:id', authenticate, authorize('HR_ADMIN'), masterController.updateTimeGroup);
router.delete('/time-groups/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteTimeGroup);

// Overtime Rules
router.get('/overtime-rules', authenticate, masterController.getOvertimeRules);
router.post('/overtime-rules', authenticate, authorize('HR_ADMIN'), masterController.createOvertimeRule);
router.put('/overtime-rules/:id', authenticate, authorize('HR_ADMIN'), masterController.updateOvertimeRule);
router.delete('/overtime-rules/:id', authenticate, authorize('HR_ADMIN'), masterController.deleteOvertimeRule);

// Retroactive Policy
router.get('/retroactive-policy', authenticate, masterController.getRetroactivePolicy);
router.put('/retroactive-policy/:id', authenticate, authorize('HR_ADMIN'), masterController.updateRetroactivePolicy);

// Leave Quotas
router.get('/leave-quotas', authenticate, masterController.getLeaveQuotas);
router.put('/leave-quotas', authenticate, authorize('HR_ADMIN'), masterController.updateLeaveQuota);

export default router;
