# Employee Management Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended — chạy nhiều subagent song song theo quy tắc trong `AGENTS.md`) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng trang **Quản lý Nhân viên** (`Users Management`) đầy đủ cho vai trò `BoD` với bảo mật phân quyền 2 lớp (Frontend + Backend), hỗ trợ xem danh sách phân trang/tìm kiếm/lọc theo bộ phận/sắp xếp, thêm nhân viên mới (bỏ tạo mật khẩu random — dùng Số điện thoại làm mật khẩu mặc định), xem chi tiết & cập nhật nhân viên, và khóa/mở khóa tài khoản.

**Architecture:**
- **Backend:** Bổ sung middleware phân quyền `authorize(...allowedRoles)` kiểm tra trực tiếp `role` và `status` mới nhất từ PostgreSQL (không chỉ dựa vào JWT payload), gắn bảo vệ cho toàn bộ module `backend/src/modules/users/` (`users.validator.js` -> `users.routes.js` -> `users.controller.js` -> `users.service.js`). Tự động đồng bộ sequence `users_id_seq` trong transaction khi tạo mới để tránh xung đột mã `BLC-XXX` với dữ liệu seed; băm số điện thoại bằng `bcrypt` làm `hashPassword`.
- **Frontend:** Tách khung giao diện chung `MainLayout.jsx` (Sidebar + Header + `UserMenuDropdown` + `ChangePasswordModal`) dùng chung cho `DashboardPage` (`/`) và `UsersPage` (`/users`). Bảo vệ route `/users` bằng `RoleProtectedRoute` (`allowedRoles={['BoD']}`) và ẩn hoàn toàn menu `Quản lý Nhân viên` khỏi Sidebar với các vai trò không phải `BoD`. Toàn bộ module nhân sự nằm gọn trong `frontend/src/features/users/` gồm `usersApi.js`, `userSchemas.js`, `CreateUserModal.jsx`, `UpdateUserModal.jsx`, `UsersTable.jsx`, và `UsersPage.jsx`.

**Tech Stack:** Express, Prisma, PostgreSQL (`users_id_seq`), Zod, `bcryptjs`, React, React Router v6, React Hook Form, Tailwind CSS, Lucide React, Vitest, React Testing Library, Supertest.

**Spec:** [AGENTS.md](file:///d:/blc_admin/AGENTS.md), [docs/SECURITY.md](file:///d:/blc_admin/docs/SECURITY.md), [docs/API_CONVENTIONS.md](file:///d:/blc_admin/docs/API_CONVENTIONS.md), [docs/UI_UX.md](file:///d:/blc_admin/docs/UI_UX.md), [rules/BACKEND.md](file:///d:/blc_admin/rules/BACKEND.md), [rules/FRONTEND.md](file:///d:/blc_admin/rules/FRONTEND.md), [rules/DATABASE.md](file:///d:/blc_admin/rules/DATABASE.md).

## Global Constraints
- **Strict Schema Integrity:** Bảng `users` giữ nguyên vẹn đúng 12 thuộc tính trong `backend/prisma/schema.prisma` (`id`, `name`, `firstName`, `email`, `phone`, `dept`, `role`, `status`, `lastLoginTime`, `maxOffDays`, `hashPassword`, `github`), **TUYỆT ĐỐI KHÔNG thêm bất kỳ cột hoặc bảng nào khác**.
- **Two-Layer Authorization (`BoD` Only):**
  - **Frontend:** Ẩn mục `Quản lý Nhân viên` trên Sidebar nếu `user?.role !== 'BoD'`; bọc route `/users` bằng `<RoleProtectedRoute allowedRoles={['BoD']} />` (user không phải `BoD` truy cập trực tiếp URL `/users` nhận giao diện `403 Không có quyền truy cập` và không gọi API `/api/v1/users`).
  - **Backend:** Mọi endpoint dưới `/api/v1/users` bắt buộc đi qua `authenticate` + `authorize('BoD')` (kiểm tra `role === 'BoD'` và `status === 'Active'` trực tiếp từ DB).
- **Default Password Policy (Create User):**
  - **Bỏ hoàn toàn** hộp tạo mật khẩu tạm thời ngẫu nhiên (`MẬT KHẨU TẠM THỜI` random).
  - Bắt buộc nhập `Số điện thoại` (tối thiểu 6 ký tự, tối đa 20 ký tự, chỉ chứa số/dấu `+`/khoảng trắng) và tự động băm `Phone` (đã trim) bằng `bcrypt` (`hashPassword`) để lưu vào `HashPassword`.
- **Self-Protection Guard:** `BoD` không được tự khóa (`status !== 'Active'`) hoặc tự hạ quyền (`role !== 'BoD'`) tài khoản của chính mình (`req.user.id`).
- **Response & Output Minimization:** Tuyệt đối không trả về `hashPassword` trong bất kỳ API nào (dùng `USER_PUBLIC_SELECT` tường minh). Tuân thủ envelope `{ success, data, meta }`.
- **Table & Modal UI Fidelity:**
  - **Thứ tự mặc định của bảng:** Bảng luôn hiển thị **sắp xếp theo mã nhân viên (`ID`) tăng dần** (`sortBy = 'id'`, `sortOrder = 'asc'`, ví dụ `BLC-001` -> `BLC-002` -> ... -> `BLC-008` -> `BLC-009`).
  - Bảng danh sách bám đúng thiết kế ảnh 1: tiêu đề `Quản lý Nhân viên`, nút xanh `+ Thêm nhân viên`, thanh tìm kiếm `Tìm theo tên, email, SĐT hoặc ID...`, lọc `LỌC THEO BỘ PHẬN`, chọn số dòng hiển thị (`10`/`20`/`50`), phân trang `Hiển thị X đến Y trong tổng số Z dòng` + `Trước / 1 2 3 / Tiếp`.
  - Hiển thị chính xác nhãn cột: **`BỘ PHẬN` = `Dept`** (`BoD`, `IT`, `Sale`, `Finance`) và **`VAI TRÒ` = `Role`** (`BoD`, `Manager`, `Dev`, `IT Support`, `Sale`, `Staff`, `Finance`, `Marketing`), badge trạng thái `ACTIVE` (xanh) / `LOCKED` (vàng), 2 thao tác: icon mắt (Xem chi tiết & Cập nhật) và icon ổ khóa (Khóa/Mở khóa kèm xác nhận).
  - Modal `Thêm nhân viên mới` bám đúng ảnh 2 (Mã nhân viên tự tăng read-only preview, Họ và tên, Email, Số điện thoại, Bộ phận, Chức vụ, Trạng thái, nút `Hủy` / `Tạo tài khoản` — bỏ phần mật khẩu random).
  - Modal `Cập nhật nhân viên` bám đúng ảnh 3 (Họ và tên full-width, Email + Số điện thoại, Bộ phận + Chức vụ + Trạng thái, nút `Hủy` / `Cập nhật`; mở lên tải dữ liệu chi tiết từ `GET /api/v1/users/:id`).
- **Git & Execution Rules:**
  - Chạy nhiều subagent song song khi thực thi kế hoạch theo `AGENTS.md`.
  - Chỉ `git commit` sau khi người dùng kiểm tra và duyệt.

## Review Focus
1. **Xung đột Sequence `users_id_seq` với Seed IDs (`BLC-001`, `BLC-008`):** Seed chèn cứng ID `BLC-008` mà không tăng `users_id_seq`, nên nếu tạo user mới trực tiếp sẽ bị lỗi trùng khóa chính `BLC-001`. Phải đồng bộ `setval('users_id_seq', max_num, true)` trong transaction trước khi `prisma.user.create`, đảm bảo mã kế tiếp luôn sinh `BLC-009`, `BLC-010`...
2. **Leo thang đặc quyền & Token cũ sau khi bị hạ quyền/khóa:** User có JWT cũ mang `role: 'BoD'` nhưng vừa bị đổi role thành `Dev` hoặc bị `Locked` trong DB -> `authorize('BoD')` phải truy vấn DB và trả về `403 FORBIDDEN` / `403 ACCOUNT_INACTIVE`, không tin mù quáng vào JWT payload.
3. **BoD tự khóa hoặc tự hạ quyền chính mình:** Gửi `PATCH /api/v1/users/:selfId/status` (`Locked`) hoặc `PUT /api/v1/users/:selfId` (`role: 'Dev'` hoặc `status: 'Locked'`) -> Backend trả về `400 CANNOT_MODIFY_OWN_ACCESS` và không cập nhật DB; Frontend disable nút khóa trên dòng của chính mình và khóa chỉnh sửa `role`/`status` khi mở modal của chính mình.
4. **Trùng Email khi Tạo mới / Cập nhật & Không ghi đè mật khẩu khi sửa SĐT:** Tạo mới hoặc đổi email sang email đã tồn tại ở nhân viên khác -> trả về `409 EMAIL_ALREADY_EXISTS`; cập nhật `phone` ở màn `Cập nhật nhân viên` giữ nguyên `hashPassword` hiện tại (không reset mật khẩu ngoài ý muốn).
5. **Prisma Enum `IT_Support` <-> UI Label `IT Support`:** Enum trong Prisma là `IT_Support` (`@map("IT Support")`), Frontend phải gửi `'IT_Support'` lên API và hiển thị nhãn `'IT Support'` thân thiện trên bảng & dropdown, không gây lỗi validation 400.

---

### Task 1: Backend Authorization Middleware (`authorize('BoD')`)

**Files:**
- Create: `backend/src/middlewares/authorize.middleware.js`
- Create: `backend/tests/unit/authorize.middleware.test.js`

**Interfaces:**
- Consumes: `req.user` (từ `authenticate` middleware), `prisma.user`, `AppError`.
- Produces: `authorize(...allowedRoles)` Express middleware xác thực `role` & `status === 'Active'` mới nhất từ DB và gán lại `req.user.role = dbUser.role`.

- [x] **Step 1: Viết unit test cho `authorize` middleware (TDD Red)**
  - Tạo `backend/tests/unit/authorize.middleware.test.js`:
    - Không có `req.user` -> gọi `next(AppError 401 UNAUTHORIZED)`.
    - User không còn tồn tại trong DB -> gọi `next(AppError 401 UNAUTHORIZED)`.
    - User trong DB có `status !== 'Active'` (ví dụ `Locked`) -> gọi `next(AppError 403 ACCOUNT_INACTIVE)`.
    - User trong DB có `role: 'Dev'` khi route yêu cầu `authorize('BoD')` (kể cả khi JWT cũ ghi `BoD`) -> gọi `next(AppError 403 FORBIDDEN)`.
    - User trong DB có `role: 'BoD'` và `status: 'Active'` -> gọi `next()` không có lỗi.

- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd backend; npx vitest run tests/unit/authorize.middleware.test.js`
  - Expected: FAIL vì `authorize.middleware.js` chưa tồn tại.

- [x] **Step 3: Triển khai `backend/src/middlewares/authorize.middleware.js`**
  - Export `authorize(...allowedRoles)`: truy vấn `prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, role: true, status: true } })`, kiểm tra tồn tại -> `Active` -> `allowedRoles.includes(user.role)`, gọi `next()`.

- [x] **Step 4: Chạy test xác nhận pass (TDD Green)**
  - Chạy: `cd backend; npx vitest run tests/unit/authorize.middleware.test.js`
  - Expected: 5/5 tests PASS.

---

### Task 2: Backend Users Module — Validators, Service, Controller & Routes (`/api/v1/users`)

**Files:**
- Create: `backend/src/modules/users/users.validator.js`
- Create: `backend/src/modules/users/users.service.js`
- Create: `backend/src/modules/users/users.controller.js`
- Create: `backend/src/modules/users/users.routes.js`
- Modify: `backend/src/app.js` (gắn `app.use('/api/v1/users', usersRoutes)`)
- Create: `backend/tests/unit/users.test.js`

**Interfaces:**
- Consumes: `authenticate`, `authorize('BoD')`, `prisma`, `hashPassword` từ `utils/hash.js`, `AppError`.
- Produces:
  - `GET /api/v1/users?search=&dept=&status=&page=1&limit=10&sortBy=id&sortOrder=asc` -> `{ success: true, data: { items }, meta: { page, limit, total, totalPages } }`
  - `GET /api/v1/users/next-id` -> `{ success: true, data: { nextId: 'BLC-XXX' }, meta: {} }`
  - `GET /api/v1/users/:id` -> `{ success: true, data: { user }, meta: {} }`
  - `POST /api/v1/users` (`{ name, email, phone, dept, role, status }`) -> `201` `{ success: true, data: { user }, meta: {} }`
  - `PUT /api/v1/users/:id` (`{ name, email, phone, dept, role, status }`) -> `200` `{ success: true, data: { user }, meta: {} }`
  - `PATCH /api/v1/users/:id/status` (`{ status: 'Active' | 'Locked' }`) -> `200` `{ success: true, data: { user }, meta: {} }`

- [x] **Step 1: Viết bộ unit/route tests toàn diện trong `backend/tests/unit/users.test.js` (TDD Red)**
  - Bảo mật phân quyền:
    - Không có token -> `401 UNAUTHORIZED` trên `GET /api/v1/users` và `POST /api/v1/users`.
    - Token của `Dev` / `Manager` / `Sale` -> `403 FORBIDDEN` trên mọi endpoint `/api/v1/users/*`.
    - Token `BoD` nhưng DB đã đổi sang `Locked` -> `403 ACCOUNT_INACTIVE`.
  - Danh sách & tìm kiếm/lọc/phân trang (`GET /api/v1/users`):
    - Trả về danh sách có phân trang (`meta.page`, `meta.limit`, `meta.total`, `meta.totalPages`), không lộ `hashPassword`.
    - Áp dụng bộ lọc `search`, `dept`, `sortBy`, `sortOrder` và giới hạn `limit <= 100`.
  - Lấy mã kế tiếp (`GET /api/v1/users/next-id`):
    - Khi max ID hiện tại là `BLC-008` -> trả về `BLC-009`.
  - Xem chi tiết (`GET /api/v1/users/:id`):
    - Trả về `200` user không có `hashPassword`; trả về `404 USER_NOT_FOUND` nếu không tồn tại.
  - Tạo nhân viên mới (`POST /api/v1/users`):
    - Tạo thành công (`201`): đồng bộ sequence `users_id_seq`, tách `firstName` từ `name`, băm `phone` bằng bcrypt (`$2...`) lưu vào `hashPassword`, không nhận/lộ `hashPassword` trong response.
    - Trùng email -> `409 EMAIL_ALREADY_EXISTS`.
    - Validation fail (thiếu phone, email sai định dạng, role/dept không hợp lệ) -> `400 VALIDATION_ERROR`.
  - Cập nhật nhân viên (`PUT /api/v1/users/:id`):
    - Cập nhật thành công (`200`) các trường `name`, `firstName`, `email`, `phone`, `dept`, `role`, `status`; **không** ghi đè `hashPassword`.
    - Trùng email với người khác -> `409 EMAIL_ALREADY_EXISTS`.
    - BoD cố tự khóa hoặc tự hạ role của chính mình -> `400 CANNOT_MODIFY_OWN_ACCESS`.
    - Không tìm thấy user -> `404 USER_NOT_FOUND`.
  - Khóa / Mở khóa nhanh (`PATCH /api/v1/users/:id/status`):
    - Đổi `Active` <-> `Locked` thành công (`200`).
    - BoD tự khóa chính mình -> `400 CANNOT_MODIFY_OWN_ACCESS`.

- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd backend; npx vitest run tests/unit/users.test.js`
  - Expected: FAIL (routes trả về 404).

- [x] **Step 3: Triển khai `users.validator.js`, `users.service.js`, `users.controller.js`, `users.routes.js` và gắn vào `app.js`**
  - `users.validator.js`: định nghĩa `DEPT_VALUES = ['IT', 'Sale', 'Finance', 'BoD']`, `ROLE_VALUES = ['BoD', 'Manager', 'Dev', 'Sale', 'IT_Support', 'Staff', 'Finance', 'Marketing']`, `STATUS_VALUES = ['Active', 'Locked']`, `listUsersQuerySchema`, `createUserSchema`, `updateUserSchema`, `updateUserStatusSchema`.
  - `users.service.js`:
    - Khai báo `USER_PUBLIC_SELECT` (11 trường, loại trừ `hashPassword`).
    - Helper `extractFirstName(fullName)`: lấy từ đầu tiên sau khi `trim()`.
    - Helper `syncUserIdSequence(tx)`: chạy `SELECT setval('users_id_seq', COALESCE((SELECT MAX(CAST(SUBSTRING("ID" FROM 5) AS INTEGER)) FROM users WHERE "ID" ~ '^BLC-[0-9]+$'), 0), true)`.
    - Helper `getNextEmployeeId()`: truy vấn max numeric ID và trả về `'BLC-' + String(max + 1).padStart(3, '0')`.
    - `createUser`: kiểm tra email trùng (normalized lowercase) -> `409`; hash `phone` bằng `hashPassword(phone)`; trong `prisma.$transaction` gọi `syncUserIdSequence(tx)` rồi `tx.user.create(...)`.
    - `updateUser`: kiểm tra tồn tại -> chặn self-demote/self-lock -> kiểm tra email trùng (`id !== userId`) -> `prisma.user.update` (không đụng `hashPassword`).
    - `updateUserStatus`: kiểm tra tồn tại -> chặn self-lock -> `prisma.user.update({ data: { status } })`.
  - `users.routes.js`: `router.use(authenticate, authorize('BoD'));` trước toàn bộ 6 route (`/next-id` đặt trước `/:id`).
  - `backend/src/app.js`: mount `app.use('/api/v1/users', usersRoutes);`.

- [x] **Step 4: Chạy toàn bộ Backend test suite xác nhận pass (TDD Green)**
  - Chạy: `cd backend; npm test`
  - Expected: 100% test files và test cases PASS.

---

### Task 3: Frontend Shared Layout (`MainLayout`) & Layer-1 Route Protection (`RoleProtectedRoute`)

**Files:**
- Create: `frontend/src/components/shared/RoleProtectedRoute.jsx`
- Create: `frontend/src/layouts/MainLayout.jsx`
- Modify: `frontend/src/pages/DashboardPage.jsx` (chỉ giữ phần nội dung Dashboard, bọc trong `<MainLayout />` thông qua nested route)
- Modify: `frontend/src/app/App.jsx` (cấu hình nested layout route `/` và route bảo vệ BoD `/users`)
- Create: `frontend/src/components/shared/RoleProtectedRoute.test.jsx`
- Update: `frontend/src/pages/DashboardPage.test.jsx` (cập nhật kiểm tra trong `MainLayout` + kiểm tra ẩn/hiện menu `Quản lý Nhân viên` theo role `BoD` vs `Dev`)

**Interfaces:**
- Consumes: `useAuth()`, `UserMenuDropdown`, `ChangePasswordModal`, React Router `Outlet`, `NavLink`.
- Produces:
  - `<RoleProtectedRoute allowedRoles={['BoD']} />` (chặn truy cập trái phép, render giao diện `403 Không có quyền truy cập` + nút về Dashboard)
  - `<MainLayout />` (Sidebar có mục `Dashboard` cho tất cả và mục `Quản lý Nhân viên` chỉ hiển thị khi `user?.role === 'BoD'`; Top Navbar có `UserMenuDropdown` + `ChangePasswordModal`).

- [x] **Step 1: Viết test cho `RoleProtectedRoute` và phân quyền Sidebar (TDD Red)**
  - `RoleProtectedRoute.test.jsx`:
    - User có `role: 'BoD'` -> render được nội dung route con (`Outlet`).
    - User có `role: 'Dev'` -> KHÔNG render nội dung route con, hiển thị thông báo `Không có quyền truy cập` (`403`) và nút quay về Dashboard.
    - Chưa đăng nhập (`user: null`) -> chuyển hướng về `/login`.
  - `DashboardPage.test.jsx`:
    - Khi `role: 'BoD'` -> Sidebar hiển thị link `Quản lý Nhân viên` (`/users`).
    - Khi `role: 'Dev'` -> Sidebar **không** hiển thị link `Quản lý Nhân viên`.
    - Giữ nguyên toàn bộ 4 test hiện có cho `UserMenuDropdown` & `ChangePasswordModal`.

- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd frontend; npx vitest run src/components/shared/RoleProtectedRoute.test.jsx`
  - Expected: FAIL vì `RoleProtectedRoute.jsx` chưa tồn tại.

- [x] **Step 3: Triển khai `RoleProtectedRoute.jsx`, `MainLayout.jsx`, cập nhật `DashboardPage.jsx` và `App.jsx`**
  - `RoleProtectedRoute.jsx`: kiểm tra `isLoading`, `!isAuthenticated`, và `!allowedRoles.includes(user?.role)`.
  - `MainLayout.jsx`: trích xuất Sidebar & Top Navbar từ `DashboardPage.jsx`, dùng `NavLink` cho `/` (`Dashboard`) và `/users` (`Quản lý Nhân viên` — chỉ render khi `user?.role === 'BoD'`), đặt `<Outlet />` cho nội dung trang.
  - `DashboardPage.jsx`: giữ phần nội dung trang Dashboard gọn nhẹ.
  - `App.jsx`: cấu hình `<Route element={<ProtectedRoute />}><Route element={<MainLayout />}>` chứa `<Route path="/" element={<DashboardPage />} />` và `<Route element={<RoleProtectedRoute allowedRoles={['BoD']} />}><Route path="/users" element={<UsersPage />} /></Route>`.

- [x] **Step 4: Chạy test xác nhận pass**
  - Chạy: `cd frontend; npm test`
  - Expected: PASS (chạy sau khi `UsersPage` placeholder hoặc Task 4 hoàn tất).

---

### Task 4: Frontend Users Feature — API, Schemas, Modals & Management Page

**Files:**
- Create: `frontend/src/features/users/constants/userOptions.js` (danh sách `DEPT_OPTIONS`, `ROLE_OPTIONS` có map `IT_Support` -> `'IT Support'`, `STATUS_OPTIONS`, helper badge styles)
- Create: `frontend/src/features/users/api/usersApi.js` (`getUsersApi`, `getNextUserIdApi`, `getUserByIdApi`, `createUserApi`, `updateUserApi`, `updateUserStatusApi`)
- Create: `frontend/src/features/users/schemas/userSchemas.js` (`createUserSchema`, `updateUserSchema`)
- Create: `frontend/src/features/users/components/CreateUserModal.jsx`
- Create: `frontend/src/features/users/components/UpdateUserModal.jsx`
- Create: `frontend/src/features/users/components/UsersTable.jsx`
- Create: `frontend/src/features/users/pages/UsersPage.jsx`
- Create: `frontend/src/features/users/pages/UsersPage.test.jsx`

**Interfaces:**
- Consumes: `apiClient`, `useAuth()`, `react-hook-form`, `@hookform/resolvers/zod`, `lucide-react`.
- Produces:
  - `UsersPage` tại route `/users` (chỉ `BoD` thấy và truy cập được).
  - `CreateUserModal` (đúng bố cục ảnh 2, **không có** phần mật khẩu random, có ghi chú mật khẩu mặc định là SĐT).
  - `UpdateUserModal` (đúng bố cục ảnh 3, nạp chi tiết từ `GET /api/v1/users/:id`, cập nhật qua `PUT /api/v1/users/:id`).

- [x] **Step 1: Viết component tests trong `frontend/src/features/users/pages/UsersPage.test.jsx` (TDD Red)**
  - Kiểm tra hiển thị tiêu đề `Quản lý Nhân viên`, nút `+ Thêm nhân viên`, thanh tìm kiếm, bộ lọc bộ phận, danh sách nhân viên từ `getUsersApi`, badge `ACTIVE` / `LOCKED` và phân trang.
  - Kiểm tra mở modal `Thêm nhân viên mới`: hiển thị Mã nhân viên preview (`BLC-009`), Họ và tên, Email, Số điện thoại, Bộ phận, Chức vụ, Trạng thái; **xác nhận không có phần mật khẩu tạm thời random**; submit hợp lệ gọi `createUserApi` và làm mới danh sách.
  - Kiểm tra click icon mắt trên 1 dòng nhân viên -> gọi `getUserByIdApi` và mở modal `Cập nhật nhân viên` với dữ liệu sẵn có -> submit gọi `updateUserApi` và làm mới danh sách.
  - Kiểm tra click icon ổ khóa trên nhân viên khác -> mở xác nhận và gọi `updateUserStatusApi` đổi `Active` <-> `Locked`; trên dòng của chính BoD đang đăng nhập thì nút khóa bị disable.
  - Kiểm tra lọc theo Bộ phận và tìm kiếm gọi lại `getUsersApi` với query tương ứng.

- [x] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd frontend; npx vitest run src/features/users/pages/UsersPage.test.jsx`
  - Expected: FAIL vì các module trong `features/users/` chưa tồn tại.

- [x] **Step 3: Triển khai đầy đủ `features/users/`**
  - `userOptions.js`: constants cho Dept, Role (hiển thị `IT Support` cho `IT_Support`), Status (`Active`, `Locked`) và helper format badge.
  - `usersApi.js`: 6 hàm gọi Axios qua `apiClient`.
  - `userSchemas.js`: `createUserSchema` (bắt buộc `name`, `email`, `phone` >= 6 ký tự, `dept`, `role`, `status`) và `updateUserSchema`.
  - `CreateUserModal.jsx`: bám sát ảnh 2 — header icon `UserPlus`, lưới 2 cột (Mã nhân viên read-only, Họ và tên; Email, Số điện thoại), lưới 3 cột (Bộ phận, Chức vụ, Trạng thái), dòng chú thích nhỏ mật khẩu mặc định là số điện thoại (**không có box mật khẩu random**), nút `Hủy` & `Tạo tài khoản` (disable khi submitting, hỗ trợ ESC).
  - `UpdateUserModal.jsx`: bám sát ảnh 3 — header icon `UserCog`, `HỌ VÀ TÊN` full-width, `EMAIL` + `SỐ ĐIỆN THOẠI` 2 cột, `BỘ PHẬN (DEPT)` + `CHỨC VỤ (ROLE)` + `TRẠNG THÁI` 3 cột (disable đổi Role/Status nếu `targetUser.id === currentUser.id`), nút `Hủy` & `Cập nhật`.
  - `UsersTable.jsx`: bảng có sort theo cột, avatar chữ cái đầu nền xanh nhạt, Email + SĐT xếp 2 dòng, badge `BỘ PHẬN`, `VAI TRÒ`, `TRẠNG THÁI` (`ACTIVE` xanh / `LOCKED` vàng), nút Eye (xem & sửa) và Lock/Unlock (khóa/mở khóa có dialog xác nhận), thanh chọn `Hiển thị 10 dòng` và phân trang.
  - `UsersPage.jsx`: kết nối state tìm kiếm (debounce 300ms), lọc `dept`, `page`, `limit`, `sortBy`, `sortOrder`, loading/empty/error states, và 2 modal Create/Update + modal xác nhận Khóa/Mở khóa.

- [x] **Step 4: Chạy toàn bộ Frontend test suite & production build (TDD Green)**
  - Chạy: `cd frontend; npm test; npm run build`
  - Expected: 100% test PASS và `vite build` thành công.

---

### Task 5: Review bảo mật 2 lớp, Kiểm thử toàn hệ thống & Cập nhật Docker (Parallel Subagents)

**Files:**
- Verify: Toàn bộ Backend, Frontend, Security Audit và Docker Compose stack.

- [x] **Step 1: Chạy Subagent Kiểm toán Bảo mật & Code Review**
  - Xác minh:
    - Schema `users` vẫn giữ nguyên đúng 12 cột.
    - Không thể truy cập `/api/v1/users/*` bằng token của `Dev` (`duc@vietqr.vn`) — trả về `403 FORBIDDEN`.
    - Không lộ `hashPassword` trong bất kỳ API response nào.
    - BoD không thể tự khóa hoặc tự hạ quyền chính mình.
- [x] **Step 2: Chạy Subagent Docker Rebuild & E2E Live Test (`http://localhost`)**
  - Chạy `docker compose up -d --build`.
  - Kiểm thử E2E thực tế:
    1. Đăng nhập `duc@vietqr.vn` (`Dev`) -> gọi `GET /api/v1/users` -> xác nhận bị chặn **403 FORBIDDEN**.
    2. Đăng nhập `thinh@vietqr.vn` (`BoD`) -> gọi `GET /api/v1/users` -> **200 OK** (thấy danh sách nhân viên).
    3. Gọi `GET /api/v1/users/next-id` -> **200 OK** (`BLC-009`).
    4. Tạo nhân viên test mới `POST /api/v1/users` (SĐT làm mật khẩu mặc định) -> **201 Created** (`BLC-009`).
    5. Đăng nhập bằng tài khoản nhân viên mới với mật khẩu = SĐT -> **200 OK**.
    6. Cập nhật nhân viên `PUT /api/v1/users/BLC-009` -> **200 OK**.
    7. Khóa nhân viên `PATCH /api/v1/users/BLC-009/status` (`Locked`) -> **200 OK** -> thử đăng nhập lại bị chặn **403 ACCOUNT_INACTIVE**.
    8. Dọn sạch tài khoản test tạm `BLC-009` (hoặc giữ database sạch theo trạng thái chuẩn) và xác nhận toàn bộ container healthy.
- [x] **Step 3: Chạy toàn bộ test suite lần cuối & báo cáo chờ duyệt commit**
  - Giữ trạng thái chưa commit cho tới khi người dùng kiểm tra trên trình duyệt và xác nhận duyệt.
