# Database Rules — PostgreSQL + Prisma

## 1. Modeling
> [!WARNING]
> **QUY TẮC BẢO TOÀN TRƯỜNG DỮ LIỆU:**
> Tuyệt đối không tự ý thêm bất kỳ trường dữ liệu nào khác vào các bảng nếu người dùng không yêu cầu. Nghiêm cấm tự động chèn các trường mặc định như `createdAt`, `updatedAt`, `deletedAt` nếu không có chỉ định rõ ràng.

- Model entities around business concepts and explicit relationships.
- Use primary keys, foreign keys, unique constraints, and `NOT NULL` constraints intentionally.
- Choose data types deliberately; avoid storing everything as text.
- Use `timestamptz` for instants in time unless a domain requirement says otherwise.
- Store monetary values using appropriate decimal/numeric types, not floating-point types.
- Define deletion behavior (`RESTRICT`, `CASCADE`, `SET NULL`) intentionally.
- Use join tables for many-to-many relationships.

## 2. Naming
- Follow one consistent convention. Recommended: snake_case for PostgreSQL table and column names.
- Use clear, singular/plural conventions consistently across the project.
- Avoid reserved SQL keywords and ambiguous abbreviations.
- Keep Prisma model/field mappings explicit when Prisma naming differs from database naming.

## 3. Migrations
- Every schema change must be represented by a migration.
- Never edit an already-applied migration to change deployed history.
- Review generated SQL for risky changes.
- Do not run reset, drop, truncate, or destructive migration commands against shared/production data without explicit approval.
- Back up important data before a risky migration.
- Keep seed data deterministic and limited to development/test use.

## 4. Query quality
- Add indexes based on actual query patterns and constraints.
- Avoid indexing every column.
- Use pagination for list endpoints and set sensible maximum page sizes.
- Select only fields needed by the use case.
- Inspect query plans for slow or high-volume queries.
- Avoid N+1 query patterns.
- Use parameterized queries and safe ORM APIs.

## 5. Transactions and integrity
- Use transactions for operations that must be atomic.
- Enforce important invariants at the database layer where possible.
- Consider concurrent updates and race conditions for inventory, balances, counters, and booking-like data.
- Use optimistic or pessimistic concurrency controls when the use case requires them.
- Do not assume application-level checks alone prevent duplicate or conflicting writes.

## 6. Data protection
- Never commit real database credentials or production dumps.
- Do not put sensitive data in logs or seed files.
- Use least-privilege database accounts.
- Separate development, test, staging, and production databases.
