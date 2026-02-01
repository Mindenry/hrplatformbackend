import { Request, Response } from 'express';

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
    } catch (error) {
        res.status(500).json({ message: 'Error uploading file', error });
    }
};
