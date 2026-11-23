# My Tasks Filter, Date/Deadline Rules, Instant Tab Sync & Sonner Toast Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (chạy nhiều subagent song song theo quy tắc `AGENTS.md`) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện bộ nâng cấp cho hệ thống quản lý công việc và tiêu chuẩn thông báo toàn dự án:
1. Ô tick **`Công việc của tôi`** lọc mọi task liên quan (`Assignee`, `Collaborators`, `Supervisor`, `Created_By`) kèm cập nhật đồng bộ 5 tab đếm số.
2. Hiển thị & nhập ngày chuẩn **`dd/mm/yyyy`** trong modal Tạo/Cập nhật công việc (kèm chọn lịch).
3. Tự động tính **`Deadline = ngày hiện tại + số giờ dự kiến`** (`1 ngày làm việc = 8 giờ`, `Math.ceil(duration / 8)` ngày), cho phép điều chỉnh `Deadline >= ngày hiện tại + số giờ dự kiến` và **chặn mọi giá trị nhỏ hơn** ở cả FE & BE.
4. Khi tạo/cập nhật/xóa 1 task -> **cập nhật đồng thời và tức thì số lượng task trên cả 5 tab** (trả `meta.counts` ngay trong response mutation + đồng bộ state ngay lập tức).
5. Bổ sung quy tắc dùng **Sonner Toast** vào Skill của Agent (`.agents/skills/frontend-design/SKILL.md`, `AGENTS.md`, `rules/FRONTEND.md`) và chuyển đổi toàn bộ thông báo thao tác trên Frontend sang `sonner`.

**Architecture:**
- **Skill & Rules:** Cập nhật `.agents/skills/frontend-design/SKILL.md`, `rules/FRONTEND.md`, và `AGENTS.md` quy định bắt buộc dùng `sonner` (`toast.success`, `toast.error`, `toast.warning`, `toast.info`) với `<Toaster position="top-right" richColors closeButton />` đặt tại `App.jsx` cho mọi thông báo phản hồi thao tác (giữ inline validation lỗi theo từng field trong form).
- **Backend (`backend/src/modules/tasks/`):**
  - Mở rộng `GET /api/v1/tasks` hỗ trợ `?mine=true` (dùng `req.user.id` -> `OR: [assignee, supervisor, createdBy, collaborators: { array_contains: [actorId] }]`), ghép `AND` với `tabWhere` & `searchWhere` và áp dụng cho cả 5 truy vấn đếm tab.
  - Chuẩn hóa helper `computeTaskCounts(baseWhere)` dùng chung cho `listTasks`, `createTask`, `updateTask`, `deleteTask` — mọi mutation (`POST`, `PUT`, `DELETE`) nhận tùy chọn `?mine=true` và trả về `meta: { counts: { all, urgentDue, inProgress, pending, completed } }` ngay trong response để UI cập nhật 5 tab tức thì.
  - Bổ sung kiểm tra `deadline >= minDeadline` (với `minDeadline = addDays(todayVN, Math.ceil(duration / 8))` khi tạo mới, và `addDays(startDate || createdDateVN, Math.ceil(duration / 8))` khi cập nhật) trong `tasks.service.js` để chặn vượt rào API.
- **Frontend (`frontend/`):**
  - Cài `sonner`, gắn `<Toaster />` ở `App.jsx`, chuyển thông báo trong `TasksPage.jsx`, `UsersPage.jsx`, `ChangePasswordModal.jsx`, `TaskFormModal.jsx` sang `toast.success` / `toast.error`.
  - Tạo `frontend/src/components/ui/DateInputVN.jsx` hiển thị/nhập đúng định dạng **`dd/mm/yyyy`** kèm nút mở lịch native `<input type="date" min={min} />` đồng bộ 2 chiều với giá trị chuẩn `YYYY-MM-DD`.
  - Cập nhật `TaskFormModal.jsx`: dùng `DateInputVN` cho `Ngày bắt đầu thực hiện` & `Hạn hoàn thành (Deadline)`; tự động tính & cập nhật `Deadline` khi thay đổi `Thời gian dự kiến (Giờ)`; thiết lập `min={minDeadline}` và validation Zod chặn chọn/nhập `Deadline < minDeadline`.
  - Cập nhật `TasksPage.jsx`: thêm ô tick **`Công việc của tôi`**, cập nhật ngay `meta.counts` khi tạo/sửa/xóa task thành công (kèm `triggerRefresh()` đồng bộ danh sách).

**Tech Stack:** Express, Prisma 6 (PostgreSQL `jsonb` `array_contains`), Zod, React 18, Sonner (`sonner`), React Hook Form, Tailwind CSS v3, Lucide React, Vitest, React Testing Library, Supertest.

**Spec:** [AGENTS.md](file:///d:/blc_admin/AGENTS.md), [rules/FRONTEND.md](file:///d:/blc_admin/rules/FRONTEND.md), [.agents/skills/frontend-design/SKILL.md](file:///d:/blc_admin/.agents/skills/frontend-design/SKILL.md), [docs/SECURITY.md](file:///d:/blc_admin/docs/SECURITY.md), [docs/API_CONVENTIONS.md](file:///d:/blc_admin/docs/API_CONVENTIONS.md).

## Global Constraints
- **Strict Schema Integrity:** Giữ nguyên đúng **12 cột** `users`, **4 cột** `task_types`, **24 cột** `tasks` — **TUYỆT ĐỐI KHÔNG thêm/sửa cột DB**.
- **Quy ước tính `minDeadline` (`ngày hiện tại + số giờ dự kiến`):**
  - 1 ngày làm việc = **8 giờ** -> `daysOffset = duration > 0 ? Math.ceil(duration / 8) : 0`.
  - Khi **Tạo mới** (`mode === 'create'`): `minDeadline = addDays(todayVN, daysOffset)` (vd hôm nay `23/11/2026` + `8 giờ` -> `24/11/2026`; `+ 16 giờ` -> `25/11/2026`; `+ 0 giờ` -> `23/11/2026`). Người dùng có thể chỉnh `Deadline >= minDeadline`, **chặn hoàn toàn `Deadline < minDeadline`**.
  - Khi **Cập nhật** (`mode === 'edit'`): `baseDate = startDate || createdAtVN || todayVN`; `minDeadline = addDays(baseDate, daysOffset)` (để khi chỉnh sửa task tạo từ ngày trước vẫn giữ ràng buộc hợp lý mà không vô tình báo lỗi chỉ vì ngày hiện tại đã qua). Nếu người dùng thay đổi `duration`, tự động đẩy `deadline` lên `minDeadline` nếu `deadline` cũ đang nhỏ hơn `minDeadline`.
- **Định dạng ngày UI:** Ô nhập/hiển thị ngày trong Modal luôn là **`dd/mm/yyyy`** (không phụ thuộc locale `mm/dd/yyyy` của trình duyệt Windows/Chrome), dữ liệu gửi lên API giữ chuẩn ISO `YYYY-MM-DD`.
- **Phạm vi "Công việc của tôi" (`?mine=true`):** Khớp bất kỳ 1 trong 4 vai trò (`Assignee`, `Collaborators` JSONB `array_contains`, `Supervisor`, `Created_By`), luôn lấy `req.user.id` từ phiên đăng nhập trên Server.
- **Sonner Toast Standard:** Tất cả thông báo phản hồi thành công/lỗi thao tác toàn ứng dụng dùng `sonner` (`toast.success`, `toast.error`, `toast.warning`, `toast.info`), được ghi rõ vào `.agents/skills/frontend-design/SKILL.md`, `rules/FRONTEND.md`, và `AGENTS.md`.
- **Git & Parallel Subagent Workflow:** Chạy nhiều subagent song song theo `AGENTS.md`; chỉ `git commit` sau khi người dùng duyệt.

## Review Focus
1. **Parse boolean query `?mine=false` trên Express:** Phải parse tường minh `'true'`/`'1'`/`true` -> `true` và `'false'`/`'0'`/`false`/omitted -> `false` (tránh `Boolean('false') === true`).
2. **PostgreSQL `jsonb` `array_contains` cho `Collaborators`:** Kiểm chứng thực tế trên `blc_postgres` với task có `Collaborators = null`, `[]`, và `["BLC-001", "BLC-002"]`.
3. **Đồng bộ tức thì 5 Tab Counts sau `PUT`/`POST`/`DELETE`:** Khi cập nhật trạng thái/độ ưu tiên/deadline của 1 task (kể cả đang bật `Công việc của tôi`), response trả ngay `meta.counts` mới và `TasksPage` cập nhật state `meta.counts` tức thì (không phụ thuộc độ trễ của request GET kế tiếp).
4. **Ràng buộc `Deadline >= minDeadline` cả 2 lớp FE & BE:** Chặn cả nhập tay `dd/mm/yyyy`, chọn lịch (`min={minDeadline}`), lẫn gọi thẳng API `POST /api/v1/tasks` với `deadline < minDeadline` (`400 VALIDATION_ERROR`).
5. **Nhập tay `dd/mm/yyyy` ngày không hợp lệ (vd `31/02/2026`):** `DateInputVN` phải từ chối ngày không tồn tại trên lịch, không để `Date` tự cuộn sang `03/03/2026`.

---

### Task 1: Cập nhật Skill & Rules cho Sonner Toast Notifications

**Files:**
- Modify: `.agents/skills/frontend-design/SKILL.md` (Section `5.3`, `5.4`, thêm mục quy chuẩn Toast Notifications dùng `sonner`)
- Modify: `rules/FRONTEND.md` (Section `6. UX and accessibility`: quy định dùng `sonner` cho mọi toast notification)
- Modify: `AGENTS.md` (bổ sung ghi chú ngắn chuẩn Toast `sonner` cho Frontend)

- [x] **Step 1: Cập nhật `.agents/skills/frontend-design/SKILL.md`, `rules/FRONTEND.md` và `AGENTS.md`**
  - Quy định rõ: dùng `sonner` (`toast.success`, `toast.error`, `toast.warning`, `toast.info`) kèm `<Toaster position="top-right" richColors closeButton />` ở root `App.jsx`; không tự dựng banner thành công/lỗi tạm thời ở từng trang; giữ lỗi validation theo từng ô nhập liệu (field-level inline error) bên trong form.

---

### Task 2: Backend — Filter `mine=true`, Instant `meta.counts` trên Mutations & Ràng buộc `minDeadline`

**Files:**
- Modify: `backend/src/modules/tasks/tasks.validator.js`
- Modify: `backend/src/modules/tasks/tasks.service.js`
- Modify: `backend/src/modules/tasks/tasks.controller.js`
- Modify: `backend/tests/unit/tasks.test.js`

**Interfaces:**
- Consumes: `req.user.id`, `prisma.task`.
- Produces:
  - `buildMineWhere(actorId)`, `combineWhere(...clauses)`, `computeTaskCounts(baseWhere)`, `computeMinDeadlineYmd(baseYmd, durationHours)` trong `tasks.service.js`.
  - `GET /api/v1/tasks?mine=true&tab=...` trả `{ items, meta: { page, limit, total, totalPages, counts } }` (counts lọc theo `mine` khi `mine=true`).
  - `POST /api/v1/tasks?mine=...`, `PUT /api/v1/tasks/:id?mine=...`, `DELETE /api/v1/tasks/:id?mine=...` trả `meta: { counts: { all, urgentDue, inProgress, pending, completed } }`.
  - Chặn `deadline < minDeadline` với HTTP `400 DEADLINE_TOO_EARLY` (message hiển thị rõ ngày tối thiểu dạng `dd/mm/yyyy`).

- [x] **Step 1: Viết unit & route tests trong `backend/tests/unit/tasks.test.js` (TDD Red)**
  - Test `mine` query parser (`'true'`, `'1'`, `'false'`, `'0'`, omitted, invalid).
  - Test `buildMineWhere('BLC-002')` đủ 4 nhánh (`assignee`, `supervisor`, `createdBy`, `collaborators: { array_contains: ['BLC-002'] }`).
  - Test `GET /api/v1/tasks?mine=true&tab=urgentDue&search=VA` ghép `{ AND: [...] }` và truyền `mineWhere` cho cả 5 tab counts.
  - Test `computeMinDeadlineYmd('2026-11-23', 8)` -> `'2026-11-24'`, `16` -> `'2026-11-25'`, `0` -> `'2026-11-23'`.
  - Test `POST /api/v1/tasks` với `duration: 16` và `deadline` nhỏ hơn `today + 2 ngày` -> trả `400 DEADLINE_TOO_EARLY`; với `deadline >= minDeadline` -> `201` kèm `meta.counts` đủ 5 tab.
  - Test `PUT /api/v1/tasks/:id` và `DELETE /api/v1/tasks/:id` trả về `meta.counts` mới nhất (tôn trọng `?mine=true`).
- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd backend; npx vitest run tests/unit/tasks.test.js`
- [x] **Step 3: Triển khai `tasks.validator.js`, `tasks.service.js`, `tasks.controller.js`**
  - Thêm `mine` boolean query schema (cho `listTasksQuerySchema` và `mineQuerySchema` dùng trên `POST`/`PUT`/`DELETE`).
  - Triển khai `buildMineWhere`, `combineWhere`, `computeTaskCounts`, `computeMinDeadlineYmd`, kiểm tra `deadline < minDeadline` trong `createTask` & `updateTask`.
  - Trả về `meta: { counts }` trong `createTask`, `updateTask`, `deleteTask`.
- [x] **Step 4: Chạy toàn bộ Backend test suite xác nhận pass (TDD Green)**
  - Chạy: `cd backend; npm test`

---

### Task 3: Frontend — Cài `sonner`, Tạo `DateInputVN` (`dd/mm/yyyy`) & Chuyển đổi Toast toàn ứng dụng

**Files:**
- Modify: `frontend/package.json` & `frontend/package-lock.json` (cài `sonner` via `npm install sonner`)
- Modify: `frontend/src/app/App.jsx` (gắn `<Toaster position="top-right" richColors closeButton />`)
- Create: `frontend/src/components/ui/DateInputVN.jsx`
- Create: `frontend/src/components/ui/DateInputVN.test.jsx`
- Modify: `frontend/src/features/users/pages/UsersPage.jsx` & `UsersPage.test.jsx` (chuyển feedback banner thành `toast.success` / `toast.error` từ `sonner`)
- Modify: `frontend/src/features/auth/components/ChangePasswordModal.jsx` & `ChangePasswordModal.test.jsx` (thêm `toast.success` khi đổi mật khẩu thành công)

**Interfaces:**
- Produces:
  - `<DateInputVN id value={ymd} onChange={fn} min={minYmd} placeholder="dd/mm/yyyy" error={boolean} inputClassName={string} ariaLabel={string} />`
  - `<Toaster />` toàn cục trong `App.jsx`.

- [x] **Step 1: Cài đặt `sonner` trong `frontend/`**
  - Chạy: `cd frontend; npm install sonner`
- [x] **Step 2: Viết unit test cho `DateInputVN` trong `frontend/src/components/ui/DateInputVN.test.jsx` (TDD Red)**
  - Hiển thị giá trị `2026-11-23` dưới dạng `23/11/2026`.
  - Nhập tay `25/11/2026` gọi `onChange('2026-11-25')`.
  - Từ chối ngày không hợp lệ (`31/02/2026`) — không gọi `onChange` với ngày sai.
  - Chọn ngày từ calendar picker ẩn cập nhật đồng bộ ô hiển thị `dd/mm/yyyy` và truyền `min={minYmd}`.
- [x] **Step 3: Triển khai `DateInputVN.jsx`, gắn `<Toaster />` vào `App.jsx`, và chuyển thông báo ở `UsersPage.jsx` & `ChangePasswordModal.jsx` sang `sonner`**
- [x] **Step 4: Chạy test xác nhận pass (TDD Green)**
  - Chạy: `cd frontend; npx vitest run src/components/ui/DateInputVN.test.jsx src/features/users/pages/UsersPage.test.jsx src/features/auth/components/ChangePasswordModal.test.jsx`

---

### Task 4: Frontend — `TaskFormModal` (Deadline tự động + `dd/mm/yyyy`) & `TasksPage` (Ô tick `Công việc của tôi` + Đồng bộ 5 Tab tức thì + Sonner Toast)

**Files:**
- Modify: `frontend/src/features/tasks/constants/taskOptions.js` (thêm `addDaysToYmd`, `computeMinDeadlineYmd`, `parseDMYToYmd`)
- Modify: `frontend/src/features/tasks/api/tasksApi.js` (truyền `mine` trong `createTaskApi`, `updateTaskApi`, `deleteTaskApi` và trả về `{ task, counts }` / `{ message, id, counts }`)
- Modify: `frontend/src/features/tasks/schemas/taskSchemas.js` (hỗ trợ validate `deadline >= minDeadline`)
- Modify: `frontend/src/features/tasks/components/TaskFormModal.jsx`
- Modify: `frontend/src/features/tasks/pages/TasksPage.jsx`
- Modify: `frontend/src/features/tasks/pages/TasksPage.test.jsx`

**Interfaces:**
- Produces:
  - Ô tick **`Công việc của tôi`** ngay góc phải thanh 5 Tab trên `TasksPage.jsx`.
  - Modal Tạo/Cập nhật công việc dùng `DateInputVN` (`dd/mm/yyyy`), tự động cập nhật `Deadline = ngày hiện tại + Math.ceil(duration / 8)` và chặn `Deadline < minDeadline`.
  - Cập nhật tức thì `meta.counts` cho 5 tab ngay khi tạo/sửa/xóa task thành công + hiển thị Sonner `toast.success` / `toast.error`.

- [x] **Step 1: Bổ sung tests vào `frontend/src/features/tasks/pages/TasksPage.test.jsx` (TDD Red)**
  - Test ô tick `Công việc của tôi`: mặc định bỏ tick; tick ON gọi `getTasksApi` với `mine: true` & `page: 1`; tick OFF bỏ `mine`.
  - Test modal tạo mới hiển thị ngày dạng `dd/mm/yyyy`; đổi `Thời gian dự kiến (Giờ)` từ `8` sang `24` tự động đẩy `Deadline` lên `+3 ngày`; nhập/chọn `Deadline` nhỏ hơn `ngày hiện tại + số giờ dự kiến` bị chặn hiển thị lỗi và không gọi `createTaskApi`.
  - Test khi cập nhật 1 task (vd đổi `To Do` -> `Completed`), 5 tab counts cập nhật ngay lập tức theo `counts` trả về từ `updateTaskApi` và gọi `toast.success`.
- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd frontend; npx vitest run src/features/tasks/pages/TasksPage.test.jsx`
- [x] **Step 3: Triển khai `taskOptions.js`, `tasksApi.js`, `taskSchemas.js`, `TaskFormModal.jsx`, `TasksPage.jsx`**
  - Trong `TaskFormModal.jsx`:
    - Thay 2 `<input type="date" />` bằng `<DateInputVN />` (hiển thị `dd/mm/yyyy`).
    - Tính `minDeadlineYmd = computeMinDeadlineYmd(baseDateYmd, duration)` (`baseDateYmd` là `todayVN` ở mode create, hoặc `startDate || createdAtVN || todayVN` ở mode edit).
    - Khi người dùng thay đổi `Thời gian dự kiến (Giờ)`: tự động cập nhật `deadline` thành `minDeadlineYmd` (nếu đang ở mode create hoặc `deadline` hiện tại nhỏ hơn `minDeadlineYmd`); truyền `min={minDeadlineYmd}` vào `DateInputVN` của Deadline; hiển thị gợi ý nhỏ `Tối thiểu: dd/mm/yyyy`; chặn submit nếu `deadline < minDeadlineYmd`.
  - Trong `TasksPage.jsx`:
    - Thêm ô tick **`Công việc của tôi`** ở góc phải thanh 5 Tab.
    - Truyền `onlyMine` vào `getTasksApi`, `createTaskApi`, `updateTaskApi`, `deleteTaskApi`.
    - Trong `handleSaveSuccess` & `handleConfirmDelete`: nếu response có `counts`, cập nhật ngay `setMeta((prev) => ({ ...prev, counts }))` đồng thời gọi `triggerRefresh()`, và hiển thị `toast.success(...)` / `toast.error(...)` thay cho banner cũ.
- [x] **Step 4: Chạy toàn bộ Frontend test suite & production build xác nhận pass (TDD Green)**
  - Chạy: `cd frontend; npm test; npm run build`

---

### Task 5: Review Bảo mật & Code + Docker Rebuild & Live E2E Verification (Parallel Subagents)

**Files:**
- Verify: Toàn bộ Backend, Frontend, Sonner build, và Docker stack (`http://localhost`).

- [x] **Step 1: Subagent Kiểm toán Bảo mật & Code Review**
  - Kiểm tra `mine=true` dùng `req.user.id`, parse `?mine=false` an toàn, `deadline >= minDeadline` cả FE/BE, `DateInputVN` chống ngày vô lý, Sonner toast đã tích hợp và được ghi vào `.agents/skills/frontend-design/SKILL.md` + `AGENTS.md` + `rules/FRONTEND.md`.
- [x] **Step 2: Subagent Docker Rebuild & Live E2E (`http://localhost`)**
  - Chạy `docker compose up -d --build`.
  - Kiểm thử E2E thực tế trên PostgreSQL 16:
    1. Tạo task với `duration: 16` và `deadline = today` -> bị BE chặn **400 DEADLINE_TOO_EARLY**.
    2. Tạo 5 task kiểm tra đủ 4 vai trò của `mine=true` (`Assignee`, `Collaborators` JSONB `@>`, `Supervisor`, `Created_By`) + 1 task không liên quan -> `GET /api/v1/tasks?mine=true` trả về **đúng 4 task** và `meta.counts.all === 4`; `mine=false` trả đủ 5 task.
    3. `PUT /api/v1/tasks/:id` chuyển 1 task từ `To_Do` -> `Completed` -> response trả ngay `meta.counts` với `pending` giảm 1 và `completed` tăng 1!
    4. Dọn sạch toàn bộ dữ liệu E2E test và xác nhận 3 container chạy khỏe mạnh.
- [x] **Step 3: Báo cáo hoàn thành & chờ bạn duyệt trước khi commit**
