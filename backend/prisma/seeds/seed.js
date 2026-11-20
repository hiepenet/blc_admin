import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

function hashSha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

async function main() {
  console.log('Seeding initial users...');

  // 1. User Thinh Nguyen (BoD) - Default password is phone number: 0913552688
  await prisma.user.upsert({
    where: { email: 'thinh@vietqr.vn' },
    update: {
      hashPassword: hashSha256('0913552688'),
    },
    create: {
      id: 'BLC-001',
      name: 'Thinh Nguyen',
      firstName: 'Thinh',
      email: 'thinh@vietqr.vn',
      phone: '0913552688',
      dept: 'BoD',
      role: 'BoD',
      status: 'Active',
      maxOffDays: 12,
      hashPassword: hashSha256('0913552688'),
    },
  });
  console.log('Successfully seeded user: Thinh Nguyen (thinh@vietqr.vn)');

  // 2. User Duc Nguyen (Dev)
  await prisma.user.upsert({
    where: { email: 'duc@vietqr.vn' },
    update: {
      hashPassword: hashSha256('123456'),
    },
    create: {
      id: 'BLC-008',
      name: 'Đức Nguyễn',
      firstName: 'Đức',
      email: 'duc@vietqr.vn',
      phone: '0936382229',
      dept: 'IT',
      role: 'Dev',
      status: 'Active',
      maxOffDays: 12,
      hashPassword: hashSha256('123456'), // 8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92
    },
  });
  console.log('Successfully seeded user: Duc Nguyen (duc@vietqr.vn)');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
