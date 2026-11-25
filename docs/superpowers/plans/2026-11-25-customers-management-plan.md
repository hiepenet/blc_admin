# Quản lý Khách hàng (`/customers` — 21-Column `customers` Table, VietQR.io Banks & Quick-Search Dropdowns) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Initialize the 21-column `customers` table in Prisma/PostgreSQL and build the full **Quản lý Khách hàng** (`/customers`) feature for **`Sale`** and **`BoD`** users — where `Sale` users only see and manage their own customers (`Sales === actor.id` or `Sales === actor.name`) while `BoD` users see and manage all customers company-wide, fetching the bank list from **`vietqr.io`** (with configurable `VIETQR_CLIENT_ID` & `VIETQR_API_KEY` placeholders) and using **`SearchableSelect` (quick search)** on **all dropdowns**.

**Architecture:**
- **Database (`d:\blc_admin\backend\prisma\schema.prisma`):** Add `model Customer` (`@@map("customers")`) with the **exact 21 columns** matching `media_1795613515034_14145140.png` and `media_1795613516302_2ef3a634.png` while preserving exact column counts on all 6 existing tables (`users` = 12, `task_types` = 4, `tasks` = 24, `issues` = 14, `settings_off_dates` = 6, `off_requests` = 13).
- **Environment & VietQR.io Integration (`d:\blc_admin\backend\src\config\env.js`, `d:\blc_admin\docker-compose.yml`):** Add `VIETQR_API_URL` (default `https://api.vietqr.io/v2/banks`), `VIETQR_CLIENT_ID` (placeholder empty string for user to fill later), and `VIETQR_API_KEY` (placeholder empty string for user to fill later). Expose `GET /api/v1/customers/options/banks` which fetches live banks from `vietqr.io` (attaching `x-client-id` and `x-api-key` headers when set, caching in memory for 1 hour, and falling back to a comprehensive built-in VietQR bank list if `api.vietqr.io` is offline/unreachable).
- **Backend (`/api/v1/customers`):** Create `customers.validator.js`, `customers.service.js`, `customers.controller.js`, and `customers.routes.js`, mounted at `/api/v1/customers` in `app.js`. Gate all endpoints to users with `role === 'BoD' || role === 'Sale' || dept === 'Sale'`. Enforce row-level isolation so `Sale` users only list, view, and update customers assigned to them (`sales === actor.id || sales === actor.name`), while `BoD` sees all customers. Provide `GET /api/v1/customers/options/sales` and `GET /api/v1/customers/options/banks`.
- **Frontend (`/customers`):** Build `CustomersPage.jsx`, `CustomersTable.jsx`, `CustomerFormModal.jsx`, `customerOptions.js`, and `customersApi.js` under `frontend/src/features/customers/`. Match all 3 reference screenshots (`media_1795613081644_c69da5b7.jpg`, `media_1795613288368_0365829e.jpg`, `media_1795613289807_18afd755.jpg`), using `<SearchableSelect />` (quick-search input inside dropdown) for **every dropdown** (`NGÂN HÀNG` filter, `LOẠI` filter, `Loại khách hàng *`, `Nhân viên Sale`, and `Ngân hàng *`).

**Tech Stack:** Node.js (ESM), Express, Prisma ORM (PostgreSQL), Zod, React 18, Vite, Tailwind CSS v3.4.17, Lucide React, Vitest, Supertest, React Testing Library.

**Spec:** Approved user requirements & reference screenshots `media_1795613081644_c69da5b7.jpg`, `media_1795613288368_0365829e.jpg`, `media_1795613289807_18afd755.jpg`, `media_1795613515034_14145140.png`, `media_1795613516302_2ef3a634.png` (`2026-11-25`).

## Global Constraints

- **Strict Schema Integrity (`AGENTS.md` Section 7):**
  - Existing 6 tables MUST remain untouched: `users` (**12 cols**), `task_types` (**4 cols**), `tasks` (**24 cols**), `issues` (**14 cols**), `settings_off_dates` (**6 cols**), `off_requests` (**13 cols**).
  - New table `customers` (`model Customer`, `@@map("customers")`) MUST have **exact 21 columns** with exact database column names matching `media_1795613515034_14145140.png` and `media_1795613516302_2ef3a634.png`:
    1. `bankAccount` (`String @id @map("bankAccount") @db.VarChar(100)`)
    2. `userBankName` (`String @map("userBankName") @db.VarChar(255)`)
    3. `bankName` (`String @map("bankName") @db.VarChar(100)`)
    4. `sales` (`String? @map("Sales") @db.VarChar(100)`)
    5. `corporate` (`String @default("No") @map("Corporate") @db.VarChar(20)`) — `"No"` = `Cá nhân`, `"Yes"` = `Tổ chức`
    6. `status` (`String @default("Active") @map("Status") @db.VarChar(50)`)
    7. `note` (`String? @map("Note") @db.Text`)
    8. `support` (`String? @map("Hỗ trợ") @db.Text`)
    9. `phoneNumber` (`String? @map("phoneNumber") @db.VarChar(50)`)
    10. `email` (`String? @map("email") @db.VarChar(255)`)
    11. `vso` (`String? @map("VSO") @db.VarChar(100)`)
    12. `services` (`Json? @map("services")`) — array of strings from `["API", "Plus", "Pro", "Fix", "IoT - Pay Box", "IoT Sound box", "Khác"]`
    13. `contactPerson` (`Json? @map("contact_person")`) — `{ name, phone, email, role, isRepresentative }`
    14. `representative` (`Json? @map("Representative")`) — `{ name, phone, email, role }` (populated automatically from `contactPerson` when `isRepresentative` is `true`, or null)
    15. `taxInfo` (`Json? @map("Tax_Info")`) — `{ taxCode, companyName, address, invoiceEmail }`
    16. `createdAt` (`DateTime @default(now()) @map("created_at") @db.Timestamptz(6)`)
    17. `createdBy` (`String? @map("created_by") @db.VarChar(20)`)
    18. `updatedAt` (`DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)`)
    19. `updatedBy` (`String? @map("updated_by") @db.VarChar(20)`)
    20. `approvedAt` (`DateTime? @map("approved_at") @db.Timestamptz(6)`)
    21. `approvedBy` (`String? @map("approved_by") @db.VarChar(20)`)
- **VietQR.io Bank List & API Key Placeholders:**
  - `backend/src/config/env.js` and `docker-compose.yml` define `VIETQR_API_URL` (`https://api.vietqr.io/v2/banks`), `VIETQR_CLIENT_ID` (`""`), and `VIETQR_API_KEY` (`""`) so the user can fill in their VietQR API credentials later.
  - `GET /api/v1/customers/options/banks` fetches bank data from `config.vietqrApiUrl` (passing `x-client-id` and `x-api-key` headers when present), normalizes each bank to `{ code, shortName, name, bin, logo }`, caches the list, and falls back to built-in VietQR banks if the external request fails.
- **Quick-Search Dropdowns Everywhere (`SearchableSelect`):**
  - All 5 dropdowns in the Customers module MUST use `<SearchableSelect />` with an embedded quick-search input:
    1. Filter bar `NGÂN HÀNG` (`ariaLabel="Lọc theo ngân hàng"`, `searchPlaceholder="Tìm nhanh ngân hàng..."`)
    2. Filter bar `LOẠI` (`ariaLabel="Lọc theo loại khách hàng"`, `searchPlaceholder="Tìm nhanh loại khách hàng..."`)
    3. Modal `Loại khách hàng *` (`ariaLabel="Loại khách hàng"`, `searchPlaceholder="Tìm nhanh loại khách hàng..."`)
    4. Modal `Nhân viên Sale` (`ariaLabel="Nhân viên Sale"`, `searchPlaceholder="Tìm nhanh nhân viên Sale..."`)
    5. Modal `Ngân hàng *` (`ariaLabel="Ngân hàng"`, `searchPlaceholder="Tìm nhanh ngân hàng..."`)
- **Access & Row-Level Visibility RBAC:**
  - Page `/customers` and API `/api/v1/customers` are accessible ONLY to users where `user.role === 'BoD' || user.role === 'Sale' || user.dept === 'Sale'` (`canAccessCustomersModule(user)`). Other users (e.g. `Dev` in `IT`, `Finance`) receive `403 FORBIDDEN`.
  - **`BoD` (`user.role === 'BoD'`):** Sees all customers across the company.
  - **`Sale` (`user.role !== 'BoD'`):** Sees ONLY customers managed by them (`sales === user.id || sales === user.name`).
- **Sale Assignment Default:**
  - In `CustomerFormModal` (`mode === 'create'`), `Nhân viên Sale` defaults to `currentUser.id` and allows selecting from the active Sale employees list (`GET /api/v1/customers/options/sales`).
- **2-Tab Modal (`Thông tin KH` & `Phí - Thu phí`):**
  - Tab 1 (`Thông tin KH`): Full form matching screenshots 2 & 3. When `Loại khách hàng` is `Tổ chức` (`corporate === 'Yes'`), renders `THÔNG TIN NGƯỜI LIÊN HỆ (BẮT BUỘC CHO TỔ CHỨC)` (requiring `Họ và tên *`) and `THÔNG TIN XUẤT HOÁ ĐƠN (BẮT BUỘC CHO TỔ CHỨC)` (requiring `Mã số thuế *`).
  - Tab 2 (`Phí - Thu phí`): Visible tab button next to `Thông tin KH`; when clicked, displays a clean placeholder view (no fee content yet).

## Review Focus

1. **Non-Sale, non-BoD user (e.g. `Dev` in `IT` department) accesses `/api/v1/customers` or `/customers`:** Backend returns `403 FORBIDDEN`; Frontend Sidebar hides `Quản lý Khách hàng` and route gate renders `403 Forbidden`.
2. **Sale user `A` (`BLC-003`) tries to view or update a customer belonging to Sale user `B` (`BLC-005`):** Backend returns `404 CUSTOMER_NOT_FOUND` so Sale `A` cannot read or overwrite Sale `B`'s customer.
3. **Creating or updating a `Tổ chức` (`corporate: 'Yes'`) customer without `contactPerson.name` (`Họ và tên *`) or without `taxInfo.taxCode` (`Mã số thuế *`):** Rejected by both Frontend and Backend validation (`400 VALIDATION_ERROR`).
4. **Creating a customer with a duplicate `bankAccount` (`Số tài khoản *`):** Backend catches the conflict and returns `409 DUPLICATE_BANK_ACCOUNT` (`"Số tài khoản ngân hàng này đã tồn tại trong hệ thống"`).
5. **VietQR.io API fetch with/without `VIETQR_API_KEY` or when external network fails:** `GET /api/v1/customers/options/banks` attaches `x-client-id` and `x-api-key` headers when configured in `env.js`, parses `https://api.vietqr.io/v2/banks`, and gracefully returns the fallback VietQR bank list if the external fetch throws or times out.

---

### Task 1: Prisma Schema Update (`model Customer` — Exact 21 Columns) & VietQR Env Config

**Files:**
- Modify: `d:\blc_admin\backend\prisma\schema.prisma`
- Modify: `d:\blc_admin\backend\src\config\env.js`
- Modify: `d:\blc_admin\docker-compose.yml`

- [ ] **Step 1: Add `model Customer` (`@@map("customers")`) with exact 21 columns to `d:\blc_admin\backend\prisma\schema.prisma` and add VietQR env placeholders (`VIETQR_API_URL`, `VIETQR_CLIENT_ID`, `VIETQR_API_KEY`) to `env.js` and `docker-compose.yml`**
- [ ] **Step 2: Validate and generate Prisma Client**

Run:
```powershell
Set-Location d:\blc_admin\backend; $env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/blc_admin"; npx prisma validate; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npx prisma generate
```
Expected: `The schema at prisma\schema.prisma is valid 🚀` and `✔ Generated Prisma Client`.

---

### Task 2: Backend Customers Module (`/api/v1/customers`) & Unit/Integration Tests

**Files:**
- Create: `d:\blc_admin\backend\src\modules\customers\customers.validator.js`
- Create: `d:\blc_admin\backend\src\modules\customers\customers.service.js`
- Create: `d:\blc_admin\backend\src\modules\customers\customers.controller.js`
- Create: `d:\blc_admin\backend\src\modules\customers\customers.routes.js`
- Modify: `d:\blc_admin\backend\src\app.js`
- Test: `d:\blc_admin\backend\tests\unit\customers.test.js`

**Interfaces:**
- `canAccessCustomersModule(actor)`: returns `true` iff `actor?.role === 'BoD' || actor?.role === 'Sale' || actor?.dept === 'Sale'`.
- `buildCustomerVisibilityWhere(actor)`:
  - If `actor?.role === 'BoD'`, returns `{}`.
  - Otherwise (`Sale`), returns `{ OR: [{ sales: actor.id }, ...(actor.name ? [{ sales: actor.name }] : [])] }`.
- Endpoints mounted at `/api/v1/customers`:
  - `GET /api/v1/customers` (query: `search`, `bankName`, `corporate`, `page`, `limit`, `sortBy`, `sortOrder`) -> returns `{ items, meta: { page, limit, total, totalPages } }` where each item is enriched with `salesUser` (`{ id, name, firstName, dept, role }` if `sales` matches a user in `users`).
  - `GET /api/v1/customers/options/sales` -> returns active users in `Sale` / `BoD` (`OR: [{ role: 'Sale' }, { dept: 'Sale' }, { role: 'BoD' }]`) for the `Nhân viên Sale` dropdown.
  - `GET /api/v1/customers/options/banks` -> fetches and caches banks from `vietqr.io` (`config.vietqrApiUrl` with optional `x-client-id` and `x-api-key` headers) with built-in VietQR fallback.
  - `GET /api/v1/customers/:bankAccount` -> returns a single customer (enforcing visibility RBAC).
  - `POST /api/v1/customers` -> creates a customer (defaulting `sales` to `actor.id` if omitted, validating mandatory `contactPerson.name` and `taxInfo.taxCode` when `corporate === 'Yes'`, checking duplicate `bankAccount` -> `409 DUPLICATE_BANK_ACCOUNT`).
  - `PUT /api/v1/customers/:bankAccount` -> updates an existing customer (enforcing visibility RBAC, supporting `bankAccount` change with duplicate check, setting `updatedBy: actor.id`).

- [ ] **Step 1: Write failing unit & Supertest integration tests in `d:\blc_admin\backend\tests\unit\customers.test.js`**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement `customers.validator.js`, `customers.service.js`, `customers.controller.js`, `customers.routes.js`, and mount in `app.js`**
- [ ] **Step 4: Run full backend test suite (`npm test`) and verify 100% pass**

---

### Task 3: Frontend Customers Management Page (`/customers`), Quick-Search Dropdowns, 2-Tab Modal & Navigation

**Files:**
- Create: `d:\blc_admin\frontend\src\features\customers\constants\customerOptions.js`
- Create: `d:\blc_admin\frontend\src\features\customers\api\customersApi.js`
- Create: `d:\blc_admin\frontend\src\features\customers\components\CustomersTable.jsx`
- Create: `d:\blc_admin\frontend\src\features\customers\components\CustomerFormModal.jsx`
- Create: `d:\blc_admin\frontend\src\features\customers\pages\CustomersPage.jsx`
- Create: `d:\blc_admin\frontend\src\features\customers\pages\CustomersPage.test.jsx`
- Modify: `d:\blc_admin\frontend\src\components\shared\RoleProtectedRoute.jsx`
- Modify: `d:\blc_admin\frontend\src\app\App.jsx`
- Modify: `d:\blc_admin\frontend\src\layouts\MainLayout.jsx`

**Interfaces:**
- `canAccessCustomersPage(user)`: returns `true` iff `user?.role === 'BoD' || user?.role === 'Sale' || user?.dept === 'Sale'`.
- `RoleProtectedRoute`: support `allowedDepts = []` (permits access when user matches `allowedRoles` OR `allowedDepts`, and matches `allowedUserIds` when specified) so `<RoleProtectedRoute allowedRoles={['BoD', 'Sale']} allowedDepts={['Sale']} />` cleanly allows `BoD`, `role === 'Sale'`, and `dept === 'Sale'`.
- `CustomersPage.jsx`:
  - Header: `Quản lý Khách hàng`, subtitle `Quản lý thông tin khách hàng và theo dõi dịch vụ triển khai`, and `+ Tạo mới` button.
  - Top Filter Card: search input (`Số tài khoản, số điện thoại, tên...`), `NGÂN HÀNG` `<SearchableSelect />` (populated from VietQR banks), and `LOẠI` `<SearchableSelect />` (`Tất cả`, `Cá nhân`, `Tổ chức`).
  - `CustomersTable.jsx`: `Hiển thị [10/20/50] dòng`, `Tìm kiếm: [Số TK, SĐT, Tên...]`, 9 columns (`STT`, `VSO`, `SỐ TK`, `TÊN CHỦ TK`, `NGÂN HÀNG`, `LOẠI`, `SALE`, `TRẠNG THÁI`, `TÁC VỤ` with `<Eye />` view button and `<Pencil />` edit button), and pagination footer.
  - `CustomerFormModal.jsx`:
    - Modes: `'create'`, `'edit'`, `'view'` (read-only when opened via `<Eye />`).
    - All dropdowns (`Loại khách hàng *`, `Nhân viên Sale`, `Ngân hàng *`) use `<SearchableSelect />` with quick search.
    - 2 Tabs (`Thông tin KH` and placeholder `Phí - Thu phí`).

- [ ] **Step 1: Write failing unit & component tests in `CustomersPage.test.jsx`**
- [ ] **Step 2: Run test to verify it fails**
- [ ] **Step 3: Implement `customerOptions.js`, `customersApi.js`, `CustomersTable.jsx`, `CustomerFormModal.jsx`, `CustomersPage.jsx`, and update `RoleProtectedRoute.jsx`, `App.jsx`, `MainLayout.jsx`**
- [ ] **Step 4: Run full frontend test suite (`npm test`) and Vite build (`npm run build`)**

---

### Task 4: Docker Rebuild, Live PostgreSQL Schema Verification & Live E2E Test

**Files:**
- Verify live containers: `blc_postgres`, `blc_backend`, `blc_frontend`

- [ ] **Step 1: Rebuild Docker stack, verify 21-column `customers` table in PostgreSQL, and run live E2E tests (cleaning up 100% of test records afterward)**
