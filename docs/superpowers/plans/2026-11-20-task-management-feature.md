# Task Management Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (chạy nhiều subagent song song theo quy tắc `AGENTS.md`) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng hoàn chỉnh chức năng **Thống kê & Quản lý toàn bộ Công việc (Tasks)** trong hệ thống: tách đúng enum `TaskPriority` (`Low`, `Medium`, `High`, `Urgent`) khớp 100% dữ liệu mẫu, xem danh sách kèm 5 tab thống kê đếm số realtime, tạo mới công việc, click vào dòng để xem chi tiết & cập nhật, xóa công việc (chỉ `BoD` hoặc người tạo — bảo mật 2 lớp FE/BE), và toàn bộ các dropdown nhiều dữ liệu (`Loại công việc`, `Người thực hiện`, `Người giám sát`, `Người phối hợp`) đều có ô lọc nhanh tiếng Việt không dấu.

**Architecture:**
- **Database (`PostgreSQL + Prisma`):** Giữ nguyên đúng 4 cột `task_types`, 24 cột `tasks`, 12 cột `users` (tuyệt đối không thêm cột mới). Chỉ tách `TaskPriority` thành 2 enum chính xác theo dữ liệu mẫu: `TaskTypePriority` (`0`, `1` cho `task_types.type_priority`) và `TaskPriority` (`Low`, `Medium`, `High`, `Urgent` cho `tasks.Priority`). Tự sinh mã `ID` dạng `TSK` + `YYYYMMDDHHmm` (UTC+7) + 3 ký tự ngẫu nhiên `[A-Z0-9]` (khớp 100% mẫu `TSK202605020907D...`).
- **Backend (`Express + Prisma + Zod`):**
  - Middleware `requireActiveUser`: xác thực người dùng đang `Active` trực tiếp từ DB cho tất cả API `/api/v1/tasks/*` (tất cả nhân viên `Active` đều xem/tạo/sửa được).
  - Module `backend/src/modules/tasks/` (`tasks.validator.js` -> `tasks.routes.js` -> `tasks.controller.js` -> `tasks.service.js`):
    - `GET /api/v1/tasks`: trả về danh sách phân trang + bộ đếm thống kê 5 tab (`meta.counts = { all, urgentDue, inProgress, pending, completed }`), hỗ trợ tìm kiếm (`ID`, tiêu đề, mô tả), lọc theo tab, sắp xếp cột.
    - `GET /api/v1/tasks/options/types`: trả về 23 `task_types` cho dropdown lọc nhanh.
    - `GET /api/v1/tasks/options/employees`: trả về danh sách nhân viên `Active` tối giản (`{ id, name, firstName, dept, role }`, không lộ `email`/`phone`/`hashPassword`).
    - `GET /api/v1/tasks/:id`, `POST /api/v1/tasks`, `PUT /api/v1/tasks/:id`, `DELETE /api/v1/tasks/:id` (kiểm tra chặt `dbUser.role === 'BoD' || task.createdBy === dbUser.id`, sai trả `403 FORBIDDEN`).
- **Frontend (`React + Tailwind v3 + React Hook Form + Zod`):**
  - Tạo 2 UI primitives tái sử dụng trong `frontend/src/components/ui/`: `SearchableSelect.jsx` (chọn 1 + lọc nhanh không dấu) và `MultiSearchableSelect.jsx` (chọn nhiều + lọc nhanh không dấu cho `Người phối hợp`).
  - Xây dựng feature `frontend/src/features/tasks/` (`tasksApi.js`, `taskOptions.js`, `taskSchemas.js`, `TasksTable.jsx`, `TaskFormModal.jsx`, `TasksPage.jsx`), tích hợp vào `MainLayout.jsx` (hiển thị mục `Danh sách công việc` `/tasks` cho mọi nhân viên `Active`) và `App.jsx`.

**Tech Stack:** Express, Prisma 6, PostgreSQL 16, Zod, React, React Router v6, React Hook Form, Tailwind CSS v3, Lucide React, Vitest, React Testing Library, Supertest.

**Spec:** [AGENTS.md](file:///d:/blc_admin/AGENTS.md), [docs/SECURITY.md](file:///d:/blc_admin/docs/SECURITY.md), [docs/API_CONVENTIONS.md](file:///d:/blc_admin/docs/API_CONVENTIONS.md), [docs/UI_UX.md](file:///d:/blc_admin/docs/UI_UX.md), [rules/BACKEND.md](file:///d:/blc_admin/rules/BACKEND.md), [rules/FRONTEND.md](file:///d:/blc_admin/rules/FRONTEND.md), [rules/DATABASE.md](file:///d:/blc_admin/rules/DATABASE.md).

## Global Constraints
- **Strict Schema Integrity:**
  - Giữ nguyên đúng **12 cột** bảng `users`, **4 cột** bảng `task_types`, **24 cột** bảng `tasks` — **TUYỆT ĐỐI KHÔNG thêm cột nào khác**.
  - Tách 2 enum khớp 100% dữ liệu mẫu:
    - `enum TaskTypePriority { P0 @map("0")  P1 @map("1") }` (dùng cho `task_types.type_priority`, giữ nguyên toàn bộ 23 dòng đã nạp).
    - `enum TaskPriority { Low  Medium  High  Urgent }` (dùng cho `tasks.Priority`, mặc định `Medium`).
    - `enum TaskStatus { Draft @map("Draft")  To_Do @map("To Do")  In_Progress @map("In Progress")  Completed @map("Completed") }`.
- **Authorization Rules:**
  - **Xem, Tạo mới, Cập nhật Task:** Mọi nhân viên đã đăng nhập có trạng thái `Active` (kiểm tra thực tế từ DB qua `requireActiveUser`).
  - **Xóa Task (2 lớp FE + BE):** Chỉ **`BoD`** HOẶC **Người tạo task (`task.createdBy === user.id`)** mới thấy nút xóa trên bảng và được phép gọi `DELETE /api/v1/tasks/:id` (nếu không đủ quyền -> BE trả về `403 FORBIDDEN`).
- **Tab Statistics Definitions (khớp ảnh 1):**
  - `all` (`Toàn bộ`): Tất cả task trong hệ thống.
  - `urgentDue` (`Gấp - Đến hạn`): `status IN ('To_Do', 'In_Progress')` *(bao gồm cả `To Do` và `In Progress`; loại trừ `Completed` và `Draft`)* VÀ (`priority IN ('High', 'Urgent')` HOẶC `deadline <= hôm nay + 2 ngày`).
  - `inProgress` (`Đang làm`): `status === 'In_Progress'`.
  - `pending` (`Chờ xử lý`): `status IN ('Draft', 'To_Do')`.
  - `completed` (`Hoàn thành`): `status === 'Completed'`.
- **Đồng bộ 2 chiều `Tiến độ (%)` <-> `Trạng thái` (cả Frontend & Backend):**
  - **Khi kéo thanh trượt `Tiến độ (%)`:**
    - `0%`: nếu trạng thái đang là `In Progress` hoặc `Completed` -> tự chuyển về **`To Do`** *(giữ nguyên `Draft` nếu đang ở `Draft`)*.
    - `1% .. 99%` (vd `10%`, `30%`, `50%`...): tự động chuyển sang **`In Progress` (Đang làm)**.
    - `100%`: tự động chuyển sang **`Completed` (Hoàn thành)**.
  - **Khi đổi dropdown `Trạng thái`:**
    - Chọn `Draft` hoặc `To Do` -> tự đặt `Progress = 0%`.
    - Chọn `In Progress` -> nếu `Progress` đang là `0%` hoặc `100%` thì tự đặt `Progress = 10%` *(giữ nguyên nếu đang trong khoảng `1%..99%`)*.
    - Chọn `Completed` -> tự đặt `Progress = 100%`.
  - **Backend (`tasks.service.js`):** Chuẩn hóa nhất quán theo đúng quy tắc trên trước khi lưu DB (tránh trạng thái mâu thuẫn như `Completed` nhưng `0%`, hoặc `To Do` nhưng `50%`).
- **Task ID & Data Format (khớp 100% ảnh dữ liệu mẫu):**
  - `ID`: tự sinh trên Backend theo format `TSK` + `YYYYMMDDHHmm` (giờ Việt Nam UTC+7) + 3 ký tự ngẫu nhiên `[A-Z0-9]` (vd: `TSK202605020907D9K`).
  - `Collaborators`: mảng JSON các mã nhân viên `["BLC-001", "BLC-002"]`; API trả kèm danh sách `collaboratorUsers` (`[{ id, name, firstName }]`) để Frontend hiển thị tên ghép dấu phẩy (`Duy Anh, Trường Đào`).
  - `Created_By`: luôn tự gán từ `req.user.id` trên Backend khi tạo mới; không cho client giả mạo.
- **UI/UX Fidelity (khớp 3 ảnh giao diện):**
  - Click vào bất kỳ dòng nào trên bảng mở modal **`Cập nhật công việc`** (hiển thị header `Người tạo` & `Ngày tạo: HH:mm - DD/MM/YYYY` như ảnh 3).
  - Nút xóa ở cột `THAO TÁC` chặn `e.stopPropagation()` để không kích hoạt click dòng và luôn có hộp thoại xác nhận trước khi xóa.
  - Toàn bộ dropdown nhiều dữ liệu (`Loại công việc`, `Người thực hiện`, `Người giám sát`, `Người phối hợp`) đều có ô nhập lọc nhanh tiếng Việt không phân biệt dấu.
  - Thanh trượt `Tiến độ (%)` (`0%` - `100%`) hiển thị trực quan phần trăm hiện tại; trường `Hạn hoàn thành (Deadline)` tô chữ cam nổi bật như ảnh 2 & 3.
- **Git & Parallel Subagent Workflow:**
  - Chạy nhiều subagent song song theo `AGENTS.md`.
  - Chỉ `git commit` sau khi người dùng kiểm tra và duyệt.

## Review Focus
1. **Chuyển đổi Enum `TaskPriority` trên PostgreSQL đang có dữ liệu `task_types` (23 dòng):** Bảng `task_types` hiện đang dùng type `"TaskPriority"` (`0`, `1`) trong PostgreSQL (`tasks` đang rỗng 0 dòng). Cần đổi tên/tạo type `TaskTypePriority` (`0`, `1`) an toàn mà **không làm mất 23 dòng `task_types`**, đồng thời cập nhật cột `tasks."Priority"` sang `"TaskPriority"` mới (`Low`, `Medium`, `High`, `Urgent`).
2. **Bảo mật 2 lớp khi Xóa Task (`DELETE /api/v1/tasks/:id`):** Nhân viên `Dev` không phải người tạo task cố gọi thẳng API `DELETE /api/v1/tasks/:id` bằng Postman/cURL -> Backend phải kiểm tra `dbUser.role !== 'BoD' && task.createdBy !== dbUser.id` và trả về `403 FORBIDDEN`.
3. **Click dòng vs Click nút Xóa trên `TasksTable`:** Click vào nút Xóa (thùng rác) ở cột `THAO TÁC` phải gọi `e.stopPropagation()` để chỉ mở modal xác nhận xóa, không mở nhầm modal `Cập nhật công việc`.
4. **Validation khóa ngoại & `Collaborators`:** Nếu client gửi `type` không tồn tại trong `task_types`, hoặc `assignee`/`supervisor`/một ID trong `collaborators` không tồn tại trong `users` -> Backend trả về `400` lỗi rõ ràng thay vì lỗi raw Prisma 500; đồng thời đảm bảo `deadline >= startDate` khi cả 2 được cung cấp.
5. **Tương thích `Date` (`StartDate`, `Deadline`) không bị lệch múi giờ ngày (`UTC` vs `UTC+7`):** Định dạng `YYYY-MM-DD` giữa input `type="date"` Frontend và cột PostgreSQL `DATE` phải parse/format ổn định không bị lùi 1 ngày do timezone.

---

### Task 1: Tách Enum `TaskTypePriority` & `TaskPriority` trong Schema + Middleware `requireActiveUser`

**Files:**
- Modify: `backend/prisma/schema.prisma` (tách `enum TaskTypePriority { P0 @map("0")  P1 @map("1") }` cho `TaskType.typePriority`, cập nhật `enum TaskPriority { Low  Medium  High  Urgent }` với `@default(Medium)` cho `Task.priority`)
- Create: `backend/src/middlewares/activeUser.middleware.js`
- Create: `backend/tests/unit/activeUser.middleware.test.js`

**Interfaces:**
- Consumes: `req.user` (từ `authenticate`), `prisma.user`, `AppError`.
- Produces:
  - Schema Prisma với `TaskTypePriority` (`0`, `1`) và `TaskPriority` (`Low`, `Medium`, `High`, `Urgent`).
  - Middleware `requireActiveUser`: kiểm tra live DB `{ id, role, status }`, từ chối nếu không tồn tại (`401`) hoặc `status !== 'Active'` (`403 ACCOUNT_INACTIVE`), đồng bộ `req.user.role = dbUser.role`.

- [x] **Step 1: Cập nhật `backend/prisma/schema.prisma` tách 2 enum `TaskTypePriority` và `TaskPriority`**
  - Chạy `npx prisma validate && npx prisma generate` trong `backend/`.
- [x] **Step 2: Viết unit test cho `requireActiveUser` (TDD Red)**
  - Test 401 khi thiếu `req.user` hoặc không tìm thấy trong DB, 403 `ACCOUNT_INACTIVE` khi `status === 'Locked'`, và pass (`next()`) + đồng bộ `req.user.role` khi `Active`.
- [x] **Step 3: Triển khai `backend/src/middlewares/activeUser.middleware.js` và chạy test xác nhận pass (TDD Green)**
  - Chạy: `cd backend; npx vitest run tests/unit/activeUser.middleware.test.js`

---

### Task 2: Backend Tasks Module (`/api/v1/tasks`)

**Files:**
- Create: `backend/src/modules/tasks/tasks.validator.js`
- Create: `backend/src/modules/tasks/tasks.service.js`
- Create: `backend/src/modules/tasks/tasks.controller.js`
- Create: `backend/src/modules/tasks/tasks.routes.js`
- Modify: `backend/src/app.js` (gắn `app.use('/api/v1/tasks', tasksRoutes)`)
- Create: `backend/tests/unit/tasks.test.js`

**Interfaces:**
- Consumes: `authenticate`, `requireActiveUser`, `prisma.task`, `prisma.taskType`, `prisma.user`, `AppError`.
- Produces:
  - `GET /api/v1/tasks?tab=all&search=&page=1&limit=10&sortBy=createdAt&sortOrder=desc` -> `{ success: true, data: { items }, meta: { page, limit, total, totalPages, counts: { all, urgentDue, inProgress, pending, completed } } }`
  - `GET /api/v1/tasks/options/types` -> `{ success: true, data: { items: TaskType[] }, meta: { total } }`
  - `GET /api/v1/tasks/options/employees` -> `{ success: true, data: { items: [{ id, name, firstName, dept, role }] }, meta: { total } }`
  - `GET /api/v1/tasks/:id` -> `{ success: true, data: { task }, meta: {} }`
  - `POST /api/v1/tasks` -> `201` `{ success: true, data: { task }, meta: {} }`
  - `PUT /api/v1/tasks/:id` -> `200` `{ success: true, data: { task }, meta: {} }`
  - `DELETE /api/v1/tasks/:id` (chỉ `BoD` hoặc `task.createdBy === req.user.id`) -> `200` `{ success: true, data: { message: 'Xóa công việc thành công', id }, meta: {} }`

- [x] **Step 1: Viết bộ unit/route tests toàn diện trong `backend/tests/unit/tasks.test.js` (TDD Red)**
  - Auth & Active checks (`401` chưa đăng nhập, `403` tài khoản `Locked`).
  - `GET /api/v1/tasks`: trả về danh sách kèm `assigneeUser`, `creatorUser`, `supervisorUser`, `collaboratorUsers`, `taskType` và `meta.counts` (`all`, `urgentDue`, `inProgress`, `pending`, `completed`); kiểm tra lọc theo từng `tab` (`all`, `urgentDue`, `inProgress`, `pending`, `completed`), `search`, phân trang & sort.
  - `GET /api/v1/tasks/options/types` và `GET /api/v1/tasks/options/employees` (chỉ trả trường rút gọn an toàn, không lộ `hashPassword`/`email`/`phone`).
  - `GET /api/v1/tasks/:id`: `200` hoặc `404 TASK_NOT_FOUND`.
  - `POST /api/v1/tasks`: tự sinh mã `TSK<YYYYMMDDHHmm><3-char>` khớp regex `/^TSK\d{12}[A-Z0-9]{3}$/`, gán `createdBy = req.user.id`, kiểm tra `type`/`assignee`/`supervisor`/`collaborators` tồn tại (`400`), kiểm tra `deadline >= startDate` (`400`), kiểm tra `progress` `0..100`, trả `201`.
  - `PUT /api/v1/tasks/:id`: mọi nhân viên `Active` đều cập nhật được (`200`), không cho sửa `id`/`createdBy`/`createdAt`, trả `404` khi không tồn tại.
  - `DELETE /api/v1/tasks/:id`:
    - `BoD` xóa được task của người khác -> `200`.
    - Nhân viên `Dev` xóa được task do chính mình tạo (`createdBy === req.user.id`) -> `200`.
    - Nhân viên `Dev` cố xóa task của người khác -> `403 FORBIDDEN`.
    - Không tìm thấy task -> `404 TASK_NOT_FOUND`.
- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd backend; npx vitest run tests/unit/tasks.test.js`
- [x] **Step 3: Triển khai `tasks.validator.js`, `tasks.service.js`, `tasks.controller.js`, `tasks.routes.js` và mount vào `app.js`**
  - Helper `generateTaskId()`: tạo `TSK` + `YYYYMMDDHHmm` theo múi giờ UTC+7 + 3 ký tự ngẫu nhiên từ `crypto.randomBytes` (`A-Z0-9`).
  - Helper `enrichCollaborators(tasks)`: batch query `prisma.user.findMany` 1 lần duy nhất (tránh N+1 query theo `rules/DATABASE.md` §4!) để map `collaboratorUsers` cho toàn bộ trang danh sách.
  - Helper `buildUrgentDueWhere(now)`: `{ status: { in: ['To_Do', 'In_Progress'] }, OR: [{ priority: { in: ['High', 'Urgent'] } }, { deadline: { lte: twoDaysFromTodayUtcDate } }] }`.
  - Helper `normalizeStatusAndProgress(status, progress)`: áp dụng đúng quy tắc đồng bộ 2 chiều `0% -> To_Do` (giữ `Draft` nếu đang là `Draft`), `1..99% -> In_Progress`, `100% -> Completed`, và đảm bảo `Completed -> 100`, `Draft/To_Do -> 0`.
  - Đặt `/options/types` và `/options/employees` trước `/:id`.
- [x] **Step 4: Chạy toàn bộ Backend test suite xác nhận pass (TDD Green)**
  - Chạy: `cd backend; npm test`

---

### Task 3: Frontend Reusable Searchable Dropdowns (`SearchableSelect` & `MultiSearchableSelect`) + Navigation

**Files:**
- Create: `frontend/src/components/ui/SearchableSelect.jsx`
- Create: `frontend/src/components/ui/MultiSearchableSelect.jsx`
- Create: `frontend/src/components/ui/SearchableSelect.test.jsx`
- Modify: `frontend/src/layouts/MainLayout.jsx` (thêm mục điều hướng `Danh sách công việc` `/tasks` hiển thị cho mọi nhân viên `Active`)
- Modify: `frontend/src/app/App.jsx` (thêm route `/tasks` -> `<TasksPage />` bên trong `<ProtectedRoute>` + `<MainLayout>`)

**Interfaces:**
- Produces:
  - `<SearchableSelect options={[{ value, label, sublabel?, searchText? }]} value onChange placeholder searchPlaceholder allowClear clearLabel disabled error />`
  - `<MultiSearchableSelect options={[{ value, label, sublabel?, searchText? }]} value={string[]} onChange placeholder searchPlaceholder disabled error />`
  - Cả 2 đều hỗ trợ lọc nhanh tiếng Việt không phân biệt dấu (`NFD` + `đ -> d`), đóng bằng click ngoài & `Escape`.

- [x] **Step 1: Viết unit test cho `SearchableSelect` và `MultiSearchableSelect` (TDD Red)**
  - Kiểm tra lọc nhanh tiếng Việt không dấu (`"hiep"` -> `"Hiệp Nguyễn"`, `"hoa don"` -> `"Hoá đơn"`), chọn 1 giá trị, chọn nhiều giá trị + gỡ tag, đóng bằng `Escape`/click ngoài.
- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd frontend; npx vitest run src/components/ui/SearchableSelect.test.jsx`
- [x] **Step 3: Triển khai `SearchableSelect.jsx`, `MultiSearchableSelect.jsx`, cập nhật `MainLayout.jsx` & `App.jsx`**
- [x] **Step 4: Chạy test xác nhận pass (TDD Green)**

---

### Task 4: Frontend Tasks Feature (`TasksPage`, `TasksTable`, `TaskFormModal`)

**Files:**
- Create: `frontend/src/features/tasks/constants/taskOptions.js` (`TASK_PRIORITY_OPTIONS` gồm `Low`/`Thấp`, `Medium`/`Trung bình`, `High`/`Cao`, `Urgent`/`Khẩn cấp`; `TASK_STATUS_OPTIONS` gồm `Draft (Nháp)`, `To Do (Chờ)`, `In Progress (Đang làm)`, `Completed (Hoàn thành)`; `TASK_TABS`; helpers format ngày `DD/MM/YYYY`, `HH:mm - DD/MM/YYYY`, badge styles)
- Create: `frontend/src/features/tasks/api/tasksApi.js` (`getTasksApi`, `getTaskTypesApi`, `getTaskEmployeesApi`, `getTaskByIdApi`, `createTaskApi`, `updateTaskApi`, `deleteTaskApi`)
- Create: `frontend/src/features/tasks/schemas/taskSchemas.js` (`taskFormSchema`)
- Create: `frontend/src/features/tasks/components/TaskFormModal.jsx` (dùng chung cho cả `Tạo công việc mới` như ảnh 2 và `Cập nhật công việc` như ảnh 3)
- Create: `frontend/src/features/tasks/components/TasksTable.jsx` (đúng bố cục ảnh 1 + click vào dòng mở cập nhật + nút xóa cho `BoD` hoặc người tạo)
- Create: `frontend/src/features/tasks/pages/TasksPage.jsx`
- Create: `frontend/src/features/tasks/pages/TasksPage.test.jsx`

**Interfaces:**
- Consumes: `useAuth()`, `tasksApi`, `SearchableSelect`, `MultiSearchableSelect`, `react-hook-form`, `@hookform/resolvers/zod`, `lucide-react`.
- Produces: Trang `/tasks` hoàn chỉnh bám sát 3 ảnh giao diện.

- [x] **Step 1: Viết component tests trong `frontend/src/features/tasks/pages/TasksPage.test.jsx` (TDD Red)**
  - Hiển thị tiêu đề `Danh sách công việc`, 5 tab thống kê với đúng số lượng (`Toàn bộ`, `Gấp - Đến hạn`, `Đang làm`, `Chờ xử lý`, `Hoàn thành`), thanh tìm kiếm, nút làm mới và nút `+ Tạo công việc`.
  - Chuyển tab (`Gấp - Đến hạn`, `Đang làm`, `Chờ xử lý`, `Hoàn thành`) gọi lại `getTasksApi` với `tab` tương ứng.
  - Mở modal `Tạo công việc mới`: chọn `Loại công việc` qua ô lọc nhanh, chọn `Độ ưu tiên` 4 mức (`Thấp`, `Trung bình`, `Cao`, `Khẩn cấp`), chọn `Người thực hiện`, `Người giám sát`, `Người phối hợp` (nhiều người qua ô lọc nhanh), chỉnh `Tiến độ (%)`, submit gọi `createTaskApi` và làm mới bảng.
  - Click vào 1 dòng công việc -> gọi `getTaskByIdApi(id)` mở modal `Cập nhật công việc` hiển thị `Người tạo` & `Ngày tạo` -> submit gọi `updateTaskApi`.
  - Phân quyền nút Xóa trên FE: `BoD` thấy nút xóa trên mọi dòng; nhân viên `Dev` chỉ thấy nút xóa trên dòng có `createdBy === user.id` (không thấy trên dòng người khác); click nút xóa không mở modal cập nhật mà mở hộp thoại xác nhận và gọi `deleteTaskApi`.
- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd frontend; npx vitest run src/features/tasks/pages/TasksPage.test.jsx`
- [x] **Step 3: Triển khai đầy đủ `frontend/src/features/tasks/`**
  - `TaskFormModal.jsx`: bám sát ảnh 2 & 3 — `Tiêu đề công việc *`, `Loại công việc` (`<SearchableSelect />`), `Độ ưu tiên` (`Thấp`/`Trung bình`/`Cao`/`Khẩn cấp`), `Mô tả công việc`, `Người thực hiện` (`<SearchableSelect />`), `Người giám sát` (`<SearchableSelect allowClear clearLabel="Không có" />`), `Người phối hợp` (`<MultiSearchableSelect />`), `Ngày bắt đầu thực hiện`, `Thời gian dự kiến (Giờ)`, `Hạn hoàn thành (Deadline)` (chữ cam nổi bật), `Trạng thái hiện tại` (`Draft (Nháp)`..`Completed (Hoàn thành)`), `Tiến độ (%)` (range slider 0-100%), header `Cập nhật công việc` có dòng `Người tạo` & `Ngày tạo`.
  - `TasksTable.jsx`: bám sát ảnh 1 — chọn `Hiển thị 10/20/50 dòng`, cột `ID` (mã xanh + pill deadline đỏ có icon đồng hồ), `CÔNG VIỆC`, `NGƯỜI THỰC HIỆN`, `NGƯỜI PHỐI HỢP`, `GIÁM SÁT`, `TRẠNG THÁI` badge, `ĐỘ ƯU TIÊN` badge, `TIẾN ĐỘ` progress bar + %, `THAO TÁC` (nút Xóa chỉ hiện cho `BoD` hoặc người tạo), click cả dòng (`cursor-pointer hover:bg-slate-50`) để mở cập nhật, phân trang đầy đủ.
- [x] **Step 4: Chạy toàn bộ Frontend test suite & production build (TDD Green)**
  - Chạy: `cd frontend; npm test; npm run build`

---

### Task 5: Cập nhật Enum PostgreSQL An Toàn, Security Review & Docker Live E2E (Parallel Subagents)

**Files:**
- Verify: Schema PostgreSQL (`task_types` giữ nguyên đủ 23 dòng, `tasks` dùng `TaskPriority` mới), Backend, Frontend và Docker Compose stack.

- [x] **Step 1: Subagent Kiểm toán Bảo mật & Code Review**
  - Xác minh schema giữ đúng số cột (`users` 12, `task_types` 4, `tasks` 24), không N+1 query, `DELETE /api/v1/tasks/:id` chặn `403` cho user thường xóa task người khác, `options/employees` không lộ dữ liệu nhạy cảm.
- [x] **Step 2: Subagent Docker Rebuild, Migration Enum an toàn & Live E2E (`http://localhost`)**
  - Chuyển đổi an toàn enum PostgreSQL trên `blc_postgres` (giữ nguyên 100% 23 dòng `task_types`), chạy `docker compose up -d --build`.
  - Kiểm thử E2E thực tế:
    1. `GET /api/v1/tasks/options/types` -> 23 loại công việc.
    2. `GET /api/v1/tasks/options/employees` -> danh sách nhân viên Active rút gọn.
    3. `POST /api/v1/tasks` (tạo 1 task bởi `BLC-001` `BoD` và 1 task bởi `BLC-002` `Dev`) -> kiểm tra `ID` đúng dạng `TSK<YYYYMMDDHHmm><3-char>`, `Priority` (`High`, `Urgent`, `Medium`, `Low`), `Collaborators` JSON array.
    4. `GET /api/v1/tasks` -> kiểm tra đúng `meta.counts` cho 5 tab (`Toàn bộ`, `Gấp - Đến hạn`, `Đang làm`, `Chờ xử lý`, `Hoàn thành`).
    5. `GET /api/v1/tasks/:id` & `PUT /api/v1/tasks/:id` -> cập nhật bởi nhân viên Active thành công (`200`).
    6. `DELETE /api/v1/tasks/:id`: `BLC-002` (`Dev`) cố xóa task do `BLC-001` tạo -> bị chặn **403 FORBIDDEN**; `BLC-002` xóa task của chính mình -> **200 OK**; `BLC-001` (`BoD`) xóa task còn lại -> **200 OK** (dọn sạch dữ liệu E2E test để DB sạch sẽ).
    7. Kiểm tra `GET http://localhost/tasks` -> **200 OK**.
- [x] **Step 3: Báo cáo hoàn thành & chờ bạn duyệt trước khi commit**
