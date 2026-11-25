import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { config } from '../../config/env.js';
import { USER_MINI_SELECT, combineWhere } from '../tasks/tasks.service.js';

const VIETQR_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

let cachedBanks = null;
let cachedAt = 0;

export const FALLBACK_VIETQR_BANKS = [
  {
    id: 21,
    code: 'MB',
    shortName: 'MBBank',
    name: 'Ngân hàng TMCP Quân đội',
    bin: '970422',
    logo: 'https://api.vietqr.io/img/MB.png',
  },
  {
    id: 4,
    code: 'BIDV',
    shortName: 'BIDV',
    name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',
    bin: '970418',
    logo: 'https://api.vietqr.io/img/BIDV.png',
  },
  {
    id: 43,
    code: 'VCB',
    shortName: 'Vietcombank',
    name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
    bin: '970436',
    logo: 'https://api.vietqr.io/img/VCB.png',
  },
  {
    id: 17,
    code: 'ICB',
    shortName: 'VietinBank',
    name: 'Ngân hàng TMCP Công thương Việt Nam',
    bin: '970415',
    logo: 'https://api.vietqr.io/img/ICB.png',
  },
  {
    id: 2,
    code: 'ACB',
    shortName: 'ACB',
    name: 'Ngân hàng TMCP Á Châu',
    bin: '970416',
    logo: 'https://api.vietqr.io/img/ACB.png',
  },
  {
    id: 38,
    code: 'TCB',
    shortName: 'Techcombank',
    name: 'Ngân hàng TMCP Kỹ thương Việt Nam',
    bin: '970407',
    logo: 'https://api.vietqr.io/img/TCB.png',
  },
  {
    id: 47,
    code: 'VPB',
    shortName: 'VPBank',
    name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng',
    bin: '970432',
    logo: 'https://api.vietqr.io/img/VPB.png',
  },
  {
    id: 42,
    code: 'VBA',
    shortName: 'Agribank',
    name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    bin: '970405',
    logo: 'https://api.vietqr.io/img/VBA.png',
  },
  {
    id: 39,
    code: 'TPB',
    shortName: 'TPBank',
    name: 'Ngân hàng TMCP Tiên Phong',
    bin: '970423',
    logo: 'https://api.vietqr.io/img/TPB.png',
  },
  {
    id: 36,
    code: 'STB',
    shortName: 'Sacombank',
    name: 'Ngân hàng TMCP Sài Gòn Thương Tín',
    bin: '970403',
    logo: 'https://api.vietqr.io/img/STB.png',
  },
  {
    id: 45,
    code: 'VIB',
    shortName: 'VIB',
    name: 'Ngân hàng TMCP Quốc tế Việt Nam',
    bin: '970441',
    logo: 'https://api.vietqr.io/img/VIB.png',
  },
  {
    id: 22,
    code: 'MSB',
    shortName: 'MSB',
    name: 'Ngân hàng TMCP Hàng Hải',
    bin: '970426',
    logo: 'https://api.vietqr.io/img/MSB.png',
  },
  {
    id: 26,
    code: 'OCB',
    shortName: 'OCB',
    name: 'Ngân hàng TMCP Phương Đông',
    bin: '970448',
    logo: 'https://api.vietqr.io/img/OCB.png',
  },
  {
    id: 35,
    code: 'SHB',
    shortName: 'SHB',
    name: 'Ngân hàng TMCP Sài Gòn - Hà Nội',
    bin: '970443',
    logo: 'https://api.vietqr.io/img/SHB.png',
  },
  {
    id: 12,
    code: 'HDB',
    shortName: 'HDBank',
    name: 'Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh',
    bin: '970437',
    logo: 'https://api.vietqr.io/img/HDB.png',
  },
  {
    id: 33,
    code: 'SEAB',
    shortName: 'SeABank',
    name: 'Ngân hàng TMCP Đông Nam Á',
    bin: '970440',
    logo: 'https://api.vietqr.io/img/SEAB.png',
  },
  {
    id: 10,
    code: 'EIB',
    shortName: 'Eximbank',
    name: 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam',
    bin: '970431',
    logo: 'https://api.vietqr.io/img/EIB.png',
  },
  {
    id: 20,
    code: 'LPB',
    shortName: 'LPBank',
    name: 'Ngân hàng TMCP Lộc Phát Việt Nam',
    bin: '970449',
    logo: 'https://api.vietqr.io/img/LPB.png',
  },
  {
    id: 30,
    code: 'PVCB',
    shortName: 'PVcomBank',
    name: 'Ngân hàng TMCP Đại Chúng Việt Nam',
    bin: '970412',
    logo: 'https://api.vietqr.io/img/PVCB.png',
  },
  {
    id: 31,
    code: 'SCB',
    shortName: 'SCB',
    name: 'Ngân hàng TMCP Sài Gòn',
    bin: '970429',
    logo: 'https://api.vietqr.io/img/SCB.png',
  },
  {
    id: 23,
    code: 'NAB',
    shortName: 'NamABank',
    name: 'Ngân hàng TMCP Nam Á',
    bin: '970428',
    logo: 'https://api.vietqr.io/img/NAB.png',
  },
  {
    id: 1,
    code: 'ABB',
    shortName: 'ABBANK',
    name: 'Ngân hàng TMCP An Bình',
    bin: '970425',
    logo: 'https://api.vietqr.io/img/ABB.png',
  },
];

export function clearVietQRBanksCache() {
  cachedBanks = null;
  cachedAt = 0;
}

export function isFullCustomerVisibilityActor(actor) {
  return Boolean(
    actor &&
      (actor.role === 'BoD' ||
        actor.role === 'Finance' ||
        actor.dept === 'Finance')
  );
}

export function canAccessCustomersModule(actor) {
  return Boolean(
    actor &&
      (isFullCustomerVisibilityActor(actor) ||
        actor.role === 'Sale' ||
        actor.dept === 'Sale')
  );
}

export function assertCanAccessCustomersModule(actor) {
  if (!canAccessCustomersModule(actor)) {
    throw new AppError(
      'Chỉ nhân viên Sale, Kế toán (Finance) và Ban Giám Đốc (BoD) mới có quyền truy cập Quản lý Khách hàng',
      403,
      'FORBIDDEN'
    );
  }
}

export function buildCustomerVisibilityWhere(actor) {
  if (isFullCustomerVisibilityActor(actor)) {
    return {};
  }

  const matchers = [];
  if (actor?.id && String(actor.id).trim()) {
    matchers.push({ sales: String(actor.id).trim() });
  }
  if (actor?.name && String(actor.name).trim()) {
    matchers.push({ sales: String(actor.name).trim() });
  }

  return matchers.length > 0 ? { OR: matchers } : { sales: '__NONE__' };
}

export function isCustomerVisibleToActor(customer, actor) {
  if (!customer || !canAccessCustomersModule(actor)) {
    return false;
  }
  if (isFullCustomerVisibilityActor(actor)) {
    return true;
  }
  const salesVal = typeof customer.sales === 'string' ? customer.sales.trim() : '';
  if (!salesVal) {
    return false;
  }
  const actorId = actor.id ? String(actor.id).trim() : '';
  const actorName = actor.name ? String(actor.name).trim() : '';
  return Boolean(
    (actorId && salesVal === actorId) || (actorName && salesVal === actorName)
  );
}

export async function enrichCustomersWithSalesUser(customers = []) {
  if (!Array.isArray(customers) || customers.length === 0) {
    return [];
  }

  const salesValues = [
    ...new Set(
      customers
        .map((c) => (typeof c.sales === 'string' ? c.sales.trim() : ''))
        .filter(Boolean)
    ),
  ];

  if (salesValues.length === 0) {
    return customers.map((customer) => ({ ...customer, salesUser: null }));
  }

  const users = await prisma.user.findMany({
    where: {
      OR: [{ id: { in: salesValues } }, { name: { in: salesValues } }],
    },
    select: USER_MINI_SELECT,
  });

  const userById = new Map();
  const userByName = new Map();
  for (const user of users || []) {
    if (user?.id) userById.set(user.id.trim(), user);
    if (user?.name) userByName.set(user.name.trim(), user);
  }

  return customers.map((customer) => {
    const rawSales = typeof customer.sales === 'string' ? customer.sales.trim() : '';
    const matchedUser =
      (rawSales && (userById.get(rawSales) || userByName.get(rawSales))) || null;
    return {
      ...customer,
      salesUser: matchedUser,
    };
  });
}

export async function listVietQRBanks({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedBanks && now - cachedAt < VIETQR_CACHE_TTL_MS) {
    return {
      items: cachedBanks,
      source: 'vietqr.io',
    };
  }

  const headers = {
    Accept: 'application/json',
  };

  const targetUrl = config.vietqrApiUrl || 'https://api.vietqr.io/v2/banks';

  try {
    const response = await fetch(targetUrl, { headers });
    if (response && response.ok) {
      const json = await response.json();
      if (Array.isArray(json?.data) && json.data.length > 0) {
        const items = json.data.map((b) => ({
          id: b.id,
          code: b.code || b.shortName,
          shortName: b.shortName || b.code || b.name,
          name: b.name || b.shortName,
          bin: b.bin || '',
          logo: b.logo || '',
        }));
        cachedBanks = items;
        cachedAt = now;
        return {
          items,
          source: 'vietqr.io',
        };
      }
    }
  } catch {
    // Graceful fallback to built-in VietQR bank list
  }

  return {
    items: FALLBACK_VIETQR_BANKS,
    source: 'fallback',
  };
}

export async function listSaleEmployees(actor) {
  assertCanAccessCustomersModule(actor);

  const users = await prisma.user.findMany({
    where: {
      status: 'Active',
      OR: [{ role: 'Sale' }, { dept: 'Sale' }, { role: 'BoD' }],
    },
    orderBy: { id: 'asc' },
    select: USER_MINI_SELECT,
  });

  return users;
}

export async function listCustomers(
  {
    search,
    bankName,
    corporate,
    page = 1,
    limit = 10,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = {},
  actor
) {
  assertCanAccessCustomersModule(actor);

  const visibilityWhere = buildCustomerVisibilityWhere(actor);
  const bankWhere = bankName
    ? { bankName: { equals: bankName, mode: 'insensitive' } }
    : {};
  const corporateWhere = corporate ? { corporate } : {};
  const searchWhere = search
    ? {
        OR: [
          { bankAccount: { contains: search, mode: 'insensitive' } },
          { userBankName: { contains: search, mode: 'insensitive' } },
          { phoneNumber: { contains: search, mode: 'insensitive' } },
          { vso: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { sales: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};

  const combinedWhere = combineWhere(
    visibilityWhere,
    bankWhere,
    corporateWhere,
    searchWhere
  );

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where: combinedWhere,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.customer.count({ where: combinedWhere }),
  ]);

  const items = await enrichCustomersWithSalesUser(rows);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getCustomerByBankAccount(bankAccount, actor) {
  assertCanAccessCustomersModule(actor);

  const customer = await prisma.customer.findUnique({
    where: { bankAccount },
  });

  if (!customer || !isCustomerVisibleToActor(customer, actor)) {
    throw new AppError('Không tìm thấy khách hàng', 404, 'CUSTOMER_NOT_FOUND');
  }

  const [enriched] = await enrichCustomersWithSalesUser([customer]);
  return enriched;
}

function buildRepresentativeFromContactPerson(contactPerson) {
  if (!contactPerson || !contactPerson.isRepresentative) {
    return null;
  }
  return {
    name: contactPerson.name,
    phone: contactPerson.phone || null,
    email: contactPerson.email || null,
    role: contactPerson.role || null,
  };
}

export async function createCustomer(actor, payload) {
  assertCanAccessCustomersModule(actor);

  const existing = await prisma.customer.findUnique({
    where: { bankAccount: payload.bankAccount },
  });

  if (existing) {
    throw new AppError(
      'Số tài khoản ngân hàng này đã tồn tại trong hệ thống',
      409,
      'DUPLICATE_BANK_ACCOUNT'
    );
  }

  const assignedSales =
    payload.sales && String(payload.sales).trim()
      ? String(payload.sales).trim()
      : actor.id;

  const representative = buildRepresentativeFromContactPerson(payload.contactPerson);

  const created = await prisma.customer.create({
    data: {
      bankAccount: payload.bankAccount,
      userBankName: payload.userBankName,
      bankName: payload.bankName,
      sales: assignedSales,
      corporate: payload.corporate || 'No',
      status: payload.status || 'Active',
      note: payload.note ?? null,
      support: payload.support ?? null,
      phoneNumber: payload.phoneNumber ?? null,
      email: payload.email ?? null,
      vso: payload.vso ?? null,
      services: payload.services ?? [],
      contactPerson: payload.contactPerson ?? null,
      representative,
      taxInfo: payload.taxInfo ?? null,
      createdBy: actor.id,
      updatedBy: actor.id,
    },
  });

  const [enriched] = await enrichCustomersWithSalesUser([created]);

  return {
    customer: enriched,
  };
}

export async function updateCustomer(existingBankAccount, actor, payload) {
  assertCanAccessCustomersModule(actor);

  const existing = await prisma.customer.findUnique({
    where: { bankAccount: existingBankAccount },
  });

  if (!existing || !isCustomerVisibleToActor(existing, actor)) {
    throw new AppError('Không tìm thấy khách hàng', 404, 'CUSTOMER_NOT_FOUND');
  }

  if (payload.bankAccount !== existingBankAccount) {
    const duplicate = await prisma.customer.findUnique({
      where: { bankAccount: payload.bankAccount },
    });
    if (duplicate) {
      throw new AppError(
        'Số tài khoản ngân hàng này đã tồn tại trong hệ thống',
        409,
        'DUPLICATE_BANK_ACCOUNT'
      );
    }
  }

  const assignedSales =
    payload.sales && String(payload.sales).trim()
      ? String(payload.sales).trim()
      : existing.sales || actor.id;

  const representative =
    payload.contactPerson !== undefined
      ? buildRepresentativeFromContactPerson(payload.contactPerson)
      : existing.representative ?? null;

  const updated = await prisma.customer.update({
    where: { bankAccount: existingBankAccount },
    data: {
      bankAccount: payload.bankAccount,
      userBankName: payload.userBankName,
      bankName: payload.bankName,
      sales: assignedSales,
      corporate: payload.corporate || 'No',
      status: payload.status || existing.status || 'Active',
      note: payload.note ?? null,
      support: payload.support ?? null,
      phoneNumber: payload.phoneNumber ?? null,
      email: payload.email ?? null,
      vso: payload.vso ?? null,
      services: payload.services ?? [],
      contactPerson: payload.contactPerson ?? null,
      representative,
      taxInfo: payload.taxInfo ?? null,
      updatedBy: actor.id,
    },
  });

  const [enriched] = await enrichCustomersWithSalesUser([updated]);

  return {
    customer: enriched,
  };
}
