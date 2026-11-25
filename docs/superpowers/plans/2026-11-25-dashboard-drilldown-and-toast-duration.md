# Dashboard Drill-Down Filtering, Contextual Header, Real Notification Bell & Toast Duration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (chạy song song Backend & Frontend subagents theo quy tắc `AGENTS.md`) để triển khai kế hoạch này trên nhánh `feat/dashboard`. Các bước dùng cú pháp checkbox (`- [ ]`) để theo dõi.

**Goal:** Hoàn thiện 4 hạng mục nâng cấp UX & nghiệp vụ trên nhánh `feat/dashboard` (không thay đổi schema DB):
1. **Drill-down 4 thẻ KPI trên Dashboard:** Click vào từng thẻ chuyển sang `/issues` hoặc `/tasks` và lọc đúng danh sách tương ứng (`Lỗi chưa xử lý`, `Task đang làm`, `Độ ưu tiên cao`, `Đã hoàn thành`).
2. **Drill-down 8+ thẻ `THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN`:** Click vào thẻ hạng mục chuyển sang `/tasks?type=<typeId>` và lọc đúng các công việc thuộc hạng mục đó.
3. **Tối ưu thanh Top Header (Phương án 2) & Chuông thông báo THẬT (`NotificationBellDropdown`):**
   - **Giữ nguyên cụm Thông tin người dùng (`UserMenuDropdown`: Tên người dùng, Role, và Icon Avatar chữ cái đầu — bấm vào mở `Đổi mật khẩu` & `Đăng xuất`) ở góc phải thanh Header** (đồng thời giữ nguyên thẻ User + Role + nút `Đăng xuất` màu đỏ ở đáy Sidebar).
   - Bỏ ô tìm kiếm giả trên Header; bên trái hiển thị **Breadcrumb / Tên trang hiện tại + Thứ, Ngày tháng Việt Nam (UTC+7)**.
   - Bên phải Header (ngay bên trái cụm Tên người dùng + Role + Icon Avatar) trang bị **Chuông thông báo thật** lấy dữ liệu trực tiếp từ Backend (`GET /api/v1/dashboard/notifications`) cá nhân hóa theo người dùng đang đăng nhập:
     - **Cần phê duyệt (`pending_approval`):** Các task `To_Do` (`accepted = false`) mà user là `BoD` hoặc `Supervisor`.
     - **Bug / Issue liên quan chưa xử lý (`issue_unresolved`):** Các issue `Open` / `In_Progress` / `Review` mà user là `Assignee`, `Supervisor`, `Reporter`, `Collaborators` (hoặc lỗi `High`/`Critical` cho `BoD`).
     - **Task gấp / sắp đến hạn (`task_urgent`):** Các task `In_Progress` liên quan tới user có độ ưu tiên `High`/`Urgent` hoặc hạn hoàn thành trong vòng 2 ngày tới (`UTC+7`).
     - **Task liên quan đang thực hiện (`task_active`):** Các task `In_Progress` (hoặc `To_Do` chờ duyệt) mà user là `Assignee`, `Supervisor`, `Collaborators`.
   - Hỗ trợ badge số lượng chưa đọc thực tế (khi = 0 thì ẩn badge), lọc nhanh theo nhóm trong popup (`Tất cả`, `Cần duyệt`, `Công việc`, `Bug / Sự cố`), đánh dấu đã đọc từng mục / tất cả (lưu key `<id>:<updatedAt>` theo `user.id` trong `localStorage`, khi task/issue có cập nhật mới tự sáng lại), và click vào thông báo nhảy thẳng tới trang/bộ lọc tương ứng.
4. **Chuẩn hóa thời lượng Toast (`sonner`):** Thành công (`toast.success`) = **`1000ms` (`1s`)**, Thất bại (`toast.error`) = **`2000ms` (`2s`)** trên toàn hệ thống.

**Architecture:**
- **Database:** **Không thay đổi `backend/prisma/schema.prisma`** (0 migration).
- **Backend (`backend/src/modules/issues/`, `tasks/`, `dashboard/`):**
  1. `GET /api/v1/issues`: hỗ trợ `statusGroup=unresolved` (`status IN ('Open', 'In_Progress', 'Review')`).
  2. `GET /api/v1/tasks`: hỗ trợ `type=<typeId>` và `priorityGroup=high` (`priority IN ('High', 'Urgent')`), áp dụng đồng bộ vào cả danh sách `items`, `total` và `computeTaskCounts` (5 tab).
  3. `GET /api/v1/dashboard/notifications`: truy vấn song song (`Promise.all`, không N+1, có giới hạn `take: 25`, tôn trọng `buildVisibleTaskWhere(actor)`) để trả danh sách thông báo cá nhân hóa theo `req.user`.
- **Frontend (`Dashboard`, `IssuesPage`, `TasksPage`, `MainLayout`, `NotificationBellDropdown`, `App.jsx`):**
  1. Đồng bộ 2 chiều bộ lọc với URL `useSearchParams()` trên `/issues` và `/tasks` kèm thanh chip **`Đang lọc:`** và nút **`Xóa bộ lọc`**.
  2. Thay ô tìm kiếm giả trên `MainLayout.jsx` bằng Header ngữ cảnh + `NotificationBellDropdown.jsx`.
  3. Bọc `toast.success` (`1000ms`) và `toast.error` (`2000ms`) qua `configureToastDurations()` tại `App.jsx`.

**Tech Stack:** Node.js + ExpressJS, Prisma 6, Zod, React 18, React Router v6 (`useSearchParams`, `useLocation`, `useNavigate`), Tailwind CSS v3.4.17, Lucide React, Sonner, Vitest, Supertest, React Testing Library.

---

## Global Constraints

1. **Strict Schema Integrity:** Giữ nguyên tuyệt đối `backend/prisma/schema.prisma`.
2. **Exact Filter Matching Between Dashboard and Target Pages:**
   - Click **`Lỗi chưa xử lý`** trên Dashboard → `/issues?statusGroup=unresolved` → lọc `issues` có `status IN ('Open', 'In_Progress', 'Review')`.
   - Click **`Task đang làm`** trên Dashboard → `/tasks?tab=inProgress` → kích hoạt tab `Đang làm` (`status = 'In_Progress'`).
   - Click **`Độ ưu tiên cao`** trên Dashboard → `/tasks?priorityGroup=high` → lọc `tasks` có `priority IN ('High', 'Urgent')`.
   - Click **`Đã hoàn thành`** trên Dashboard → `/tasks?tab=completed` → kích hoạt tab `Hoàn thành` (`status = 'Completed'`).
   - Click **Thẻ dự án bất kỳ** trong `THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN` → `/tasks?type=<encodeURIComponent(project.typeId)>` → lọc `tasks` có `type = project.typeId`.
3. **Real Notification Bell Contract (`GET /api/v1/dashboard/notifications`):**
   - Mỗi item trả về gồm:
     ```json
     {
       "id": "pending_approval:TSK202611250018N25",
       "category": "pending_approval",
       "entityType": "task",
       "entityId": "TSK202611250018N25",
       "title": "Thêm xử lý gửi call back...",
       "subtitle": "Chờ bạn phê duyệt • Tạo bởi: Duy Anh",
       "badgeLabel": "Cần duyệt",
       "severity": "high",
       "targetPath": "/",
       "timestamp": "2026-11-24T17:18:00.000Z"
     }
     ```
   - 4 nhóm `category`:
     1. `'pending_approval'`: task `To_Do` (`accepted = false`) mà `actor.role === 'BoD'` hoặc `task.supervisor === actor.id` → `targetPath: '/'` (hoặc `/tasks?tab=pending`).
     2. `'issue_unresolved'`: issue `Open` / `In_Progress` / `Review` mà `actor` liên quan (`assignee`, `supervisor`, `reporter`, `collaborators`, hoặc `BoD` với lỗi `High`/`Critical`) → `targetPath: '/issues?statusGroup=unresolved&mine=true'` (hoặc `/issues?statusGroup=unresolved` cho `BoD`).
     3. `'task_urgent'`: task `In_Progress` liên quan tới `actor` có `priority IN ('High', 'Urgent')` hoặc `deadline <= hôm nay + 2 ngày` (UTC+7) → `targetPath: '/tasks?tab=urgentDue&mine=true'`.
     4. `'task_active'`: các task `In_Progress` (hoặc `To_Do` của mình đang chờ duyệt) liên quan tới `actor` còn lại → `targetPath: '/tasks?tab=inProgress&mine=true'` (hoặc `/tasks?tab=pending&mine=true`).
4. **Toast Durations:**
   - Thành công (`toast.success`): **`1000ms` (`1s`)**.
   - Thất bại (`toast.error`): **`2000ms` (`2s`)**.
5. **No Auto-Commit / No Auto-Merge:** Chỉ commit hoặc merge khi người dùng yêu cầu.

---

## Review Focus (5 Edge Cases Pinned by Tests)

1. **Khớp tuyệt đối số lượng giữa Dashboard và trang đích:** Click `Lỗi chưa xử lý`, `Độ ưu tiên cao`, hoặc thẻ dự án P1 phải lọc ra đúng danh sách khớp số đếm trên Dashboard (vẫn tôn trọng `buildVisibleTaskWhere(actor)` để không lộ bản nháp của người khác) -> *Pinned in Task 1 & Task 2*.
2. **Mã hạng mục có ký tự đặc biệt (`DevOps - CI/CD`, `Core_1.0`, `Zalo Mini App`):** Dùng `encodeURIComponent(project.typeId)` khi tạo URL và giải mã qua `searchParams.get('type')` -> *Pinned in Task 1 & Task 2*.
3. **Thông báo chuông phân quyền đúng đối tượng & không lộ `Draft`:** `Dev` không phải `Supervisor` không nhận thông báo `pending_approval` của người khác; bản nháp `Draft` không bao giờ sinh thông báo cho người ngoài -> *Pinned in Task 1 (`dashboard.test.js`)*.
4. **Đánh dấu đã đọc & chuyển trang từ Chuông thông báo:** Khi có thông báo chưa đọc thì hiện badge số lượng; khi bấm `Đánh dấu đã đọc` hoặc hết thông báo thì ẩn chấm xanh/đỏ trên chuông; bấm vào 1 thông báo sẽ điều hướng tới đúng `targetPath` và đóng dropdown -> *Pinned in Task 2*.
5. **Thời lượng Toast `1000ms` (success) vs `2000ms` (error):** Gọi `toast.success('...')` tự động đính kèm `duration: 1000` và `toast.error('...')` tự động đính kèm `duration: 2000` -> *Pinned in Task 2*.

---

## File Structure Map

### Backend (Modified)
- Modify: `backend/src/modules/issues/issues.validator.js` — Thêm `'unresolved'` vào `ISSUE_STATUS_GROUP_VALUES`.
- Modify: `backend/src/modules/issues/issues.service.js` — Xử lý `case 'unresolved'` trong `buildStatusGroupWhere` (`{ status: { in: ['Open', 'In_Progress', 'Review'] } }`).
- Modify: `backend/tests/unit/issues.test.js` — Thêm test `GET /api/v1/issues?statusGroup=unresolved`.
- Modify: `backend/src/modules/tasks/tasks.validator.js` — Thêm `TASK_PRIORITY_GROUP_VALUES = ['all', 'high']`, trường `type` (optional trimmed string `max(50)`, bỏ qua `'all'`) và `priorityGroup` (`default('all')`) vào `listTasksQuerySchema`.
- Modify: `backend/src/modules/tasks/tasks.service.js` — Bổ sung `type` và `priorityGroup` vào `listTasks` (áp dụng vào `baseWhere` cho cả `findMany`, `count`, và `computeTaskCounts`).
- Modify: `backend/tests/unit/tasks.test.js` — Thêm test `GET /api/v1/tasks?type=DEV`, `GET /api/v1/tasks?type=DevOps%20-%20CI%2FCD`, và `GET /api/v1/tasks?priorityGroup=high`.
- Modify: `backend/src/modules/dashboard/dashboard.service.js` — Thêm `getUserNotifications(actor, now)` gom 4 nhóm thông báo liên quan tới `actor` (tối đa 25 mục, sắp xếp theo mức độ ưu tiên & thời gian mới nhất).
- Modify: `backend/src/modules/dashboard/dashboard.controller.js` & `dashboard.routes.js` — Thêm endpoint `GET /api/v1/dashboard/notifications`.
- Modify: `backend/tests/unit/dashboard.test.js` — Thêm unit & route tests cho `GET /api/v1/dashboard/notifications` (cho cả `BoD` và `Dev`).

### Frontend (Modified & Created)
- Create: `frontend/src/utils/toastConfig.js` — Hàm `configureToastDurations()` bọc `toast.success` (`duration: 1000`) và `toast.error` (`duration: 2000`) kèm hằng số `TOAST_SUCCESS_DURATION_MS = 1000`, `TOAST_ERROR_DURATION_MS = 2000`.
- Modify: `frontend/src/app/App.jsx` — Gọi `configureToastDurations()` và đặt `<Toaster duration={1000} ... />`.
- Modify: `frontend/src/features/dashboard/api/dashboardApi.js` — Thêm `getDashboardNotificationsApi()`.
- Create: `frontend/src/features/dashboard/components/NotificationBellDropdown.jsx` — Chuông thông báo thật trên Header:
  - Fetch `getDashboardNotificationsApi()` khi mount (và khi đổi trang hoặc bấm nút Làm mới trong popup).
  - Quản lý trạng thái đã đọc trong `localStorage` theo key `blc_read_notifications_${user?.id}`, tính `unreadCount` thực tế (chỉ hiện badge số đỏ khi `unreadCount > 0`).
  - Popup xổ xuống có 4 tab lọc nhanh (`Tất cả`, `Cần duyệt`, `Công việc`, `Bug / Sự cố`), nút `Đánh dấu đã đọc`, danh sách thông báo có icon + badge màu theo loại + thời gian UTC+7, bấm vào điều hướng thẳng tới `item.targetPath`.
- Modify: `frontend/src/layouts/MainLayout.jsx`:
  - Xóa ô tìm kiếm giả `"Tìm kiếm tài nguyên, người dùng..."`.
  - Bên trái Header: hiển thị **Breadcrumb `Hệ thống BLC / <Tên trang hiện tại>`** + **Badge ngày tháng Việt Nam (UTC+7)**.
  - Bên phải Header: gắn `<NotificationBellDropdown user={user} />` + vạch ngăn cách + **giữ nguyên `<UserMenuDropdown user={user} ... />` (hiển thị đầy đủ Tên người dùng, Role và Icon Avatar như hiện tại)**.
  - Đáy Sidebar: giữ nguyên thẻ User (Icon Avatar, Tên người dùng, Role và nút `Đăng xuất` màu đỏ).
- Modify: `frontend/src/features/dashboard/components/DashboardKpiGrid.jsx` — Cập nhật `to` của 4 thẻ KPI (`/issues?statusGroup=unresolved`, `/tasks?tab=inProgress`, `/tasks?priorityGroup=high`, `/tasks?tab=completed`).
- Modify: `frontend/src/features/dashboard/components/ProjectStatsGrid.jsx` — Biến mỗi thẻ dự án thành `<Link to={`/tasks?type=${encodeURIComponent(project.typeId)}`}>`.
- Modify: `frontend/src/features/issues/pages/IssuesPage.jsx` — Đồng bộ `statusGroup` và `onlyMine` với `useSearchParams()`; hỗ trợ hiển thị và xóa lọc `statusGroup === 'unresolved'`.
- Modify: `frontend/src/features/tasks/pages/TasksPage.jsx` — Đồng bộ `activeTab`, `typeFilter`, `priorityGroup`, `onlyMine` với `useSearchParams()`; hiển thị thanh chip `Đang lọc:` (`Hạng mục: <Tên> [×]`, `Độ ưu tiên cao (Cao & Khẩn cấp) [×]`, `Xóa bộ lọc`).
- Modify: `frontend/src/pages/DashboardPage.test.jsx`, `frontend/src/features/dashboard/pages/DashboardPage.test.jsx`, `frontend/src/features/issues/pages/IssuesPage.test.jsx`, `frontend/src/features/tasks/pages/TasksPage.test.jsx` — Bổ sung đầy đủ test cho Header ngữ cảnh, Chuông thông báo thật, Drill-down links, Bộ lọc URL và Toast duration `1s`/`2s`.

---

### Task 1: Backend — Bộ lọc `/issues?statusGroup=unresolved`, `/tasks?type=...&priorityGroup=high` & API `GET /api/v1/dashboard/notifications` (TDD)

**Files:**
- Modify: `backend/src/modules/issues/issues.validator.js`
- Modify: `backend/src/modules/issues/issues.service.js`
- Modify: `backend/tests/unit/issues.test.js`
- Modify: `backend/src/modules/tasks/tasks.validator.js`
- Modify: `backend/src/modules/tasks/tasks.service.js`
- Modify: `backend/tests/unit/tasks.test.js`
- Modify: `backend/src/modules/dashboard/dashboard.service.js`
- Modify: `backend/src/modules/dashboard/dashboard.controller.js`
- Modify: `backend/src/modules/dashboard/dashboard.routes.js`
- Modify: `backend/tests/unit/dashboard.test.js`

- [x] **Step 1: Viết test TDD thất bại trước trong `issues.test.js`, `tasks.test.js` và `dashboard.test.js`**
  1. `issues.test.js`: `GET /api/v1/issues?statusGroup=unresolved` lọc `{ status: { in: ['Open', 'In_Progress', 'Review'] } }`.
  2. `tasks.test.js`: `GET /api/v1/tasks?type=DevOps%20-%20CI%2FCD` và `GET /api/v1/tasks?priorityGroup=high` lọc đúng `type` và `priority: { in: ['High', 'Urgent'] }` trong cả `findMany`, `count` và `computeTaskCounts`.
  3. `dashboard.test.js`: `GET /api/v1/dashboard/notifications` trả về danh sách thông báo cá nhân hóa:
     - Với `BoD`: gồm các task `To_Do` chờ duyệt (`pending_approval`), các task gấp/đang làm liên quan, và các issue chưa xử lý liên quan / mức `High`/`Critical`.
     - Với `Dev`: chỉ trả về task cần duyệt nếu `Dev` là `Supervisor` của task đó, kèm các task `In_Progress`/`To_Do` và issue chưa xử lý mà `Dev` có liên quan (`assignee`, `supervisor`, `reporter`/`createdBy`, `collaborators`).

- [x] **Step 2: Chạy test xác nhận FAIL**
  Run: `cd d:\blc_admin\backend; npx vitest run tests/unit/issues.test.js tests/unit/tasks.test.js tests/unit/dashboard.test.js`
  Expected: FAIL ở các test mới.

- [x] **Step 3: Triển khai code Backend**
  - Cập nhật `issues.validator.js` & `issues.service.js`.
  - Cập nhật `tasks.validator.js` & `tasks.service.js`.
  - Cập nhật `dashboard.service.js`, `dashboard.controller.js`, `dashboard.routes.js` với `getUserNotifications(actor, now)`.

- [x] **Step 4: Chạy toàn bộ Backend test suite xác nhận 100% PASS**
  Run: `cd d:\blc_admin\backend; npm test`
  Expected: `10/10` test files PASS.

---

### Task 2: Frontend — Drill-Down Links, Bộ lọc URL `/tasks` & `/issues`, Header Ngữ cảnh + Chuông Thông báo Thật & Toast `1s/2s` (TDD)

**Files:**
- Create: `frontend/src/utils/toastConfig.js`
- Modify: `frontend/src/app/App.jsx`
- Modify: `frontend/src/features/dashboard/api/dashboardApi.js`
- Create: `frontend/src/features/dashboard/components/NotificationBellDropdown.jsx`
- Modify: `frontend/src/layouts/MainLayout.jsx`
- Modify: `frontend/src/features/dashboard/components/DashboardKpiGrid.jsx`
- Modify: `frontend/src/features/dashboard/components/ProjectStatsGrid.jsx`
- Modify: `frontend/src/features/issues/pages/IssuesPage.jsx`
- Modify: `frontend/src/features/tasks/pages/TasksPage.jsx`
- Modify: `frontend/src/pages/DashboardPage.test.jsx`
- Modify: `frontend/src/features/dashboard/pages/DashboardPage.test.jsx`
- Modify: `frontend/src/features/issues/pages/IssuesPage.test.jsx`
- Modify: `frontend/src/features/tasks/pages/TasksPage.test.jsx`

- [x] **Step 1: Viết/cập nhật test TDD thất bại trước**
  1. `frontend/src/pages/DashboardPage.test.jsx`:
     - Kiểm tra Header không còn ô tìm kiếm giả, hiển thị tiêu đề ngữ cảnh trang + ngày tháng, hiển thị chuông thông báo `Thông báo` có badge số lượng khi API trả về thông báo chưa đọc, bấm vào chuông mở popup hiển thị danh sách thông báo (`Cần duyệt`, `Bug`, `Công việc`), bấm `Đánh dấu đã đọc` xóa badge số lượng.
  2. `frontend/src/features/dashboard/pages/DashboardPage.test.jsx`:
     - Kiểm tra `href` của 4 thẻ KPI (`/issues?statusGroup=unresolved`, `/tasks?tab=inProgress`, `/tasks?priorityGroup=high`, `/tasks?tab=completed`) và các thẻ dự án (`/tasks?type=SysOps`, `/tasks?type=DevOps%20-%20CI%2FCD`).
  3. `frontend/src/features/issues/pages/IssuesPage.test.jsx`:
     - Kiểm tra khởi tạo từ URL `/issues?statusGroup=unresolved` gọi `getIssuesApi` với `statusGroup: 'unresolved'`, hiển thị chip `Lỗi chưa xử lý`, bấm `Xóa bộ lọc` đưa về `'all'`.
  4. `frontend/src/features/tasks/pages/TasksPage.test.jsx`:
     - Kiểm tra khởi tạo từ URL `/tasks?tab=inProgress`, `/tasks?priorityGroup=high`, `/tasks?type=1` gọi `getTasksApi` với đúng params, hiển thị chip `Đang lọc:` (`Hạng mục: Hoá đơn`, `Độ ưu tiên cao`) và nút `Xóa bộ lọc`.
     - Kiểm tra `toastConfig` bọc `toast.success` với `duration: 1000` và `toast.error` với `duration: 2000`.

- [x] **Step 2: Chạy test xác nhận FAIL**
  Run: `cd d:\blc_admin\frontend; npx vitest run src/pages/DashboardPage.test.jsx src/features/dashboard/pages/DashboardPage.test.jsx src/features/issues/pages/IssuesPage.test.jsx src/features/tasks/pages/TasksPage.test.jsx`
  Expected: FAIL ở các assertion mới.

- [x] **Step 3: Triển khai code Frontend**
  - Tạo `toastConfig.js` (`1000ms` cho success, `2000ms` cho error) và gọi trong `App.jsx`.
  - Tạo `NotificationBellDropdown.jsx` và cập nhật `MainLayout.jsx` theo Phương án 2.
  - Cập nhật `DashboardKpiGrid.jsx`, `ProjectStatsGrid.jsx`, `IssuesPage.jsx`, `TasksPage.jsx`.

- [x] **Step 4: Chạy toàn bộ Frontend test suite & Vite build**
  Run: `cd d:\blc_admin\frontend; npm test; if ($LASTEXITCODE -eq 0) { npm run build }`
  Expected: `16/16` test files PASS và Vite build PASS.

---

### Task 3: Rebuild Docker Stack & Kiểm thử Live E2E

- [x] **Step 1:** Rebuild Docker stack (`cd d:\blc_admin; docker compose up -d --build`).
- [x] **Step 2:** Kiểm thử thực tế trên `http://localhost`:
  - `GET /api/v1/dashboard/notifications` -> `200 OK` (trả đúng các task chờ duyệt, task/issue liên quan).
  - `GET /api/v1/issues?statusGroup=unresolved` -> `200 OK`, khớp số lượng `unresolvedIssues` trên Dashboard.
  - `GET /api/v1/tasks?priorityGroup=high` & `GET /api/v1/tasks?type=Core_1.0` -> `200 OK`, khớp số lượng trên Dashboard.
  - Chạy lại toàn bộ test suite Backend + Frontend xác nhận 100% PASS.
