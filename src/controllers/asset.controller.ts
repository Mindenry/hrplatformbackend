import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';

const prisma = new PrismaClient();

// Generate asset code
function generateAssetCode(category: string): string {
  const prefix = category.substring(0, 3).toUpperCase();
  const random = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
  return `${prefix}-${random}`;
}

// Get all assets
export const getAssets = async (req: Request, res: Response) => {
  try {
    const { category, status } = req.query;

    const where: any = {};
    if (category) where.category = category;
    if (status) where.status = status;

    const assets = await prisma.asset.findMany({
      where,
      include: {
        assignments: {
          where: { returnedAt: null },
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, employeeId: true }
            }
          },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Flatten current assignment
    const result = assets.map(asset => ({
      ...asset,
      currentAssignment: asset.assignments[0] || null,
      assignments: undefined
    }));

    res.json(result);
  } catch (error) {
    console.error('Error fetching assets:', error);
    res.status(500).json({ error: 'Failed to fetch assets' });
  }
};

// Create asset
export const createAsset = async (req: Request, res: Response) => {
  try {
    const { name, category, description, serialNo, purchaseDate, purchasePrice } = req.body;

    const code = generateAssetCode(category);

    // Generate QR code
    const qrDir = path.join(__dirname, '../../uploads/qrcodes');
    if (!fs.existsSync(qrDir)) {
      fs.mkdirSync(qrDir, { recursive: true });
    }

    const qrPath = path.join(qrDir, `${code}.png`);
    await QRCode.toFile(qrPath, JSON.stringify({ type: 'ASSET', code }));

    const asset = await prisma.asset.create({
      data: {
        name,
        code,
        category,
        description,
        serialNo,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
        purchasePrice: purchasePrice ? parseFloat(purchasePrice) : undefined,
        qrCode: `/uploads/qrcodes/${code}.png`,
        status: 'AVAILABLE'
      }
    });

    res.status(201).json(asset);
  } catch (error) {
    console.error('Error creating asset:', error);
    res.status(500).json({ error: 'Failed to create asset' });
  }
};

// Update asset
export const updateAsset = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, category, description, serialNo, status, purchaseDate, purchasePrice } = req.body;

    const asset = await prisma.asset.update({
      where: { id: parseInt(id) },
      data: {
        name,
        category,
        description,
        serialNo,
        status,
        purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
        purchasePrice: purchasePrice ? parseFloat(purchasePrice) : undefined
      }
    });

    res.json(asset);
  } catch (error) {
    console.error('Error updating asset:', error);
    res.status(500).json({ error: 'Failed to update asset' });
  }
};

// Assign asset to user
export const assignAsset = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId, notes, condition } = req.body;

    // Check if asset is available
    const asset = await prisma.asset.findUnique({
      where: { id: parseInt(id) }
    });

    if (!asset) {
      return res.status(404).json({ error: 'Asset not found' });
    }

    if (asset.status === 'ASSIGNED') {
      return res.status(400).json({ error: 'Asset is already assigned' });
    }

    // Create assignment and update asset status
    const [assignment] = await prisma.$transaction([
      prisma.assetAssignment.create({
        data: {
          assetId: parseInt(id),
          userId: parseInt(userId),
          notes,
          condition: condition || 'GOOD'
        },
        include: {
          user: { select: { id: true, firstName: true, lastName: true } },
          asset: true
        }
      }),
      prisma.asset.update({
        where: { id: parseInt(id) },
        data: { status: 'ASSIGNED' }
      })
    ]);

    // Notify user
    await prisma.notification.create({
      data: {
        userId: parseInt(userId),
        type: 'ASSET_ASSIGNED',
        title: 'Asset Assigned',
        message: `You have been assigned: ${asset.name} (${asset.code})`,
        relatedId: asset.id.toString()
      }
    });

    res.json(assignment);
  } catch (error) {
    console.error('Error assigning asset:', error);
    res.status(500).json({ error: 'Failed to assign asset' });
  }
};

// Return asset
export const returnAsset = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { condition, notes } = req.body;

    // Find current assignment
    const currentAssignment = await prisma.assetAssignment.findFirst({
      where: {
        assetId: parseInt(id),
        returnedAt: null
      }
    });

    if (!currentAssignment) {
      return res.status(400).json({ error: 'Asset is not currently assigned' });
    }

    // Update assignment and asset
    await prisma.$transaction([
      prisma.assetAssignment.update({
        where: { id: currentAssignment.id },
        data: {
          returnedAt: new Date(),
          condition,
          notes: notes || currentAssignment.notes
        }
      }),
      prisma.asset.update({
        where: { id: parseInt(id) },
        data: { status: 'AVAILABLE' }
      })
    ]);

    res.json({ success: true, message: 'Asset returned successfully' });
  } catch (error) {
    console.error('Error returning asset:', error);
    res.status(500).json({ error: 'Failed to return asset' });
  }
};

// Get user's assets
export const getUserAssets = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const assignments = await prisma.assetAssignment.findMany({
      where: {
        userId: parseInt(userId),
        returnedAt: null
      },
      include: {
        asset: true
      }
    });

    res.json(assignments);
  } catch (error) {
    console.error('Error fetching user assets:', error);
    res.status(500).json({ error: 'Failed to fetch user assets' });
  }
};

// Get my assets (current user)
export const getMyAssets = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    const assignments = await prisma.assetAssignment.findMany({
      where: {
        userId,
        returnedAt: null
      },
      include: {
        asset: true
      }
    });

    res.json(assignments);
  } catch (error) {
    console.error('Error fetching my assets:', error);
    res.status(500).json({ error: 'Failed to fetch assets' });
  }
};

// Get asset by QR code
export const getAssetByCode = async (req: Request, res: Response) => {
  try {
    const { code } = req.params;

    const asset = await prisma.asset.findUnique({
      where: { code },
      include: {
        assignments: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, employeeId: true } }
          },
          orderBy: { assignedAt: 'desc' },
          take: 5
        }
      }
    });

    if (!asset) {
      return res.status(404).json({ error: 'Asset not found' });
    }

    res.json(asset);
  } catch (error) {
    console.error('Error fetching asset by code:', error);
    res.status(500).json({ error: 'Failed to fetch asset' });
  }
};

// Get asset history
export const getAssetHistory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const assignments = await prisma.assetAssignment.findMany({
      where: { assetId: parseInt(id) },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, employeeId: true } }
      },
      orderBy: { assignedAt: 'desc' }
    });

    res.json(assignments);
  } catch (error) {
    console.error('Error fetching asset history:', error);
    res.status(500).json({ error: 'Failed to fetch asset history' });
  }
};

// Delete asset
export const deleteAsset = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Check if asset has active assignments
    const activeAssignment = await prisma.assetAssignment.findFirst({
      where: { assetId: parseInt(id), returnedAt: null }
    });

    if (activeAssignment) {
      return res.status(400).json({ error: 'Cannot delete asset with active assignment' });
    }

    await prisma.asset.delete({
      where: { id: parseInt(id) }
    });

    res.json({ success: true, message: 'Asset deleted' });
  } catch (error) {
    console.error('Error deleting asset:', error);
    res.status(500).json({ error: 'Failed to delete asset' });
  }
};
