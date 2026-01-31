import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const getPositionLevels = async (req: Request, res: Response) => {
    try {
        const levels = await prisma.positionLevel.findMany({
            orderBy: { level: 'asc' }
        });
        res.json(levels);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch position levels" });
    }
};

export const createPositionLevel = async (req: Request, res: Response) => {
    try {
        const { level, name, nameTh } = req.body;
        const newLevel = await prisma.positionLevel.create({
            data: { level, name, nameTh }
        });
        res.json(newLevel);
    } catch (error) {
        res.status(500).json({ message: "Failed to create position level" });
    }
};

export const updatePositionLevel = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { level, name, nameTh } = req.body;
        const updatedLevel = await prisma.positionLevel.update({
            where: { id: Number(id) },
            data: { level, name, nameTh }
        });
        res.json(updatedLevel);
    } catch (error) {
        res.status(500).json({ message: "Failed to update position level" });
    }
};

export const deletePositionLevel = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        await prisma.positionLevel.delete({
            where: { id: Number(id) }
        });
        res.json({ message: "Position level deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: "Failed to delete position level" });
    }
};
