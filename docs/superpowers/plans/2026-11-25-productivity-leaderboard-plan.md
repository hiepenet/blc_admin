# Bảng xếp hạng Năng suất (PPI Leaderboard — Exclusive to BLC-001) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the **Bảng xếp hạng Năng suất** (`/productivity`) feature — evaluating active non-BoD employees using the 30-day Productivity Performance Index (PPI), complete with 3 KPI summary cards, a sortable/searchable leaderboard table, an Employee PPI Detail Modal (`ProductivityDetailModal`), and navigation from the Sidebar and Dashboard's `XẾP HẠNG NĂNG SUẤT (TOP 5)` section — accessible **strictly and exclusively** to user ID `BLC-001` (`role === 'BoD' && id === 'BLC-001'`).

**Architecture:**
- **Backend (`/api/v1/productivity`):** Create a dedicated `productivity` module (`productivity.service.js`, `productivity.controller.js`, `productivity.routes.js`) mounted at `/api/v1/productivity` in `app.js`. Enforce `isTopWorkloadBoDUser(req.user)` (`role === 'BoD' && id === 'BLC-001'`), returning `403 FORBIDDEN` for all other accounts. Aggregate active non-`BoD` employees (`status: 'Active'`, `role: { not: 'BoD' }`), their assigned non-`Draft` tasks (`tasks`), and their approved leave requests in the last 30 days (`off_requests` + `settings_off_dates`) to compute each employee's `ppiScore`, `completionRate`, `offDays`, task statistics (`stats`), and PPI component breakdown (`breakdown`), plus top-level summary metrics (`topPerformer`, `averagePpi`, `averageCompletionRate`, `totalEvaluatedTasks`).
- **Frontend (`/productivity`):** Add `ProductivityPage.jsx`, `ProductivityTable.jsx`, `ProductivityDetailModal.jsx`, and `productivityApi.js` under `frontend/src/features/productivity/`. Guard `/productivity` in `App.jsx` via `RoleProtectedRoute` extended with `allowedUserIds={['BLC-001']}`, show the Sidebar link `Bảng xếp hạng Năng suất` in `MainLayout.jsx` only when `isTopWorkloadBoDUser(user)` is `true`, and link Dashboard's `TopPerformersSection.jsx` to `/productivity`.

**Tech Stack:** Node.js (ESM), Express, Prisma ORM (PostgreSQL, zero schema changes), React 18, Vite, Tailwind CSS v3.4.17, Lucide React, Vitest, Supertest, React Testing Library.

**Spec:** Approved user requirements & reference screenshot `media_1795611460105_af19a9cf.jpg` (`2026-11-25`).

## Global Constraints

- **Strict Schema Integrity (`AGENTS.md` Section 7):** Zero changes to `schema.prisma` or PostgreSQL tables (`users` = 12 cols, `task_types` = 4 cols, `tasks` = 24 cols, `issues` = 14 cols, `settings_off_dates` = 6 cols, `off_requests` = 13 cols).
- **Exclusive `BLC-001` Access Gate:**
  - Backend `GET /api/v1/productivity` MUST verify `isTopWorkloadBoDUser(req.user)` (`req.user?.role === 'BoD' && String(req.user?.id || '').trim() === 'BLC-001'`). Any other user (including other `BoD` accounts like `BLC-009` or `BLC_001`, `Manager`, `Dev`, `Sale`) MUST receive `403 FORBIDDEN`.
  - Frontend Sidebar link `/productivity` (`Bảng xếp hạng Năng suất`) in `MainLayout.jsx` MUST only render when `isTopWorkloadBoDUser(user)` is `true`.
  - Frontend Route `/productivity` in `App.jsx` MUST use `<RoleProtectedRoute allowedRoles={['BoD']} allowedUserIds={['BLC-001']} />` so direct URL navigation by any non-`BLC-001` user renders the `403 Forbidden` screen.
- **Evaluated Employees Scope:**
  - All active employees (`status: 'Active'`) with `role !== 'BoD'` (`Manager`, `Dev`, `Sale`, `Finance`, etc.).
- **PPI Score Formula (`computeEmployeePpi`, 30-day window):**
  - Priority base weights: `Low = 10`, `Medium = 20`, `High = 35`, `Urgent = 50`.
  - Window: `windowStart = now - 30 days`. Tasks updated or created within the last 30 days carry activity multiplier `1.0`; older completed tasks carry `0.25` historical weight so cumulative productivity reflects both 30-day momentum and total deliverables.
  - `completedPoints`: sum over `Completed` tasks of `(priorityWeight + min(20, (duration || 0) * 0.5)) * activityMultiplier`.
  - `inProgressPoints`: sum over `In_Progress` tasks of `(priorityWeight * (progress / 100) * 0.6)`.
  - `onTimeBonus`: for `Completed` tasks in the 30-day window, `+10` if completed on/before `deadline` (or no `deadline`), `-5` if completed after `deadline`.
  - `aiBonus`: sum over non-Draft tasks of `max(0, Number(aiSmartScores) || 0) * 0.2 * activityMultiplier`.
  - `overduePenalty`: for unfinished (`To_Do` / `In_Progress`) tasks with `deadline < todayYmd`, `15` pts per overdue `In_Progress` task + `10` pts per overdue `To_Do` task.
  - `offDays` & `leavePenalty`: total effective approved leave days (`status === 'Approved'`) falling within `[windowStartYmd, todayYmd]` (excluding weekends and `Settings_Off_Dates` holidays); `leavePenalty = offDays * 5`.
  - `ppiScore = Math.max(0, Number((completedPoints + inProgressPoints + onTimeBonus + aiBonus - overduePenalty - leavePenalty).toFixed(2)))`.
- **Ranking & Tie-Breaking:**
  - Sorted by `ppiScore DESC`, then `completionRate DESC`, then `stats.completedTasks DESC`, then `userId ASC`, assigning `rank: 1, 2, 3, ...`.

## Review Focus

1. **Another `BoD` user (`id: 'BLC-009', role: 'BoD'`) or `Dev` user (`id: 'BLC-002'`) requests `GET /api/v1/productivity` or navigates to `/productivity`:** Backend returns `403 FORBIDDEN`; Frontend `RoleProtectedRoute` renders `403 Forbidden` (`Không có quyền truy cập`) and Sidebar does not show `Bảng xếp hạng Năng suất`.
2. **Active employee with `0` assigned tasks and `0` leave days:** Appears in the leaderboard with `ppiScore: 0`, `completionRate: 0`, `offDays: 0`, and never produces `NaN` or division-by-zero in `averagePpi` or `averageCompletionRate`.
3. **`Draft` tasks assigned to an employee:** Strictly excluded from `totalTasks`, `completionRate`, `totalEvaluatedTasks`, and `ppiScore`.
4. **Approved multi-day leave request that partially overlaps the 30-day window and includes a weekend/holiday:** Only working days inside `[windowStartYmd, todayYmd]` are counted toward `offDays` (`NGÀY NGHỈ`).
5. **Clicking the `CHI TIẾT` button on any employee row in `ProductivityTable`:** Opens `ProductivityDetailModal` showing full task counts, leave days, and PPI component breakdown, with a button that navigates to `/tasks?assignee=<userId>`.

---

### Task 1: Backend Productivity Leaderboard API (`/api/v1/productivity`)

**Files:**
- Create: `d:\blc_admin\backend\src\modules\productivity\productivity.service.js`
- Create: `d:\blc_admin\backend\src\modules\productivity\productivity.controller.js`
- Create: `d:\blc_admin\backend\src\modules\productivity\productivity.routes.js`
- Modify: `d:\blc_admin\backend\src\app.js`
- Test: `d:\blc_admin\backend\tests\unit\productivity.test.js`

**Interfaces:**
- Produces in `productivity.service.js`:
  - `PRIORITY_PPI_WEIGHTS = { Low: 10, Medium: 20, High: 35, Urgent: 50 }`
  - `computeEmployeeLeaveDaysInWindow(userId, approvedRequests, holidays, startYmd, endYmd)`
  - `computeEmployeePpiRecord(user, userTasks, offDays, now = new Date())`
  - `getProductivityLeaderboard(actor, { dept, search } = {}, now = new Date())`:
    - Throws `new AppError('Chỉ tài khoản BLC-001 mới có quyền truy cập Bảng xếp hạng Năng suất', 403, 'FORBIDDEN')` if `!isTopWorkloadBoDUser(actor)`.
    - Returns:
      ```js
      {
        summary: {
          topPerformer: { userId, name, dept, ppiScore } | null,
          averagePpi: number,
          averageCompletionRate: number,
          totalEvaluatedTasks: number,
          windowDays: 30,
        },
        items: Array<{
          rank: number,
          userId: string,
          name: string,
          firstName: string | null,
          dept: string,
          role: string,
          ppiScore: number,
          completionRate: number,
          offDays: number,
          stats: {
            totalTasks: number,
            completedTasks: number,
            completedLast30Days: number,
            inProgressTasks: number,
            todoTasks: number,
            overdueTasks: number,
            onTimeCompletedTasks: number,
          },
          breakdown: {
            completedPoints: number,
            inProgressPoints: number,
            onTimeBonus: number,
            aiBonus: number,
            overduePenalty: number,
            leavePenalty: number,
          },
        }>
      }
      ```
- Endpoint mounted in `app.js`:
  - `GET /api/v1/productivity` (optional query params: `dept`, `search`)

- [ ] **Step 1: Write failing unit & Supertest integration tests in `d:\blc_admin\backend\tests\unit\productivity.test.js`**

Test cases:
- `GET /api/v1/productivity` returns `401` when unauthenticated, `403 FORBIDDEN` for `BLC-002` (`Dev`), `403 FORBIDDEN` for `BLC-009` (`BoD`), and `403 FORBIDDEN` for `BLC_001` (`BoD`).
- `GET /api/v1/productivity` returns `200 OK` for `BLC-001` (`BoD`), excluding `BoD` users from the ranked employee rows, excluding `Draft` tasks, accurately computing `ppiScore`, `completionRate`, `offDays` (clamped to the 30-day window and excluding weekends/holidays), `summary.topPerformer`, `summary.averagePpi`, `summary.averageCompletionRate`, and `summary.totalEvaluatedTasks`.
- Employee with `0` tasks and `0` leave days returns `ppiScore: 0`, `completionRate: 0`, `offDays: 0` without `NaN`.
- Supports filtering by `?dept=IT` and `?search=...`.

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location d:\blc_admin\backend; npx vitest run tests/unit/productivity.test.js`
Expected: FAIL (`Cannot find module '../../src/modules/productivity/productivity.service.js'`).

- [ ] **Step 3: Implement `productivity.service.js`, `productivity.controller.js`, `productivity.routes.js`, and mount in `app.js`**

Implement the service, controller, and route with `authenticate` and `requireActiveUser`, and mount `app.use('/api/v1/productivity', productivityRoutes)` in `d:\blc_admin\backend\src\app.js`.

- [ ] **Step 4: Run full backend test suite**

Run: `Set-Location d:\blc_admin\backend; npm test`
Expected: PASS (all 12 backend test files pass 100%).

---

### Task 2: Frontend Productivity Leaderboard Page (`/productivity`), Detail Modal, Route Gate & Dashboard Link

**Files:**
- Create: `d:\blc_admin\frontend\src\features\productivity\api\productivityApi.js`
- Create: `d:\blc_admin\frontend\src\features\productivity\components\ProductivityTable.jsx`
- Create: `d:\blc_admin\frontend\src\features\productivity\components\ProductivityDetailModal.jsx`
- Create: `d:\blc_admin\frontend\src\features\productivity\pages\ProductivityPage.jsx`
- Create: `d:\blc_admin\frontend\src\features\productivity\pages\ProductivityPage.test.jsx`
- Modify: `d:\blc_admin\frontend\src\components\shared\RoleProtectedRoute.jsx`
- Modify: `d:\blc_admin\frontend\src\app\App.jsx`
- Modify: `d:\blc_admin\frontend\src\layouts\MainLayout.jsx`
- Modify: `d:\blc_admin\frontend\src\features\dashboard\components\TopPerformersSection.jsx`
- Test: `d:\blc_admin\frontend\src\components\shared\RoleProtectedRoute.test.jsx`

**Interfaces:**
- `RoleProtectedRoute({ allowedRoles = [], allowedUserIds = [] })`:
  - Checks `allowedRoles.includes(user?.role)` AND (if `Array.isArray(allowedUserIds) && allowedUserIds.length > 0`) `allowedUserIds.includes(String(user?.id || '').trim())`. If either check fails, renders the `403 Forbidden` (`Không có quyền truy cập`) screen.
- `getProductivityLeaderboardApi(params = {})`: calls `GET /api/v1/productivity`.
- `ProductivityPage`: renders the header (`Bảng xếp hạng Năng suất` + `Làm mới` button), 3 KPI cards (`TOP NĂNG SUẤT` blue gradient card, `HIỆU SUẤT TRUNG BÌNH`, `TỈ LỆ HOÀN THÀNH TB`), `ProductivityTable` (with `Tìm kiếm nhân sự...`, `Tất cả bộ phận`, `Show 10/20/50 entries`, `Tìm nhanh:`, 6 sortable columns with gold/silver/bronze rank badges, blue PPI score pills, completion progress bars, leave days, and `CHI TIẾT` action button), and `ProductivityDetailModal`.
- `TopPerformersSection`: adds a `"Xem bảng xếp hạng PPI"` link to `/productivity` and makes performer cards link to `/productivity`.

- [ ] **Step 1: Write failing frontend unit & component tests in `ProductivityPage.test.jsx` and `RoleProtectedRoute.test.jsx`**

Test cases:
1. `RoleProtectedRoute` with `allowedRoles={['BoD']} allowedUserIds={['BLC-001']}` allows `BLC-001` (`BoD`) and blocks `BLC-009` (`BoD`), `BLC_001` (`BoD`), and `BLC-002` (`Dev`) with `403 Forbidden`.
2. `MainLayout` renders the `Bảng xếp hạng Năng suất` (`/productivity`) sidebar link only for `BLC-001` (`BoD`) and hides it for `BLC-009` (`BoD`) and `BLC-002` (`Dev`).
3. `ProductivityPage` renders the 3 KPI summary cards (`TOP NĂNG SUẤT`, `HIỆU SUẤT TRUNG BÌNH`, `TỈ LỆ HOÀN THÀNH TB`), filters by search input, quick search, and department dropdown, sorts columns, and opens `ProductivityDetailModal` when clicking a row's `CHI TIẾT` button (with navigation to `/tasks?assignee=<userId>`).

- [ ] **Step 2: Run frontend tests to verify they fail**

Run: `Set-Location d:\blc_admin\frontend; npx vitest run src/features/productivity/pages/ProductivityPage.test.jsx src/components/shared/RoleProtectedRoute.test.jsx`
Expected: FAIL.

- [ ] **Step 3: Implement `RoleProtectedRoute`, `App.jsx`, `MainLayout.jsx`, `TopPerformersSection.jsx`, and `frontend/src/features/productivity/*`**

Implement all files following Tailwind CSS v3.4.17 and Lucide React icon conventions.

- [ ] **Step 4: Run full frontend test suite and production Vite build**

Run: `Set-Location d:\blc_admin\frontend; npm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm run build`
Expected: PASS (all 18 frontend test files pass + Vite build succeeds).

---

### Task 3: Docker Rebuild & Live E2E Verification

**Files:**
- Verify live containers: `blc_backend`, `blc_frontend`, `blc_postgres`

- [ ] **Step 1: Rebuild Docker stack and verify live `/api/v1/productivity` E2E**

Run `Set-Location d:\blc_admin; docker compose up -d --build` and verify:
- `GET /api/v1/productivity` as `BLC-001` (`BoD`) returns `200 OK` with live `summary` and ranked `items`.
- `GET /api/v1/productivity` as `BLC-002` (`Dev`) or `BLC-009` (`BoD`) returns `403 FORBIDDEN`.
