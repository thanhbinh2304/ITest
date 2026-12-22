import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL
});

const prisma = new PrismaClient({ adapter });

const DEFAULT_ROLES = [
  { roleName: 'ADMIN', description: 'Quản trị viên hệ thống' },
  { roleName: 'TEACHER', description: 'Giảng viên' },
  { roleName: 'STUDENT', description: 'Sinh viên' }
] as const;

async function main() {
  for (const role of DEFAULT_ROLES) {
    await prisma.role.upsert({
      where: { roleName: role.roleName },
      update: { description: role.description, deletedAt: null },
      create: { roleName: role.roleName, description: role.description }
    });
  }

  console.log('Seeded default roles:', DEFAULT_ROLES.map((r) => r.roleName).join(', '));
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
