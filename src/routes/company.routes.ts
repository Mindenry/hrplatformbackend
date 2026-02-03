import { Router } from 'express';
import * as companyController from '../controllers/company.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// Get company config (public for mobile app)
router.get('/config', companyController.getCompanyConfig);

// Update company config (requires HR_ADMIN)
router.put('/config', authenticate, authorize('HR_ADMIN', 'CEO'), companyController.updateCompanyConfig);

export default router;

