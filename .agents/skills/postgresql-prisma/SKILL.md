---
name: postgresql-prisma
description: PostgreSQL database modeling, Prisma schema conventions, safe migration workflows, query optimization, indexing strategies, avoiding N+1 queries, and atomic transactions.
---

# PostgreSQL & Prisma ORM Engineering Guide

## 1. Overview & Data Integrity Philosophy

This skill outlines relational modeling standards, migration discipline, query optimization, and transaction safety when working with PostgreSQL and Prisma in this project.

### Core Tenets
1. **Explicit Data Integrity**: Enforce constraints (foreign keys, check constraints, unique indexes, not null) at the database layer; never rely solely on application-level checks.
2. **Predictable Schema Naming**: Follow `snake_case` in PostgreSQL and `camelCase`/`PascalCase` in Prisma, bridged by explicit `@@map` and `@map` directives.
3. **Migration Immutability**: Migrations represent an append-only historical audit log. Never edit an applied migration.
4. **Query Performance Discipline**: Design for index-backed queries, prevent N+1 query loops with eager joins/selects, and strictly project required fields.
5. **Atomic Transactions**: Multi-step state changes must run inside atomic database transactions with proper concurrency protection.

---

## 2. Schema Design & Naming Conventions

### 2.1 Table and Field Mappings
PostgreSQL naming conventions require lowercase `snake_case` for all table and column names. Prisma models use `PascalCase` and fields use `camelCase`. 

Always use `@@map` and `@map` to decouple Prisma's JS-friendly naming from PostgreSQL's database schema:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id           String    @id @default(uuid()) @db.Uuid
  email        String    @unique @db.VarChar(255)
  passwordHash String    @map("password_hash") @db.VarChar(255)
  firstName    String    @map("first_name") @db.VarChar(100)
  lastName     String    @map("last_name") @db.VarChar(100)
  role         Role      @default(MEMBER)
  isActive     Boolean   @default(true) @map("is_active")
  createdAt    DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt    DateTime  @updatedAt @map("updated_at") @db.Timestamptz(6)

  // Relations
  orders       Order[]

  @@map("users")
}

enum Role {
  ADMIN
  MANAGER
  MEMBER

  @@map("roles")
}
```

### 2.2 Intentional Data Types
- **Primary Keys**: Use UUIDs (`@db.Uuid` or `@default(uuid())`) to prevent ID enumeration attacks across distributed services.
- **Timestamps**: Always use `Timestamptz` (`@db.Timestamptz(6)`) to preserve timezone awareness for chronological events.
- **Monetary & Financial Values**: NEVER use floating-point types (`Float` or `Double`). Use `@db.Decimal(12, 2)` or integer base units (cents) to avoid rounding corruption.
- **Text Lengths**: Constrain strings with appropriate lengths (e.g. `@db.VarChar(255)`) rather than unbounded `Text` unless storing rich body content.

### 2.3 Foreign Keys & Referential Actions
Explicitly define referential behavior on relations:
```prisma
model Order {
  id         String      @id @default(uuid()) @db.Uuid
  userId     String      @map("user_id") @db.Uuid
  totalAmount Decimal    @map("total_amount") @db.Decimal(12, 2)
  status     OrderStatus @default(PENDING)
  createdAt  DateTime    @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt  DateTime    @updatedAt @map("updated_at") @db.Timestamptz(6)

  user       User        @relation(fields: [userId], references: [id], onDelete: Restrict)

  @@index([userId])
  @@map("orders")
}
```
- `onDelete: Restrict`: Prevents deleting a parent record if child records exist (e.g., prevent deleting a User who has active Orders).
- `onDelete: Cascade`: Automatically cleans up dependent child entities when the parent is deleted (e.g., deleting an Order deletes its `OrderItems`).
- `onDelete: SetNull`: Retains child records with a null foreign key when the parent is removed.

---

## 3. Migration Discipline

### 3.1 Generating Migrations
During feature development, generate migrations using:
```bash
npx prisma migrate dev --name <descriptive_migration_name>
```
*Rules for safe migrations:*
1. **Never edit an existing migration**: If schema needs adjustment after a migration is committed, create a new forward migration.
2. **Review generated SQL**: Check `backend/prisma/migrations/<timestamp>_<name>/migration.sql` before pushing or running in staging/prod.
3. **Safe defaults for new columns**: Adding a `NOT NULL` column to an existing table with data will fail unless a default value is supplied.
4. **Never run destructive commands**: Never execute `prisma migrate reset` or `prisma db push --force-reset` on shared development, staging, or production environments.

### 3.2 Production Deployment
Apply migrations in CI/CD or production containers with:
```bash
npx prisma migrate deploy
```

---

## 4. Indexing Patterns & Query Optimization

Indexes drastically speed up reads but incur write overhead. Apply indexes strategically:

### 4.1 What to Index
- **Foreign Keys**: Always index foreign key columns (`@@index([userId])`).
- **Filter and Search Columns**: Index columns frequently appearing in `WHERE` clauses (e.g., `status`, `tenantId`, `created_at`).
- **Natural Keys**: Enforce uniqueness with unique indexes (`@@unique([email])`).
- **Compound Indexes**: When queries filter across multiple columns together, place higher-cardinality columns first:
```prisma
model AuditLog {
  id        String   @id @default(uuid()) @db.Uuid
  tenantId  String   @map("tenant_id") @db.Uuid
  action    String   @db.VarChar(50)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)

  @@index([tenantId, createdAt(sort: Desc)])
  @@map("audit_logs")
}
```

### 4.2 Query Projection
Avoid `SELECT *` across wide tables containing large text or JSON blobs. Use Prisma `select` to retrieve only required fields:
```javascript
// Good: Fetch only what is needed for the user table display
const users = await prisma.user.findMany({
  where: { isActive: true },
  select: {
    id: true,
    email: true,
    firstName: true,
    lastName: true,
    role: true,
  },
});
```

---

## 5. Eliminating N+1 Query Anti-patterns

The N+1 query problem occurs when executing 1 query to fetch parent records, followed by N separate queries inside a loop to fetch child relations.

### 5.1 The Anti-Pattern (N+1)
```javascript
// BAD: Triggers 1 + N database queries
const users = await prisma.user.findMany();
for (const user of users) {
  const orders = await prisma.order.findMany({ where: { userId: user.id } }); // N queries!
  user.orders = orders;
}
```

### 5.2 The Solution: Eager Include or Select
```javascript
// GOOD: Uses SQL JOIN or single batch IN query
const usersWithOrders = await prisma.user.findMany({
  where: { isActive: true },
  include: {
    orders: {
      where: { status: 'COMPLETED' },
      select: {
        id: true,
        totalAmount: true,
        createdAt: true,
      },
    },
  },
});
```

### 5.3 Batching Independent Lookups
When fetching relations across multiple entities, collect IDs and use the `in` operator:
```javascript
const userIds = users.map((u) => u.id);
const profiles = await prisma.profile.findMany({
  where: { userId: { in: userIds } },
});
```

---

## 6. Atomic Transactions & Concurrency Control

When an operation involves multiple database mutations, wrap them in a Prisma transaction so that either all operations succeed or all roll back.

### 6.1 Sequential Array Transactions
For operations without inter-query dependencies:
```javascript
const [updatedUser, newLog] = await prisma.$transaction([
  prisma.user.update({
    where: { id: userId },
    data: { role: 'ADMIN' },
  }),
  prisma.auditLog.create({
    data: {
      action: 'USER_PROMOTED_TO_ADMIN',
      targetUserId: userId,
      performedBy: adminId,
    },
  }),
]);
```

### 6.2 Interactive Transactions
When later queries depend on the results of earlier operations:
```javascript
export async function transferCredits(senderId, recipientId, amount) {
  return await prisma.$transaction(
    async (tx) => {
      // 1. Fetch sender balance with check
      const sender = await tx.account.findUniqueOrThrow({
        where: { userId: senderId },
      });

      if (sender.balance < amount) {
        throw new AppError('Insufficient balance', 400, 'INSUFFICIENT_FUNDS');
      }

      // 2. Deduct from sender
      const updatedSender = await tx.account.update({
        where: { userId: senderId },
        data: { balance: { decrement: amount } },
      });

      // 3. Credit recipient
      const updatedRecipient = await tx.account.update({
        where: { userId: recipientId },
        data: { balance: { increment: amount } },
      });

      // 4. Record transaction log
      await tx.transferLog.create({
        data: { senderId, recipientId, amount },
      });

      return { sender: updatedSender, recipient: updatedRecipient };
    },
    {
      maxWait: 5000, // 5s timeout waiting to acquire connection
      timeout: 10000, // 10s maximum transaction execution time
    }
  );
}
```

### 6.3 Optimistic Concurrency Control
For high-contention resources (e.g. inventory counters, tickets), use version numbers or check constraints:
```javascript
// Update only if version matches current state
const affected = await prisma.product.updateMany({
  where: {
    id: productId,
    stock: { gte: requestedQuantity },
    version: currentVersion,
  },
  data: {
    stock: { decrement: requestedQuantity },
    version: { increment: 1 },
  },
});

if (affected.count === 0) {
  throw new AppError('Item was updated concurrently or out of stock', 409, 'CONCURRENCY_CONFLICT');
}
```

---

## 7. PostgreSQL & Prisma Checklist

- [ ] Table and column names use `snake_case` in PostgreSQL, mapped via `@@map` and `@map`.
- [ ] Primary keys use UUIDs or CUIDs; timestamps use `Timestamptz(6)`.
- [ ] Monetary numbers use `@db.Decimal` or integer cents, never `Float`.
- [ ] Foreign keys have explicit `onDelete` behaviors (`Restrict` or `Cascade`).
- [ ] Indexes exist for all foreign keys, frequent filters, and compound search fields.
- [ ] Queries use `include` or `select` to prevent N+1 queries and avoid fetching unused columns.
- [ ] Multi-step state modifications are protected by `prisma.$transaction`.
- [ ] Migrations are generated via `prisma migrate dev` and verified before committing.
- [ ] No `prisma migrate reset` is ever run against shared or production databases.
