import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ========== QUEST MANAGEMENT (Admin) ==========

// Get all quests
export const getQuests = async (req: Request, res: Response) => {
  try {
    const { isActive, type } = req.query;

    const where: any = {};
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (type) where.type = type;

    const quests = await prisma.quest.findMany({
      where,
      include: {
        steps: { orderBy: { orderIndex: 'asc' } },
        _count: { select: { progress: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(quests);
  } catch (error) {
    console.error('Error fetching quests:', error);
    res.status(500).json({ error: 'Failed to fetch quests' });
  }
};

// Get single quest
export const getQuest = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const quest = await prisma.quest.findUnique({
      where: { id: parseInt(id) },
      include: {
        steps: { orderBy: { orderIndex: 'asc' } }
      }
    });

    if (!quest) {
      return res.status(404).json({ error: 'Quest not found' });
    }

    res.json(quest);
  } catch (error) {
    console.error('Error fetching quest:', error);
    res.status(500).json({ error: 'Failed to fetch quest' });
  }
};

// Create quest with steps
export const createQuest = async (req: Request, res: Response) => {
  try {
    const { title, titleTh, description, descriptionTh, type, points, steps } = req.body;

    const quest = await prisma.quest.create({
      data: {
        title,
        titleTh,
        description,
        descriptionTh,
        type: type || 'ONBOARDING',
        points: points || 100,
        steps: {
          create: (steps || []).map((step: any, index: number) => ({
            orderIndex: index + 1,
            title: step.title,
            titleTh: step.titleTh,
            description: step.description,
            action: step.action,
            targetUrl: step.targetUrl,
            points: step.points || 10
          }))
        }
      },
      include: {
        steps: { orderBy: { orderIndex: 'asc' } }
      }
    });

    res.status(201).json(quest);
  } catch (error) {
    console.error('Error creating quest:', error);
    res.status(500).json({ error: 'Failed to create quest' });
  }
};

// Update quest
export const updateQuest = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, titleTh, description, descriptionTh, type, points, isActive } = req.body;

    const quest = await prisma.quest.update({
      where: { id: parseInt(id) },
      data: {
        title,
        titleTh,
        description,
        descriptionTh,
        type,
        points,
        isActive
      }
    });

    res.json(quest);
  } catch (error) {
    console.error('Error updating quest:', error);
    res.status(500).json({ error: 'Failed to update quest' });
  }
};

// Add step to quest
export const addQuestStep = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, titleTh, description, action, targetUrl, points } = req.body;

    // Get current max order
    const maxOrder = await prisma.questStep.aggregate({
      where: { questId: parseInt(id) },
      _max: { orderIndex: true }
    });

    const step = await prisma.questStep.create({
      data: {
        questId: parseInt(id),
        orderIndex: (maxOrder._max.orderIndex || 0) + 1,
        title,
        titleTh,
        description,
        action,
        targetUrl,
        points: points || 10
      }
    });

    res.status(201).json(step);
  } catch (error) {
    console.error('Error adding step:', error);
    res.status(500).json({ error: 'Failed to add step' });
  }
};

// Delete quest
export const deleteQuest = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.quest.delete({
      where: { id: parseInt(id) }
    });

    res.json({ success: true, message: 'Quest deleted' });
  } catch (error) {
    console.error('Error deleting quest:', error);
    res.status(500).json({ error: 'Failed to delete quest' });
  }
};

// ========== USER PROGRESS ==========

// Get my quests with progress
export const getMyQuests = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    const quests = await prisma.quest.findMany({
      where: { isActive: true },
      include: {
        steps: { orderBy: { orderIndex: 'asc' } },
        progress: {
          where: { userId }
        }
      }
    });

    // Calculate progress for each quest
    const result = quests.map(quest => {
      const completedSteps = quest.progress.length;
      const totalSteps = quest.steps.length;
      const progressPercent = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;
      const isComplete = completedSteps === totalSteps && totalSteps > 0;

      return {
        ...quest,
        completedSteps,
        totalSteps,
        progressPercent,
        isComplete,
        completedStepIds: quest.progress.map(p => p.stepId)
      };
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching my quests:', error);
    res.status(500).json({ error: 'Failed to fetch quests' });
  }
};

// Complete a quest step
export const completeStep = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { questId, stepId } = req.body;

    // Check if step exists and belongs to quest
    const step = await prisma.questStep.findFirst({
      where: { id: stepId, questId }
    });

    if (!step) {
      return res.status(404).json({ error: 'Step not found' });
    }

    // Check if already completed
    const existing = await prisma.questProgress.findUnique({
      where: {
        userId_questId_stepId: { userId, questId, stepId }
      }
    });

    if (existing) {
      return res.status(400).json({ error: 'Step already completed' });
    }

    // Record progress
    const progress = await prisma.questProgress.create({
      data: { userId, questId, stepId }
    });

    // Check if quest is now complete
    const quest = await prisma.quest.findUnique({
      where: { id: questId },
      include: { steps: true }
    });

    const completedCount = await prisma.questProgress.count({
      where: { userId, questId }
    });

    const isQuestComplete = quest && completedCount === quest.steps.length;

    if (isQuestComplete && quest?.badgeId) {
      // Award badge if quest has one
      await prisma.userBadge.upsert({
        where: {
          userId_badgeId: { userId, badgeId: quest.badgeId }
        },
        create: { userId, badgeId: quest.badgeId },
        update: {}
      });

      // Notify user
      await prisma.notification.create({
        data: {
          userId,
          type: 'QUEST_COMPLETE',
          title: 'Quest Complete! 🎉',
          message: `You completed "${quest.title}" and earned a badge!`,
          relatedId: quest.id.toString()
        }
      });
    }

    res.json({
      success: true,
      progress,
      isQuestComplete,
      pointsEarned: step.points
    });
  } catch (error) {
    console.error('Error completing step:', error);
    res.status(500).json({ error: 'Failed to complete step' });
  }
};

// ========== BADGES ==========

// Get all badges
export const getBadges = async (req: Request, res: Response) => {
  try {
    const badges = await prisma.badge.findMany({
      include: {
        _count: { select: { userBadges: true } }
      }
    });

    res.json(badges);
  } catch (error) {
    console.error('Error fetching badges:', error);
    res.status(500).json({ error: 'Failed to fetch badges' });
  }
};

// Create badge
export const createBadge = async (req: Request, res: Response) => {
  try {
    const { name, nameTh, icon, description, descriptionTh, type } = req.body;

    const badge = await prisma.badge.create({
      data: {
        name,
        nameTh,
        icon,
        description,
        descriptionTh,
        type: type || 'QUEST'
      }
    });

    res.status(201).json(badge);
  } catch (error) {
    console.error('Error creating badge:', error);
    res.status(500).json({ error: 'Failed to create badge' });
  }
};

// Get my badges
export const getMyBadges = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    const userBadges = await prisma.userBadge.findMany({
      where: { userId },
      include: { badge: true },
      orderBy: { earnedAt: 'desc' }
    });

    res.json(userBadges);
  } catch (error) {
    console.error('Error fetching my badges:', error);
    res.status(500).json({ error: 'Failed to fetch badges' });
  }
};

// Award badge to user (admin)
export const awardBadge = async (req: Request, res: Response) => {
  try {
    const { userId, badgeId } = req.body;

    const userBadge = await prisma.userBadge.upsert({
      where: {
        userId_badgeId: { userId: parseInt(userId), badgeId: parseInt(badgeId) }
      },
      create: {
        userId: parseInt(userId),
        badgeId: parseInt(badgeId)
      },
      update: {},
      include: { badge: true }
    });

    // Notify user
    await prisma.notification.create({
      data: {
        userId: parseInt(userId),
        type: 'BADGE_EARNED',
        title: 'Badge Earned! 🏆',
        message: `You earned the "${userBadge.badge.name}" badge!`,
        relatedId: userBadge.badge.id.toString()
      }
    });

    res.json(userBadge);
  } catch (error) {
    console.error('Error awarding badge:', error);
    res.status(500).json({ error: 'Failed to award badge' });
  }
};
