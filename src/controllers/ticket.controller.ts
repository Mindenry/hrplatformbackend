import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Get all tickets (with filters)
export const getTickets = async (req: Request, res: Response) => {
  try {
    const { status, category, priority, assignedTo } = req.query;

    const where: any = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (priority) where.priority = priority;
    if (assignedTo) where.assignedTo = parseInt(assignedTo as string);

    const tickets = await prisma.ticket.findMany({
      where,
      include: {
        requester: {
          select: { id: true, firstName: true, lastName: true, employeeId: true, department: true }
        },
        comments: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: [
        { priority: 'desc' },
        { createdAt: 'desc' }
      ]
    });

    res.json(tickets);
  } catch (error) {
    console.error('Error fetching tickets:', error);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
};

// Get single ticket with comments
export const getTicket = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const ticket = await prisma.ticket.findUnique({
      where: { id: parseInt(id) },
      include: {
        requester: {
          select: { id: true, firstName: true, lastName: true, employeeId: true, department: true, profileImage: true }
        },
        comments: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    res.json(ticket);
  } catch (error) {
    console.error('Error fetching ticket:', error);
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
};

// Create ticket
export const createTicket = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    const { category, title, description, priority, photo } = req.body;

    const ticket = await prisma.ticket.create({
      data: {
        requesterId: userId,
        category,
        title,
        description,
        priority: priority || 'MEDIUM',
        status: 'OPEN'
      },
      include: {
        requester: {
          select: { id: true, firstName: true, lastName: true }
        }
      }
    });

    // Notify relevant staff based on category
    // For now, notify all HR_ADMIN users
    const admins = await prisma.user.findMany({
      where: { role: 'HR_ADMIN' },
      select: { id: true }
    });

    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map(admin => ({
          userId: admin.id,
          type: 'NEW_TICKET',
          title: 'New Support Ticket',
          message: `${ticket.requester.firstName} submitted: ${title}`,
          relatedId: ticket.id.toString()
        }))
      });
    }

    res.status(201).json(ticket);
  } catch (error) {
    console.error('Error creating ticket:', error);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
};

// Update ticket status
export const updateTicketStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, assignedTo } = req.body;

    const updateData: any = { status };
    if (assignedTo) updateData.assignedTo = parseInt(assignedTo);
    if (status === 'RESOLVED') updateData.resolvedAt = new Date();

    const ticket = await prisma.ticket.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: { requester: true }
    });

    // Notify ticket owner of status change
    await prisma.notification.create({
      data: {
        userId: ticket.requesterId,
        type: 'TICKET_UPDATE',
        title: 'Ticket Status Updated',
        message: `Your ticket "${ticket.title}" is now ${status}`,
        relatedId: ticket.id.toString()
      }
    });

    res.json(ticket);
  } catch (error) {
    console.error('Error updating ticket:', error);
    res.status(500).json({ error: 'Failed to update ticket' });
  }
};

// Add comment to ticket
export const addComment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;
    const { content } = req.body;

    const comment = await prisma.ticketComment.create({
      data: {
        ticketId: parseInt(id),
        userId,
        message: content
      }
    });

    // Get ticket to notify owner
    const ticket = await prisma.ticket.findUnique({
      where: { id: parseInt(id) }
    });

    if (ticket && ticket.requesterId !== userId) {
      await prisma.notification.create({
        data: {
          userId: ticket.requesterId,
          type: 'TICKET_COMMENT',
          title: 'New Comment on Your Ticket',
          message: `Someone commented on "${ticket.title}"`,
          relatedId: ticket.id.toString()
        }
      });
    }

    res.status(201).json(comment);
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ error: 'Failed to add comment' });
  }
};

// Get my tickets
export const getMyTickets = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    const tickets = await prisma.ticket.findMany({
      where: { requesterId: userId },
      include: {
        comments: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(tickets);
  } catch (error) {
    console.error('Error fetching my tickets:', error);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
};

// Get ticket statistics
export const getTicketStats = async (req: Request, res: Response) => {
  try {
    const [open, inProgress, resolved, byCategory] = await Promise.all([
      prisma.ticket.count({ where: { status: 'OPEN' } }),
      prisma.ticket.count({ where: { status: 'IN_PROGRESS' } }),
      prisma.ticket.count({ where: { status: 'RESOLVED' } }),
      prisma.ticket.groupBy({
        by: ['category'],
        _count: { id: true }
      })
    ]);

    res.json({
      open,
      inProgress,
      resolved,
      byCategory: byCategory.map(c => ({ category: c.category, count: c._count.id }))
    });
  } catch (error) {
    console.error('Error fetching ticket stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
};

// Delete ticket
export const deleteTicket = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.ticket.delete({
      where: { id: parseInt(id) }
    });

    res.json({ success: true, message: 'Ticket deleted' });
  } catch (error) {
    console.error('Error deleting ticket:', error);
    res.status(500).json({ error: 'Failed to delete ticket' });
  }
};
