import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import * as questController from '../controllers/quest.controller';

const router = Router();

// Quest Management (Admin)
router.get('/', authenticate, questController.getQuests);
router.get('/:id', authenticate, questController.getQuest);
router.post('/', authenticate, questController.createQuest);
router.put('/:id', authenticate, questController.updateQuest);
router.post('/:id/steps', authenticate, questController.addQuestStep);
router.delete('/:id', authenticate, questController.deleteQuest);

// User Progress
router.get('/user/my-quests', authenticate, questController.getMyQuests);
router.post('/user/complete-step', authenticate, questController.completeStep);

// Badges
router.get('/badges/all', authenticate, questController.getBadges);
router.get('/badges/my', authenticate, questController.getMyBadges);
router.post('/badges', authenticate, questController.createBadge);
router.post('/badges/award', authenticate, questController.awardBadge);

export default router;
