import { PrismaClient } from '@prisma/client';
import { seedDocflow } from '../src/lib/docflow/seed.js';

const prisma = new PrismaClient();

seedDocflow(prisma, { log: (m) => console.log(m) })
  .then(() => console.log('DocFlow demo data ready.'))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
