import { Router } from 'express';
import { getOrganization, updateOrganization } from '../controllers/organization.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// Get organization settings (public, but typically should be authenticated)
router.get('/', getOrganization);

// Update organization settings (requires authentication and admin role)
router.put('/', authenticate, updateOrganization);

export default router;

