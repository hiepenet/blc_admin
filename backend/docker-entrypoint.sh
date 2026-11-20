#!/bin/sh
set -e

echo "==> Ensuring PostgreSQL sequence exists..."
# In case init.sql didn't run or sequence is missing
node -e "
import('@prisma/client').then(async ({ PrismaClient }) => {
  const p = new PrismaClient();
  try {
    await p.\$executeRawUnsafe('CREATE SEQUENCE IF NOT EXISTS users_id_seq START WITH 1;');
  } catch (err) {
    console.warn('Notice: Sequence creation check:', err.message);
  } finally {
    await p.\$disconnect();
  }
}).catch(() => {});
" 2>/dev/null || true

echo "==> Applying database schema with Prisma..."
npx prisma db push --skip-generate

echo "==> Seeding initial accounts..."
node prisma/seeds/seed.js || true

echo "==> Starting backend server..."
exec "$@"
