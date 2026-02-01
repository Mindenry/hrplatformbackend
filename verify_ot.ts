import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const count = await prisma.overtimeRule.count();
    console.log(`Overtime Rules Count: ${count}`);
    const rules = await prisma.overtimeRule.findMany();
    console.log(JSON.stringify(rules, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(() => prisma.$disconnect());
