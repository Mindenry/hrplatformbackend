import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

export interface CompanyConfigResponse {
  id: number;
  name: string;
  taxIdNumber?: string | null;
  phone?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  setupCompletedAt?: string | null;
  location?: {
    lat: number;
    lng: number;
    address: string;
    radius: number;
  };
  workingHours?: {
    start: string;
    end: string;
  };
  timezone?: string;
  faceVerificationEnabled?: boolean;
  locationVerificationEnabled?: boolean;
}

// Get company config
export const getCompanyConfig = async (req: Request, res: Response) => {
  try {
    // Get company
    const company = await prisma.company.findFirst();

    // Get active company location
    const location = await prisma.companyLocation.findFirst({
      where: { isActive: true }
    });

    const config: CompanyConfigResponse = {
      id: company?.id || 0,
      name: company?.companyName || '',
      taxIdNumber: company?.taxIdNumber ?? null,
      phone: company?.phone ?? null,
      address: company?.address ?? null,
      logoUrl: company?.logoUrl ?? null,
      setupCompletedAt: company?.setupCompletedAt ? company.setupCompletedAt.toISOString() : null,
      location: location ? {
        lat: location.lat,
        lng: location.lng,
        address: location.address,
        radius: location.radius,
      } : undefined,
      workingHours: {
        start: company?.workStartTime || '09:00',
        end: company?.workEndTime || '18:00',
      },
      timezone: company?.timezone || 'Asia/Bangkok',
      faceVerificationEnabled: company?.faceVerificationEnabled ?? true,
      locationVerificationEnabled: location ? true : false,
    };

    res.json(config);
  } catch (error: any) {
    logger.error('Get company config error:', {
      error: error.message,
      stack: error.stack
    });
    res.status(500).json({
      message: 'Error fetching company config',
      code: 'SERVER_ERROR'
    });
  }
};

// Update company config
export const updateCompanyConfig = async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      taxIdNumber,
      phone,
      address,
      location,
      workingHours,
      timezone,
      faceVerificationEnabled,
      locationVerificationEnabled,
    } = req.body;

    // Update or create company
    let company = await prisma.company.findFirst();

    if (company) {
      company = await prisma.company.update({
        where: { id: company.id },
        data: {
          companyName: name || company.companyName,
          taxIdNumber: taxIdNumber !== undefined ? taxIdNumber : company.taxIdNumber,
          phone: phone !== undefined ? phone : company.phone,
          address: address !== undefined ? address : company.address,
          workStartTime: workingHours?.start,
          workEndTime: workingHours?.end,
          timezone: timezone,
          faceVerificationEnabled: faceVerificationEnabled
        }
      });
    } else {
      company = await prisma.company.create({
        data: {
          companyName: name || 'Company',
          taxIdNumber: taxIdNumber || null,
          phone: phone || null,
          address: address || null,
          workStartTime: workingHours?.start || '09:00',
          workEndTime: workingHours?.end || '18:00',
          timezone: timezone || 'Asia/Bangkok',
          faceVerificationEnabled: faceVerificationEnabled ?? true
        }
      });
    }

    // Update location if provided
    if (location) {
      // Deactivate all existing locations
      await prisma.companyLocation.updateMany({
        where: { isActive: true },
        data: { isActive: false }
      });

      // Create or update active location
      const existingLocation = await prisma.companyLocation.findFirst({
        where: { isActive: false }
      });

      if (existingLocation) {
        await prisma.companyLocation.update({
          where: { id: existingLocation.id },
          data: {
            name: 'Main Office',
            address: location.address,
            lat: location.lat,
            lng: location.lng,
            radius: location.radius || 100,
            isActive: true,
          }
        });
      } else {
        await prisma.companyLocation.create({
          data: {
            name: 'Main Office',
            address: location.address,
            lat: location.lat,
            lng: location.lng,
            radius: location.radius || 100,
            isActive: true,
          }
        });
      }
    }

    logger.info('Company config updated', {
      companyId: company.id,
      userId: req.user?.id
    });

    // Return updated config
    const updatedLocation = await prisma.companyLocation.findFirst({
      where: { isActive: true }
    });

    const config: CompanyConfigResponse = {
      id: company.id,
      name: company.companyName,
      taxIdNumber: company.taxIdNumber ?? null,
      phone: company.phone ?? null,
      address: company.address ?? null,
      logoUrl: company.logoUrl ?? null,
      setupCompletedAt: company.setupCompletedAt ? company.setupCompletedAt.toISOString() : null,
      location: updatedLocation ? {
        lat: updatedLocation.lat,
        lng: updatedLocation.lng,
        address: updatedLocation.address,
        radius: updatedLocation.radius,
      } : undefined,
      workingHours: {
        start: company.workStartTime,
        end: company.workEndTime,
      },
      timezone: company.timezone,
      faceVerificationEnabled: company.faceVerificationEnabled,
      locationVerificationEnabled: updatedLocation ? true : false,
    };

    res.json(config);
  } catch (error: any) {
    logger.error('Update company config error:', {
      error: error.message,
      stack: error.stack,
      userId: req.user?.id
    });
    res.status(500).json({
      message: 'Error updating company config',
      code: 'SERVER_ERROR'
    });
  }
};

