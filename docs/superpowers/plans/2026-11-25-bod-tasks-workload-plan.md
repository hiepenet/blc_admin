# BoD Tasks Page, Header Quick-Create & Off-Requests Button Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
1. Upgrade the Tasks page (`/tasks`) for `BoD` users with Department & Employee filters (`Tất cả Bộ phận`, `Tất cả nhân viên`) while preserving `+ Tạo công việc`, and display interactive `TOP 3 OVERLOADED (IT)` and `TOP 3 IDLE (IT)` workload cards exclusively for the `BoD` account with exact ID `BLC-001` (no `BLC_001` alias).
2. Add a **`Tạo mới`** quick-create button on the Top Header right next to the notification bell (`NotificationBellDropdown`) allowing users to quickly create a **Task (`Tạo công việc mới`)** or **Issue/Bug (`Báo cáo lỗi / Sự cố`)** from any screen.
3. Fix the **`Tạo yêu cầu`** button on the `Yêu cầu - Đề nghị` (`/off-requests`) page so it displays a single `<Plus />` icon + `Tạo yêu cầu` text (removing the duplicate `+` sign) and update its unit test.

**Architecture:**
- **Backend (`/api/v1/tasks`):** Extend `listTasksQuerySchema` (`tasks.validator.js`) and `listTasks` (`tasks.service.js`) to support `dept` and `assignee` query filters for `BoD` users (filtering both task items and the 5 tab counts) and to compute `meta.workloadSummary` (`{ overloaded, idle }` for active `IT` department staff based on `Assignee` `In_Progress` count and 7-day `Completed` count) strictly when `actor.role === 'BoD' && actor.id === 'BLC-001'`.
- **Frontend Tasks Page (`/tasks`):** Render the `BoD` header filters (`Tất cả Bộ phận`, `Tất cả nhân viên`), render the 2-column Top 3 Overloaded/Idle cards (`BoDWorkloadCards.jsx`) exclusively when `currentUser.role === 'BoD' && currentUser.id === 'BLC-001'` with click-to-filter by employee, and add the table top-bar `Tìm kiếm:` input matching the reference design.
- **Frontend Header Quick-Create (`HeaderQuickCreateMenu.jsx` in `MainLayout.jsx`) & Off-Requests Button (`OffRequestsPage.jsx`):** Add a `Tạo mới` dropdown button beside `NotificationBellDropdown` that opens `TaskFormModal` or `IssueFormModal` on demand (lazily loading `taskTypes` and `employees` options and broadcasting a refresh event `blc:entity-created` so active pages auto-refresh), and ensure the `Tạo yêu cầu` button in `OffRequestsPage.jsx` has no duplicate `+` character.

**Tech Stack:** Node.js (ESM), Express, Prisma ORM (PostgreSQL, zero schema changes), Zod, React 18, Vite, Tailwind CSS v3.4.17, Lucide React, Vitest, Supertest, React Testing Library.

**Spec:** Approved user requirements & reference screenshot `media_1795608375375_6b8adf62.jpg` (`2026-11-25`).

## Global Constraints

- **Strict Schema Integrity (`AGENTS.md` Section 7):** Zero changes to `schema.prisma` or PostgreSQL table definitions (`users` = 12 cols, `task_types` = 4 cols, `tasks` = 24 cols, `issues` = 14 cols, `settings_off_dates` = 6 cols, `off_requests` = 13 cols).
- **Exclusive Top 3 Visibility (Exact ID `BLC-001` Only):** `TOP 3 OVERLOADED (IT)` and `TOP 3 IDLE (IT)` data (`meta.workloadSummary`) and UI (`<BoDWorkloadCards />`) MUST only be returned/rendered when `user?.role === 'BoD' && String(user?.id || '').trim() === 'BLC-001'`. Do NOT support `BLC_001` or any other ID. Other `BoD` users and non-`BoD` roles MUST NOT receive or see the Top 3 cards.
- **Top 3 Calculation Rules (Fixed to `IT` Department & `Assignee`):**
  - Scope: Active employees in department `IT` (`dept: 'IT'`, `status: 'Active'`).
  - `inProgressCount` (`ĐANG LÀM`): count of tasks where `assignee === employee.id` and `status === 'In_Progress'`.
  - `completedLast7DaysCount` (`Hoàn thành 7 ngày: X việc`): count of tasks where `assignee === employee.id`, `status === 'Completed'`, and `updatedAt >= now - 7 days`.
  - `overloaded`: Top 3 active `IT` employees sorted by `inProgressCount DESC`, `completedLast7DaysCount DESC`, `id ASC`.
  - `idle`: Top 3 active `IT` employees sorted by `inProgressCount ASC`, `completedLast7DaysCount ASC`, `id ASC`.
- **Click-to-Filter Interaction:** Clicking an employee row in `TOP 3 OVERLOADED (IT)` or `TOP 3 IDLE (IT)` filters the tasks table below by that employee (`assignee = employee.id`, syncing the `Tất cả nhân viên` dropdown and URL query param `?assignee=<id>`); clicking the already-selected employee row toggles the filter off.
- **BoD Header Filters & Create Button:** All `BoD` users (`role === 'BoD'`) see the `Tất cả Bộ phận` and `Tất cả nhân viên` filter dropdowns in the `/tasks` header AND keep the `+ Tạo công việc` button.
- **Top Header Quick-Create Button (`Tạo mới`):** Placed immediately to the left of `NotificationBellDropdown` in `MainLayout.jsx`. Clicking it opens a dropdown with two options: `Tạo công việc mới` (opens `TaskFormModal` in create mode) and `Báo cáo lỗi / Sự cố` (opens `IssueFormModal` in create mode).
- **Off-Requests Create Button Fix:** The `Tạo yêu cầu` button in `OffRequestsPage.jsx` must render `<Plus className="w-4 h-4" aria-hidden="true" /><span>Tạo yêu cầu</span>` (no extra `+` text prefix).

## Review Focus

1. **`BoD` user with ID `BLC_001` or `BLC-009` accesses `/tasks`:** `isTopWorkloadBoDUser` returns `false`, `meta.workloadSummary` is `null`, and `<BoDWorkloadCards />` is NOT rendered (only exact ID `BLC-001` with `role === 'BoD'` sees the Top 3 cards).
2. **Non-`BoD` user (`Dev`, `Manager`, `Sale`, etc.) passes `?dept=IT&assignee=BLC-002` to `GET /api/v1/tasks`:** Backend ignores `BoD`-only `dept`/`assignee` filters and returns `meta.workloadSummary: null`.
3. **Active `IT` employee with `0` tasks in the database:** Appears in `idle` (and `overloaded` if `< 3` IT employees have tasks) with `inProgressCount: 0` and `completedLast7DaysCount: 0`.
4. **Creating a Task or Issue from the Top Header `Tạo mới` button while currently on `/tasks` or `/issues`:** Automatically notifies the active page via a custom window event (`blc:entity-created`) so the table and tab counts refresh immediately without requiring a manual page reload.
5. **Changing `Tất cả Bộ phận` when an employee from another department is selected:** Automatically clears the incompatible `assignee` selection so the filter state is never contradictory.

---

### Task 1: Backend BoD Filters (`dept`, `assignee`) & Exact `BLC-001` IT Workload Summary

**Files:**
- Modify: `d:\blc_admin\backend\src\modules\tasks\tasks.validator.js`
- Modify: `d:\blc_admin\backend\src\modules\tasks\tasks.service.js`
- Test: `d:\blc_admin\backend\tests\unit\tasks.test.js`

**Interfaces:**
- Produces in `tasks.validator.js`:
  - `TASK_DEPT_VALUES = ['IT', 'Sale', 'Finance', 'BoD']`
  - Updated `listTasksQuerySchema` accepting optional `dept` (`enum(TASK_DEPT_VALUES)`) and optional `assignee` (`string().max(20)`), preprocessing `''` and `'all'` to `undefined`.
- Produces in `tasks.service.js`:
  - `isTopWorkloadBoDUser(actor)`: returns `true` iff `actor?.role === 'BoD' && String(actor?.id || '').trim() === 'BLC-001'`.
  - `computeITWorkloadSummary(now = new Date())`: queries active `IT` users (`{ dept: 'IT', status: 'Active' }`) and their assigned tasks (`status: 'In_Progress'` or `status: 'Completed'` with `updatedAt >= now - 7d`), returning `{ overloaded: Array<WorkloadItem>, idle: Array<WorkloadItem> }`.
  - Updated `listTasks(query, actor)`: applies `dept` (`{ assigneeUser: { is: { dept } } }`) and `assignee` (`{ assignee }`) filters to `baseWhere` when `actor?.role === 'BoD'`, and includes `meta.workloadSummary` only when `isTopWorkloadBoDUser(actor)` is `true` (`null` otherwise).

- [ ] **Step 1: Write failing unit & Supertest integration tests in `d:\blc_admin\backend\tests\unit\tasks.test.js`**

Add tests covering:
- `isTopWorkloadBoDUser` returns `true` ONLY for `{ id: 'BLC-001', role: 'BoD' }`, and returns `false` for `{ id: 'BLC_001', role: 'BoD' }`, `{ id: 'BLC-005', role: 'BoD' }`, and `{ id: 'BLC-001', role: 'Dev' }`.
- `listTasksQuerySchema` parses `dept: 'IT'`, `assignee: 'BLC-002'`, and normalizes `dept: 'all'` / `assignee: ''` to `undefined`.
- `computeITWorkloadSummary` ranks active IT employees into `overloaded` (`inProgressCount DESC`, `completedLast7DaysCount DESC`, `id ASC`) and `idle` (`inProgressCount ASC`, `completedLast7DaysCount ASC`, `id ASC`), excluding non-IT users and excluding `Completed` tasks older than 7 days.
- `GET /api/v1/tasks?dept=IT&assignee=BLC-002` as `BLC-001` (`BoD`) filters by `dept` and `assignee` and returns `meta.workloadSummary: { overloaded, idle }`.
- `GET /api/v1/tasks` as another `BoD` user (`BLC-009` or `BLC_001`) or `Dev` user (`BLC-002`) returns `meta.workloadSummary: null`.

- [ ] **Step 2: Run backend test suite to verify new tests fail**

Run: `Set-Location d:\blc_admin\backend; npx vitest run tests/unit/tasks.test.js`
Expected: FAIL on missing `isTopWorkloadBoDUser` / `computeITWorkloadSummary`.

- [ ] **Step 3: Implement `dept`/`assignee` query validation and `computeITWorkloadSummary` in `tasks.validator.js` and `tasks.service.js`**

In `d:\blc_admin\backend\src\modules\tasks\tasks.validator.js`:
- Add `export const TASK_DEPT_VALUES = ['IT', 'Sale', 'Finance', 'BoD'];`
- In `listTasksQuerySchema`, add `dept` and `assignee` optional fields (treating `''` or `'all'` case-insensitively as `undefined`).

In `d:\blc_admin\backend\src\modules\tasks\tasks.service.js`:
- Implement `isTopWorkloadBoDUser(actor)` (`actor?.role === 'BoD' && extractActorId(actor) === 'BLC-001'`) and `computeITWorkloadSummary(now = new Date())`.
- Guard `prisma.user?.findMany` and `prisma.task?.findMany` safely so existing unit test mocks in `tasks.test.js` default gracefully to `[]`.
- In `listTasks`, when `actor?.role === 'BoD'`, include `deptWhere` (`dept ? { assigneeUser: { is: { dept } } } : {}`) and `assigneeWhere` (`assignee ? { assignee } : {}`) in `baseWhere`, and attach `workloadSummary` in `meta`.

- [ ] **Step 4: Run backend tests to verify 100% pass**

Run: `Set-Location d:\blc_admin\backend; npm test`
Expected: PASS (all 11 backend test suites pass).

---

### Task 2: Frontend BoD Tasks Page, Top Header Quick-Create (`Tạo mới`) & Off-Requests Button Fix

**Files:**
- Create: `d:\blc_admin\frontend\src\features\tasks\components\BoDWorkloadCards.jsx`
- Create: `d:\blc_admin\frontend\src\layouts\HeaderQuickCreateMenu.jsx`
- Modify: `d:\blc_admin\frontend\src\features\tasks\constants\taskOptions.js`
- Modify: `d:\blc_admin\frontend\src\features\tasks\components\TasksTable.jsx`
- Modify: `d:\blc_admin\frontend\src\features\tasks\pages\TasksPage.jsx`
- Modify: `d:\blc_admin\frontend\src\features\issues\pages\IssuesPage.jsx`
- Modify: `d:\blc_admin\frontend\src\layouts\MainLayout.jsx`
- Modify: `d:\blc_admin\frontend\src\features\offRequests\pages\OffRequestsPage.jsx`
- Test: `d:\blc_admin\frontend\src\features\tasks\pages\TasksPage.test.jsx`
- Test: `d:\blc_admin\frontend\src\features\offRequests\pages\OffRequestsPage.test.jsx`
- Test: `d:\blc_admin\frontend\src\pages\DashboardPage.test.jsx`

**Interfaces:**
- Produces in `taskOptions.js`:
  - `TASK_DEPT_OPTIONS = [{ value: '', label: 'Tất cả Bộ phận' }, { value: 'IT', label: 'Bộ phận IT' }, { value: 'Sale', label: 'Bộ phận Sale' }, { value: 'Finance', label: 'Bộ phận Finance' }, { value: 'BoD', label: 'Ban Giám Đốc (BoD)' }]`
  - `isTopWorkloadBoDUser(user)`: returns `true` iff `user?.role === 'BoD' && String(user?.id || '').trim() === 'BLC-001'`.
- Produces in `BoDWorkloadCards.jsx`:
  - `BoDWorkloadCards({ workloadSummary, selectedAssignee, onSelectEmployee })`: renders `TOP 3 OVERLOADED (IT)` (left card, red theme with `Flame` icon) and `TOP 3 IDLE (IT)` (right card, emerald theme with `Coffee` icon). Clicking an employee calls `onSelectEmployee(emp.id)`.
- Produces in `HeaderQuickCreateMenu.jsx`:
  - `HeaderQuickCreateMenu({ user })`: renders the `Tạo mới` button next to the notification bell in `MainLayout.jsx`. Clicking it toggles a popover menu with:
    1. `Tạo công việc mới` (`ClipboardList` icon) -> opens `TaskFormModal` (`mode="create"`).
    2. `Báo cáo lỗi / Sự cố` (`Bug` icon) -> opens `IssueFormModal` (`mode="create"`).
    Lazily fetches `getTaskTypesApi()` and `getTaskEmployeesApi()` when a modal is opened, shows a success toast on creation, and dispatches `window.dispatchEvent(new CustomEvent('blc:entity-created', { detail: { type: 'task' | 'issue' } }))` which `TasksPage` and `IssuesPage` listen to for automatic list refresh.

- [ ] **Step 1: Write failing component tests in `TasksPage.test.jsx`, `OffRequestsPage.test.jsx`, and `DashboardPage.test.jsx`**

Add/update tests verifying:
1. In `TasksPage.test.jsx`:
   - When logged in as `BoD` with exact `id: 'BLC-001'`, `TOP 3 OVERLOADED (IT)` and `TOP 3 IDLE (IT)` cards are rendered with employee names, `Hoàn thành 7 ngày: X việc`, and `ĐANG LÀM` counts, alongside `Tất cả Bộ phận`, `Tất cả nhân viên`, and `+ Tạo công việc`.
   - Clicking an employee in `TOP 3 OVERLOADED (IT)` or `TOP 3 IDLE (IT)` calls `getTasksApi` with `assignee: <clickedId>` (and clicking again clears the `assignee` filter).
   - When logged in as `BoD` with `id: 'BLC_001'` or `id: 'BLC-009'`, `Tất cả Bộ phận`, `Tất cả nhân viên`, and `+ Tạo công việc` are visible, while `TOP 3 OVERLOADED (IT)` and `TOP 3 IDLE (IT)` are NOT rendered.
   - When logged in as `Dev` (`id: 'BLC-002'`), neither the `BoD` dropdowns nor the Top 3 cards are rendered.
2. In `DashboardPage.test.jsx`:
   - Top Header renders the `Tạo mới` button next to the notification bell; clicking `Tạo mới` displays `Tạo công việc mới` and `Báo cáo lỗi / Sự cố` quick-create actions and opens the corresponding create modal.
3. In `OffRequestsPage.test.jsx`:
   - The create button on `/off-requests` has accessible name `Tạo yêu cầu` and does NOT contain a duplicate `+` character in its text (`+ Tạo yêu cầu`).

- [ ] **Step 2: Run frontend tests to verify they fail**

Run: `Set-Location d:\blc_admin\frontend; npx vitest run src/features/tasks/pages/TasksPage.test.jsx src/features/offRequests/pages/OffRequestsPage.test.jsx src/pages/DashboardPage.test.jsx`
Expected: FAIL on missing `BoDWorkloadCards` and `HeaderQuickCreateMenu`.

- [ ] **Step 3: Implement `BoDWorkloadCards.jsx`, `HeaderQuickCreateMenu.jsx`, and update `TasksPage.jsx`, `TasksTable.jsx`, `IssuesPage.jsx`, `MainLayout.jsx`, and `OffRequestsPage.jsx`**

- In `d:\blc_admin\frontend\src\features\tasks\constants\taskOptions.js`: export `TASK_DEPT_OPTIONS` and `isTopWorkloadBoDUser` (strictly `user?.role === 'BoD' && String(user?.id || '').trim() === 'BLC-001'`).
- Create `d:\blc_admin\frontend\src\features\tasks\components\BoDWorkloadCards.jsx` matching `media_1795608375375_6b8adf62.jpg`.
- Create `d:\blc_admin\frontend\src\layouts\HeaderQuickCreateMenu.jsx` and mount it right before `<NotificationBellDropdown user={user} />` in `d:\blc_admin\frontend\src\layouts\MainLayout.jsx`.
- In `TasksPage.jsx` and `IssuesPage.jsx`: listen for `blc:entity-created` on `window` to trigger `triggerRefresh()` when a task or issue is created from the Top Header.
- In `d:\blc_admin\frontend\src\features\offRequests\pages\OffRequestsPage.jsx`: verify the create button renders `<Plus className="w-4 h-4" aria-hidden="true" /><span>Tạo yêu cầu</span>` without any `+` character inside `<span>`.

- [ ] **Step 4: Run frontend test suite and production build**

Run: `Set-Location d:\blc_admin\frontend; npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm run build`
Expected: PASS (all 17 frontend test files pass + Vite build succeeds).

---

### Task 3: Docker Rebuild & Live E2E Verification

**Files:**
- Verify live containers: `blc_backend`, `blc_frontend`, `blc_postgres`

- [ ] **Step 1: Rebuild Docker stack and verify live `/api/v1/tasks` behavior**

Run `Set-Location d:\blc_admin; docker compose up -d --build` and verify against `http://localhost/api/v1/tasks`:
- `BLC-001` (`BoD`) receives `meta.workloadSummary` with `overloaded` and `idle` arrays for `IT` staff and can filter by `dept=IT` and `assignee=BLC-002`.
- `BLC-002` (`Dev`) receives `meta.workloadSummary === null`.
