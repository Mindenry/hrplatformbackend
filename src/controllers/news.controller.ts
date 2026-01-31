import { Request, Response } from 'express';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

export const getNews = async (req: Request, res: Response) => {
    try {
        const news = await prisma.news.findMany({
            orderBy: [
                { pinned: 'desc' },
                { createdAt: 'desc' }
            ]
        });
        res.json(news);
    } catch (error) {
        res.status(500).json({ message: "Error fetching news", error });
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
        res.status(201).json(news);
    } catch (error) {
        res.status(500).json({ message: "Error creating news", error });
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
        res.json(news);
    } catch (error) {
        res.status(500).json({ message: "Error updating news", error });
    }
};

export const deleteNews = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.news.delete({ where: { id: Number(id) } });
        res.json({ message: 'News deleted' });
    } catch (error) {
        res.status(500).json({ message: "Error deleting news", error });
    }
};
