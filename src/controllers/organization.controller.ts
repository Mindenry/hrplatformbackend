import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

// Get organization settings
export const getOrganization = async (req: Request, res: Response) => {
    try {
        // Get the first (and should be only) company record
        let company = await prisma.company.findFirst();
        
        // If no company exists, return default values
        if (!company) {
            return res.json({
                companyName: '',
                currency: 'THB',
                businessType: '',
                businessSize: '',
                taxPayerName: '',
                businessCode: '',
                taxIdNumber: '',
                fax: '',
                taxPayerContact: '',
                branch: '',
                employerAccountSocialSecurity: '',
                branchOrderSocialSecurity: '',
            });
        }
        
        res.json(company);
    } catch (error: any) {
        logger.error('Get organization error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: 'Error fetching organization settings',
            code: 'SERVER_ERROR'
        });
    }
};

// Helper function to convert empty strings to null
const emptyToNull = (value: any): string | null => {
    if (value === undefined) return undefined as any;
    return value === '' ? null : value;
};

// Update organization settings
export const updateOrganization = async (req: AuthRequest, res: Response) => {
    try {
        const {
            companyName,
            currency,
            businessType,
            businessSize,
            taxPayerName,
            businessCode,
            taxIdNumber,
            fax,
            taxPayerContact,
            branch,
            employerAccountSocialSecurity,
            branchOrderSocialSecurity,
        } = req.body;

        // Check if company exists
        let company = await prisma.company.findFirst();
        
        if (company) {
            // Update existing company
            company = await prisma.company.update({
                where: { id: company.id },
                data: {
                    companyName: companyName !== undefined ? companyName : company.companyName,
                    currency: currency !== undefined ? currency : company.currency,
                    businessType: businessType !== undefined ? emptyToNull(businessType) : company.businessType,
                    businessSize: businessSize !== undefined ? emptyToNull(businessSize) : company.businessSize,
                    taxPayerName: taxPayerName !== undefined ? emptyToNull(taxPayerName) : company.taxPayerName,
                    businessCode: businessCode !== undefined ? emptyToNull(businessCode) : company.businessCode,
                    taxIdNumber: taxIdNumber !== undefined ? emptyToNull(taxIdNumber) : company.taxIdNumber,
                    fax: fax !== undefined ? emptyToNull(fax) : company.fax,
                    taxPayerContact: taxPayerContact !== undefined ? emptyToNull(taxPayerContact) : company.taxPayerContact,
                    branch: branch !== undefined ? emptyToNull(branch) : company.branch,
                    employerAccountSocialSecurity: employerAccountSocialSecurity !== undefined ? emptyToNull(employerAccountSocialSecurity) : company.employerAccountSocialSecurity,
                    branchOrderSocialSecurity: branchOrderSocialSecurity !== undefined ? emptyToNull(branchOrderSocialSecurity) : company.branchOrderSocialSecurity,
                }
            });
        } else {
            // Create new company if it doesn't exist
            company = await prisma.company.create({
                data: {
                    companyName: companyName || '',
                    currency: currency || 'THB',
                    businessType: emptyToNull(businessType),
                    businessSize: emptyToNull(businessSize),
                    taxPayerName: emptyToNull(taxPayerName),
                    businessCode: emptyToNull(businessCode),
                    taxIdNumber: emptyToNull(taxIdNumber),
                    fax: emptyToNull(fax),
                    taxPayerContact: emptyToNull(taxPayerContact),
                    branch: emptyToNull(branch),
                    employerAccountSocialSecurity: emptyToNull(employerAccountSocialSecurity),
                    branchOrderSocialSecurity: emptyToNull(branchOrderSocialSecurity),
                }
            });
        }

        logger.info('Organization settings updated', {
            companyId: company.id,
            userId: req.user?.id
        });

        res.json(company);
    } catch (error: any) {
        logger.error('Update organization error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: 'Error updating organization settings',
            code: 'SERVER_ERROR'
        });
    }
};

