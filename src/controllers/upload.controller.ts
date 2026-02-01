import { Request, Response } from 'express';
import logger from '../utils/logger';

export const uploadFile = (req: Request, res: Response) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        // Determine folder based on fieldname as per middleware logic
        let folder = 'others';
        if (req.file.fieldname === 'profileImage') {
            folder = 'profiles';
        } else if (req.file.fieldname === 'document') {
            folder = 'documents';
        } else if (req.file.fieldname === 'attendance') {
            folder = 'attendance';
        }
        
        // Construct the accessible URL
        // req.file.filename is the saved filename
        const url = `/uploads/${folder}/${req.file.filename}`;

        res.json({ 
            message: 'Upload successful',
            url: url,
            filename: req.file.filename,
            originalName: req.file.originalname
        });
    } catch (error: any) {
        logger.error('Upload file error:', {
            error: error.message,
            stack: error.stack,
            fieldname: req.file?.fieldname
        });
        res.status(500).json({
            message: 'Error uploading file',
            code: 'SERVER_ERROR'
        });
    }
};
