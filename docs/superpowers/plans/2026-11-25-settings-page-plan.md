# System Settings Page (`/settings`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the System Settings page (`/settings` — `Cài đặt hệ thống`) matching the reference screenshot, where all roles see a strictly read-only `Thông tin cá nhân` section and only `BoD` users additionally see the `Quản trị & Hệ thống` section with 6 management cards.

**Architecture:** Frontend-only feature built under `frontend/src/features/settings/pages/SettingsPage.jsx` consuming authenticated user data from `useAuth()` (`GET /api/v1/auth/me`, which already returns `id`, `name`, `firstName`, `email`, `phone`, `dept`, `role`, `status`) and reusing `HolidaySettingsModal` (`settings_off_dates` API) for holiday configuration. Protected by `<ProtectedRoute />` inside `<MainLayout />` so all authenticated roles can access `/settings`, with strict component-level RBAC (`user?.role === 'BoD'`) gating the `Quản trị & Hệ thống` section.

**Tech Stack:** React 18, React Router v6, Tailwind CSS, Lucide React, Sonner Toast, Vitest + React Testing Library.

---

## Global Constraints

1. **Zero Database Schema Changes:** Do not alter `backend/prisma/schema.prisma` or any of the 7 existing PostgreSQL tables (`users`=12, `task_types`=4, `tasks`=24, `issues`=14, `settings_off_dates`=6, `off_requests`=13, `customers`=21).
2. **Read-Only Personal Information (`Thông tin cá nhân`):**
   - Visible to **all authenticated roles** (`BoD`, `Manager`, `Sale`, `Finance`, `Dev`, `IT_Support`, etc.).
   - Displays 4 read-only fields in a 2×2 grid (`disabled` / `readOnly`, no edit/submit action):
     - `HỌ VÀ TÊN`: `user?.name || ''`
     - `VAI TRÒ`: `getRoleLabel(user?.role) || user?.role || ''`
     - `EMAIL`: `user?.email || ''`
     - `SỐ ĐIỆN THOẠI`: `user?.phone || ''`
3. **BoD-Exclusive Administration Section (`Quản trị & Hệ thống`):**
   - Rendered **strictly when `user?.role === 'BoD'`**. Non-`BoD` roles must never see this heading or any of its 6 cards in the DOM.
   - Displays 6 cards in a 2-column grid matching the exact colors, icons, titles, action labels, and click behaviors confirmed by the user:
     1. `Nhân sự` — Emerald card, `<Users />` icon, action label `CHI TIẾT` → navigates to `/users` (`Quản lý Nhân viên`)
     2. `Data Thu phí` — Blue card, `<Database />` icon, action label `KIỂM TRA` → shows `toast.info('Tính năng đang được phát triển.')`
     3. `Danh mục Doanh thu` — Amber card, `<Calculator />` icon, action label `CHI TIẾT` → shows `toast.info('Tính năng đang được phát triển.')`
     4. `Danh mục Chi phí` — Rose card, `<Receipt />` / `<DollarSign />` icon, action label `CHI TIẾT` → shows `toast.info('Tính năng đang được phát triển.')`
     5. `Thiết bị điểm danh` — Purple card, `<Smartphone />` icon, action label `CHI TIẾT` → shows `toast.info('Tính năng đang được phát triển.')`
     6. `Ngày nghỉ` — Orange card, `<CalendarOff />` icon, action label `CHI TIẾT` → fetches `settings_off_dates` and opens `HolidaySettingsModal` (`Cấu hình lịch nghỉ lễ`)
4. **Sidebar Navigation & Page Footer:**
   - Adds item #8 `Cài đặt` (`/settings`, `<Settings />` icon) at the bottom of the left Sidebar (`MainLayout.jsx`) after `7. Yêu cầu - Đề nghị`, visible to all authenticated roles.
   - Displays `CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026` centered at the bottom of the page.

## Review Focus

1. **Non-BoD Role Isolation:** Verify that `Dev`, `Sale`, `Finance`, `IT_Support`, and `Manager` roles render `Thông tin cá nhân` with read-only inputs and zero elements from `Quản trị & Hệ thống`.
2. **Read-Only Enforcement on Personal Info:** Verify all 4 fields (`HỌ VÀ TÊN`, `VAI TRÒ`, `EMAIL`, `SỐ ĐIỆN THOẠI`) have `readOnly` / `disabled` attributes and cannot be mutated by user input.
3. **Missing Optional Phone Number:** When `user.phone` is `null` or `""`, the `SỐ ĐIỆN THOẠI` field renders cleanly as empty without `"null"` or `"undefined"`.
4. **Card Action Routing & Placeholders:** Verify `Nhân sự` navigates to `/users`, `Ngày nghỉ` opens `HolidaySettingsModal` (or navigates per user confirmation), and unimplemented cards show a clear info toast `"Tính năng đang được phát triển."`.

---

### Task 1: Settings Page Component (`SettingsPage.jsx`)

**Files:**
- Create: `frontend/src/features/settings/pages/SettingsPage.jsx`
- Test: `frontend/src/features/settings/pages/SettingsPage.test.jsx`

**Interfaces:**
- Consumes:
  - `useAuth()` from `frontend/src/app/AuthContext.jsx`
  - `getRoleLabel(role)` from `frontend/src/features/users/constants/userOptions.js`
  - `HolidaySettingsModal` from `frontend/src/features/offRequests/components/HolidaySettingsModal.jsx`
  - `getHolidaysApi`, `createHolidayApi`, `deleteHolidayApi` from `frontend/src/features/offRequests/api/offRequestsApi.js`
- Produces:
  - `export default function SettingsPage()`

- [ ] **Step 1: Write failing unit tests in `frontend/src/features/settings/pages/SettingsPage.test.jsx`**
  - Test 1: Renders `Cài đặt hệ thống` header, 4 read-only `Thông tin cá nhân` fields (`HỌ VÀ TÊN`, `VAI TRÒ`, `EMAIL`, `SỐ ĐIỆN THOẠI`), and hides `Quản trị & Hệ thống` for non-`BoD` roles (`Dev`, `Sale`, `Finance`, `Manager`, `IT_Support`).
  - Test 2: Renders `Quản trị & Hệ thống` with all 6 cards (`Nhân sự`, `Data Thu phí`, `Danh mục Doanh thu`, `Danh mục Chi phí`, `Thiết bị điểm danh`, `Ngày nghỉ`) when `user.role === 'BoD'`.
  - Test 3: Clicking `Nhân sự` navigates to `/users`, clicking `Ngày nghỉ` opens `HolidaySettingsModal`, and clicking placeholder cards triggers `toast.info`.

- [ ] **Step 2: Run test to verify RED**
  - Run: `npx vitest run src/features/settings/pages/SettingsPage.test.jsx`

- [ ] **Step 3: Implement `frontend/src/features/settings/pages/SettingsPage.jsx`**
  - Match the exact layout, typography, rounded cards, pastel backgrounds, icon badges, and footer (`CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026`) shown in the screenshot.

- [ ] **Step 4: Run test to verify GREEN**
  - Run: `npx vitest run src/features/settings/pages/SettingsPage.test.jsx`

---

### Task 2: Routing, Navigation & Breadcrumb Integration (`App.jsx`, `MainLayout.jsx`, `UserMenuDropdown.jsx`)

**Files:**
- Modify: `frontend/src/app/App.jsx`
- Modify: `frontend/src/layouts/MainLayout.jsx`
- Modify: `frontend/src/features/auth/components/UserMenuDropdown.jsx`
- Test: `frontend/src/pages/DashboardPage.test.jsx`

**Interfaces:**
- Consumes: `SettingsPage` from `frontend/src/features/settings/pages/SettingsPage.jsx`
- Produces:
  - Route `<Route path="/settings" element={<SettingsPage />} />` inside `<ProtectedRoute />` & `<MainLayout />`
  - Header breadcrumb title `'Cài đặt hệ thống'` for `/settings` in `getPageTitleForPath()`
  - Navigation link to `/settings` (Sidebar / UserMenuDropdown per user choice)

- [ ] **Step 1: Update tests in `frontend/src/pages/DashboardPage.test.jsx`**
- [ ] **Step 2: Add `/settings` route in `App.jsx` and breadcrumb/navigation in `MainLayout.jsx`**
- [ ] **Step 3: Run full frontend test suite & rebuild `blc_frontend` Docker container**
  - Run: `npm test && docker compose up -d --build frontend`
