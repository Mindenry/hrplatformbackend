import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import logger from '../utils/logger';

export const getNews = async (req: Request, res: Response) => {
    try {
        const news = await prisma.news.findMany({
            orderBy: [
                { pinned: 'desc' },
                { createdAt: 'desc' }
            ]
        });
        res.json(news);
    } catch (error: any) {
        logger.error('Get news error:', {
            error: error.message,
            stack: error.stack
        });
        res.status(500).json({
            message: "Error fetching news",
            code: 'SERVER_ERROR'
        });
    }
};

export const createNews = async (req: AuthRequest, res: Response) => {
    try {
        const { title, titleTh, content, type, pinned, author, image } = req.body;
        const news = await prisma.news.create({
            data: {
                title,
                titleTh,
                content,
                type: type || 'General',
                pinned: pinned || false,
                author: author || "Admin",
                image
            }
        });
        logger.info('News created successfully', { newsId: news.id });
        res.status(201).json(news);
    } catch (error: any) {
        logger.error('Create news error:', {
            error: error.message,
            stack: error.stack,
            userId: req.user?.id
        });
        res.status(500).json({
            message: "Error creating news",
            code: 'SERVER_ERROR'
        });
    }
};

export const updateNews = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { title, titleTh, content, type, pinned, image } = req.body;
        const news = await prisma.news.update({
            where: { id: Number(id) },
            data: {
                title,
                titleTh,
                content,
                type,
                pinned,
                image
            }
        });
        logger.info('News updated successfully', { newsId: Number(id) });
        res.json(news);
    } catch (error: any) {
        logger.error('Update news error:', {
            error: error.message,
            stack: error.stack,
            newsId: req.params.id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: "Error updating news",
            code: 'SERVER_ERROR'
        });
    }
};

export const deleteNews = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.news.delete({ where: { id: Number(id) } });
        logger.info('News deleted successfully', { newsId: Number(id) });
        res.json({ message: 'News deleted' });
    } catch (error: any) {
        logger.error('Delete news error:', {
            error: error.message,
            stack: error.stack,
            newsId: req.params.id,
            userId: req.user?.id
        });
        res.status(500).json({
            message: "Error deleting news",
            code: 'SERVER_ERROR'
        });
    }
};
