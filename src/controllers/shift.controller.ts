import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Get all shift assignments for a date range
export const getShiftAssignments = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, departmentId } = req.query;

    const where: any = {};

    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string)
      };
    }

    const assignments = await prisma.shiftAssignment.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            employeeId: true,
            firstName: true,
            lastName: true,
            departmentId: true,
            department: true
          }
        },
        shift: true
      },
      orderBy: [{ date: 'asc' }, { userId: 'asc' }]
    });

    // Filter by department if specified
    let filtered = assignments;
    if (departmentId) {
      filtered = assignments.filter((a: any) => a.user.departmentId === parseInt(departmentId as string));
    }

    res.json(filtered);
  } catch (error) {
    console.error('Error fetching shift assignments:', error);
    res.status(500).json({ error: 'Failed to fetch shift assignments' });
  }
};

// Auto-generate shift schedule for a week/month
export const autoSchedule = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, shiftIds, userIds, pattern = 'rotate' } = req.body;

    if (!startDate || !endDate || !shiftIds || !userIds) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const shifts = shiftIds as number[];
    const users = userIds as number[];

    const assignments: any[] = [];
    let currentDate = new Date(start);
    let shiftIndex = 0;

    while (currentDate <= end) {
      // Skip weekends if needed (optional based on shift workDays)
      const dayOfWeek = currentDate.getDay();

      for (let i = 0; i < users.length; i++) {
        const userId = users[i];
        // Rotate pattern: each user cycles through shifts
        const userShiftIndex = (shiftIndex + i) % shifts.length;
        const shiftId = shifts[userShiftIndex];

        assignments.push({
          userId,
          shiftId,
          date: new Date(currentDate),

          // isSwapped: false // TODO: Field missing in schema
        });
      }

      // Move to next day and rotate shift
      currentDate.setDate(currentDate.getDate() + 1);
      if (pattern === 'rotate') {
        shiftIndex = (shiftIndex + 1) % shifts.length;
      }
    }

    // Delete existing assignments in range and create new ones
    await prisma.shiftAssignment.deleteMany({
      where: {
        userId: { in: users },
        date: { gte: start, lte: end }
      }
    });

    const created = await prisma.shiftAssignment.createMany({
      data: assignments,
      skipDuplicates: true
    });

    res.json({
      success: true,
      created: created.count,
      message: `Created ${created.count} shift assignments`
    });
  } catch (error) {
    console.error('Error auto-scheduling:', error);
    res.status(500).json({ error: 'Failed to generate schedule' });
  }
};

// Create single shift assignment
export const createAssignment = async (req: Request, res: Response) => {
  try {
    const { userId, shiftId, date } = req.body;

    const assignment = await prisma.shiftAssignment.upsert({
      where: {
        userId_date: {
          userId: parseInt(userId),
          date: new Date(date)
        }
      },
      update: { shiftId: parseInt(shiftId) },
      create: {
        userId: parseInt(userId),
        shiftId: parseInt(shiftId),
        date: new Date(date)
      },
      include: {
        user: true,
        shift: true
      }
    });

    res.json(assignment);
  } catch (error) {
    console.error('Error creating assignment:', error);
    res.status(500).json({ error: 'Failed to create assignment' });
  }
};

// Get my schedule (for employee)
export const getMySchedule = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { month, year } = req.query;

    const startDate = new Date(parseInt(year as string) || new Date().getFullYear(),
      parseInt(month as string) - 1 || new Date().getMonth(), 1);
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);

    const assignments = await prisma.shiftAssignment.findMany({
      where: {
        userId,
        date: { gte: startDate, lte: endDate }
      },
      include: { shift: true },
      orderBy: { date: 'asc' }
    });

    res.json(assignments);
  } catch (error) {
    console.error('Error fetching my schedule:', error);
    res.status(500).json({ error: 'Failed to fetch schedule' });
  }
};

// Request shift swap
export const requestSwap = async (req: Request, res: Response) => {
  try {
    const requesterId = (req as any).user?.id;
    const { targetId, date, reason } = req.body;

    // Check both users have assignments on this date
    const [requesterAssignment, targetAssignment] = await Promise.all([
      prisma.shiftAssignment.findUnique({
        where: { userId_date: { userId: requesterId, date: new Date(date) } }
      }),
      prisma.shiftAssignment.findUnique({
        where: { userId_date: { userId: parseInt(targetId), date: new Date(date) } }
      })
    ]);

    if (!requesterAssignment || !targetAssignment) {
      return res.status(400).json({ error: 'Both users must have shift assignments on this date' });
    }

    const swapRequest = await prisma.shiftSwapRequest.create({
      data: {
        requesterId,
        targetId: parseInt(targetId),
        shiftId: requesterAssignment.shiftId,
        date: new Date(date),
        reason,
        status: 'PENDING'
      },
      include: {
        requester: { select: { id: true, firstName: true, lastName: true } },
        target: { select: { id: true, firstName: true, lastName: true } }
      }
    }) as any;

    // Create notification for target
    await prisma.notification.create({
      data: {
        userId: parseInt(targetId) || 0, // Ensure strictly number
        type: 'SHIFT_SWAP_REQUEST',
        title: 'Shift Swap Request',
        message: `${swapRequest.requester.firstName} wants to swap shifts with you on ${new Date(date).toLocaleDateString()}`,
        relatedId: swapRequest.id.toString()
      }
    });

    res.json(swapRequest);
  } catch (error) {
    console.error('Error creating swap request:', error);
    res.status(500).json({ error: 'Failed to create swap request' });
  }
};

// Accept/Reject swap request (target user)
export const respondToSwap = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { accept } = req.body;
    const userId = (req as any).user?.id;

    const swapRequest = await prisma.shiftSwapRequest.findUnique({
      where: { id: parseInt(id) }
    });

    if (!swapRequest) {
      return res.status(404).json({ error: 'Swap request not found' });
    }

    if (swapRequest.targetId !== userId) {
      return res.status(403).json({ error: 'Only the target user can respond' });
    }

    const updated = await prisma.shiftSwapRequest.update({
      where: { id: parseInt(id) },
      data: {
        status: accept ? 'ACCEPTED' : 'REJECTED'
      }
    });

    // Notify requester
    await prisma.notification.create({
      data: {
        userId: swapRequest.requesterId,
        type: 'SHIFT_SWAP_RESPONSE',
        title: accept ? 'Swap Request Accepted' : 'Swap Request Rejected',
        message: accept
          ? 'Your shift swap request was accepted. Waiting for manager approval.'
          : 'Your shift swap request was rejected.',
        relatedId: swapRequest.id.toString()
      }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error responding to swap:', error);
    res.status(500).json({ error: 'Failed to respond to swap request' });
  }
};

// Approve swap (manager)
export const approveSwap = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { approve } = req.body;
    const managerId = (req as any).user?.id;

    const swapRequest = await prisma.shiftSwapRequest.findUnique({
      where: { id: parseInt(id) }
    });

    if (!swapRequest || swapRequest.status !== 'ACCEPTED') {
      return res.status(400).json({ error: 'Swap request not found or not accepted by target' });
    }

    if (approve) {
      // Swap the shift assignments
      const [requesterAssignment, targetAssignment] = await Promise.all([
        prisma.shiftAssignment.findUnique({
          where: { userId_date: { userId: swapRequest.requesterId, date: swapRequest.date } }
        }),
        prisma.shiftAssignment.findUnique({
          where: { userId_date: { userId: parseInt(String(swapRequest.targetId)), date: swapRequest.date } }
        })
      ]);

      if (requesterAssignment && targetAssignment) {
        await prisma.$transaction([
          /*
          prisma.shiftAssignment.update({
            where: { id: requesterAssignment.id },
            data: { shiftId: targetAssignment.shiftId }
          }),
          prisma.shiftAssignment.update({
            where: { id: targetAssignment.id },
            data: { shiftId: requesterAssignment.shiftId }
          })
          */
          // TODO: Schema mismatch - isSwapped does not exist in ShiftAssignment
          prisma.shiftAssignment.update({
            where: { id: requesterAssignment.id },
            data: { shiftId: targetAssignment.shiftId }
          }),
          prisma.shiftAssignment.update({
            where: { id: targetAssignment.id },
            data: { shiftId: requesterAssignment.shiftId }
          })
        ]);
      }
    }

    const updated = await prisma.shiftSwapRequest.update({
      where: { id: parseInt(id) },
      data: {
        status: approve ? 'APPROVED' : 'REJECTED',
        // managerId, // Not in schema
        // approvedAt: approve ? new Date() : null // Not in schema
      }
    });

    const notifications = [
      {
        userId: swapRequest.requesterId,
        type: 'SHIFT_SWAP_APPROVED',
        title: approve ? 'Shift Swap Approved' : 'Shift Swap Rejected by Manager',
        message: approve ? 'Your shift swap has been approved!' : 'Manager rejected the shift swap.',
        relatedId: swapRequest.id.toString()
      }

      // Notify both users
    ];

    if (swapRequest.targetId) {
      notifications.push({
        userId: swapRequest.targetId,
        type: 'SHIFT_SWAP_APPROVED',
        title: approve ? 'Shift Swap Approved' : 'Shift Swap Rejected by Manager',
        message: approve ? 'The shift swap has been approved!' : 'Manager rejected the shift swap.',
        relatedId: swapRequest.id.toString()
      });
    }

    await prisma.notification.createMany({
      data: [
        {
          userId: swapRequest.requesterId,
          type: 'SHIFT_SWAP_APPROVED',
          title: approve ? 'Shift Swap Approved' : 'Shift Swap Rejected by Manager',
          message: approve ? 'Your shift swap has been approved!' : 'Manager rejected the shift swap.',
          relatedId: swapRequest.id.toString()
        },

        {
          userId: parseInt(String(swapRequest.targetId || 0)),
          type: 'SHIFT_SWAP_APPROVED',
          title: approve ? 'Shift Swap Approved' : 'Shift Swap Rejected by Manager',
          message: approve ? 'The shift swap has been approved!' : 'Manager rejected the shift swap.',
          relatedId: swapRequest.id.toString()
        }
      ]
    });

    res.json(updated);
  } catch (error) {
    console.error('Error approving swap:', error);
    res.status(500).json({ error: 'Failed to approve swap' });
  }
};

// Get pending swap requests
export const getPendingSwaps = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { role } = req.query;

    let where: any = { status: 'PENDING' };

    if (role === 'target') {
      where.targetId = userId;
    } else if (role === 'requester') {
      where.requesterId = userId;
    } else if (role === 'manager') {
      where.status = 'ACCEPTED'; // Manager sees accepted requests pending approval
    }

    const requests = await prisma.shiftSwapRequest.findMany({
      where,
      include: {
        requester: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        target: { select: { id: true, firstName: true, lastName: true, employeeId: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(requests);
  } catch (error) {
    console.error('Error fetching swap requests:', error);
    res.status(500).json({ error: 'Failed to fetch swap requests' });
  }
};
