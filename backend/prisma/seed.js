import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_TASK_TYPES = [
  {
    typeId: 'Core_1.0',
    typeName: 'Core 1.0',
    typeDescription: 'Hệ thống Core 1.0',
    typePriority: 'P1',
  },
  {
    typeId: 'Core_2.0',
    typeName: 'Core 2.0',
    typeDescription: 'Hệ thống Core 2.0',
    typePriority: 'P1',
  },
  {
    typeId: 'PosAI',
    typeName: 'POS AI',
    typeDescription: 'Dự án POS AI',
    typePriority: 'P1',
  },
  {
    typeId: 'eInvoice',
    typeName: 'Hoá đơn',
    typeDescription: 'Hệ thống Quản lý hoá đơn điện tử',
    typePriority: 'P0',
  },
  {
    typeId: 'Attendance',
    typeName: 'Điểm danh',
    typeDescription: 'Hệ thống điểm danh',
    typePriority: 'P0',
  },
  {
    typeId: 'Bank',
    typeName: 'Tích hợp Bank',
    typeDescription: 'Triển khai tích hợp Ngân hàng',
    typePriority: 'P1',
  },
  {
    typeId: 'MobileApp',
    typeName: 'Mobile App',
    typeDescription: 'Ứng dụng Tingo Pay',
    typePriority: 'P1',
  },
  {
    typeId: 'Merchant',
    typeName: 'Tích hợp đối tác',
    typeDescription: 'Tích hợp đối tác, khách hàng...',
    typePriority: 'P1',
  },
  {
    typeId: 'N8N',
    typeName: 'N8N - AI Agent',
    typeDescription: 'N8N - AI Agent',
    typePriority: 'P0',
  },
  {
    typeId: 'Web',
    typeName: 'Web',
    typeDescription: 'Hạng mục cho Website',
    typePriority: 'P0',
  },
  {
    typeId: 'Maintaince',
    typeName: 'Bảo trì - Sửa chữa',
    typeDescription: 'Bảo trì - Sửa chữa',
    typePriority: 'P0',
  },
  {
    typeId: 'SysOps',
    typeName: 'Hạ tầng - Vận hành',
    typeDescription: 'Các công việc Hạ tầng - Vận hành',
    typePriority: 'P1',
  },
  {
    typeId: 'Test',
    typeName: 'Kiểm thử',
    typeDescription: 'Kiểm thử, Review, QA/QC...',
    typePriority: 'P0',
  },
  {
    typeId: 'Documentation',
    typeName: 'Tài liệu - Quy trình',
    typeDescription: 'Xây dựng Tài liệu - Quy trình',
    typePriority: 'P0',
  },
  {
    typeId: 'Operation',
    typeName: 'Hành chính',
    typeDescription: 'Công việc Hành chính - Nhân sự',
    typePriority: 'P0',
  },
  {
    typeId: 'Support',
    typeName: 'Hỗ trợ',
    typeDescription: 'Các công việc Hỗ trợ khách hàng, đối tác',
    typePriority: 'P0',
  },
  {
    typeId: 'Production',
    typeName: 'Sản phẩm - Chính sách',
    typeDescription: 'Xây dựng Sản phẩm, Chính sách, Pháp chế...',
    typePriority: 'P0',
  },
  {
    typeId: 'Management',
    typeName: 'Quản lý - Vận hành',
    typeDescription: 'Quản lý - Vận hành',
    typePriority: 'P0',
  },
  {
    typeId: 'Meeting',
    typeName: 'Họp/Trao đổi',
    typeDescription: 'Họp/Trao đổi',
    typePriority: 'P0',
  },
  {
    typeId: 'RnD',
    typeName: 'Nghiên cứu - Phát triển',
    typeDescription: 'Các công việc liên quan RnD',
    typePriority: 'P0',
  },
  {
    typeId: 'DevOps - CI/CD',
    typeName: 'Phát triển - Vận hành - CI/CD',
    typeDescription: 'Công việc về Phát triển - Vận hành và CI CD',
    typePriority: 'P1',
  },
  {
    typeId: 'Zalo Mini App',
    typeName: 'Zalo Mini App',
    typeDescription: 'Dự án Zalo Mini App',
    typePriority: 'P0',
  },
  {
    typeId: 'Other',
    typeName: 'Khác',
    typeDescription: 'Công việc khác',
    typePriority: 'P0',
  },
];

async function main() {
  console.log('==> Running database bootstrap seed...');

  // 1. Ensure users_id_seq exists
  await prisma.$executeRawUnsafe(
    'CREATE SEQUENCE IF NOT EXISTS users_id_seq START WITH 1;'
  );

  // 2. Seed all 23 TaskType records idempotently
  for (const item of DEFAULT_TASK_TYPES) {
    await prisma.taskType.upsert({
      where: { typeId: item.typeId },
      update: {
        typeName: item.typeName,
        typeDescription: item.typeDescription,
        typePriority: item.typePriority,
      },
      create: item,
    });
  }

  // 3. Ensure root BoD account BLC-001 exists on fresh deployment
  const existingRoot = await prisma.user.findUnique({
    where: { id: 'BLC-001' },
  });

  if (!existingRoot) {
    const existingEmail = await prisma.user.findUnique({
      where: { email: 'thinh@vietqr.vn' },
    });

    if (!existingEmail) {
      await prisma.user.create({
        data: {
          id: 'BLC-001',
          name: 'Thinh Nguyen',
          firstName: 'Thinh',
          email: 'thinh@vietqr.vn',
          phone: '0913552688',
          dept: 'BoD',
          role: 'BoD',
          status: 'Active',
          maxOffDays: 12,
          // Default password: 123456
          hashPassword:
            '$2b$10$6qJK9eqf4Swu5DVWKoz2/Olg0XfH253ooTLZP0OkyVgsV6Tr9J/nW',
        },
      });
      console.log('==> Created initial root BoD user: BLC-001 (thinh@vietqr.vn)');
    }
  }

  // 4. Synchronize users_id_seq with current max BLC-xxx ID
  await prisma.$executeRawUnsafe(`
    SELECT setval(
      'users_id_seq',
      GREATEST(
        COALESCE(
          (SELECT MAX(CAST(SUBSTRING("ID" FROM '^BLC-([0-9]+)$') AS INTEGER)) FROM users),
          1
        ),
        1
      ),
      true
    );
  `);

  console.log('==> Database bootstrap seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed warning:', err.message);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
