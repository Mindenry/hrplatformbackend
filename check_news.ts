import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const news = await prisma.news.findMany();
    console.log('News in DB:', news);
}

main()
    .catch((e) => console.error(e))
    .finally(() => prisma.$disconnect());
