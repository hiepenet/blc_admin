# Login Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng chức năng đăng nhập (Login) hoàn chỉnh từ Backend (REST API, JWT, Rate Limiting, xác thực SHA-256/bcrypt, cập nhật `Last_Login_Time`) đến Frontend (Form đăng nhập, React Hook Form, Zod validation, Tailwind UI, Auth State & Protected Routes).

**Architecture:** 
- Backend: Module `auth` theo kiến trúc phân lớp (`auth.validator.js` -> `auth.routes.js` -> `auth.controller.js` -> `auth.service.js`). Ký JWT token khi đăng nhập thành công và gửi qua HTTP-Only Cookie + JSON response. Cập nhật trường `Last_Login_Time` trong PostgreSQL.
- Frontend: Feature `features/auth/` với React Router, React Hook Form + Zod, Axios API client, và AuthContext/Store quản lý trạng thái phiên đăng nhập.

**Tech Stack:** Express, Prisma, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `crypto` (SHA-256 legacy verification), `express-rate-limit`, `cookie-parser`, React, Tailwind CSS, Lucide React, Vitest.

**Spec:** [docs/SECURITY.md](file:///d:/blc_admin/docs/SECURITY.md), [docs/API_CONVENTIONS.md](file:///d:/blc_admin/docs/API_CONVENTIONS.md), [rules/BACKEND.md](file:///d:/blc_admin/rules/BACKEND.md), [rules/FRONTEND.md](file:///d:/blc_admin/rules/FRONTEND.md).

## Global Constraints
- Bảng `users` chỉ có đúng 12 thuộc tính, **TUYỆT ĐỐI KHÔNG thêm bất kỳ trường nào khác** vào database.
- **Tài khoản đăng nhập:** Là `Email` của nhân viên (duy nhất trong hệ thống).
- **Mật khẩu mặc định:** Khi Admin tạo tài khoản cho nhân viên, mật khẩu khởi tạo mặc định chính là **Số điện thoại (`Phone`)** của nhân viên đó (được băm và lưu vào trường `HashPassword`).
- Không để lộ `HashPassword`, stack traces hay database errors ra client.
- Áp dụng Rate Limiting chống Brute-force trên endpoint `/api/v1/auth/login`.
- Không phân biệt thông báo lỗi giữa "email không tồn tại" và "sai mật khẩu" (tránh lộ thông tin tài khoản theo `docs/SECURITY.md`).
- Hỗ trợ giải mã mật khẩu mã hóa bằng **SHA-256** (để tài khoản dữ liệu mẫu `duc@vietqr.vn` với hash `8d969...` đăng nhập được bằng mật khẩu `123456`), đồng thời hỗ trợ `bcrypt`.

## Review Focus
1. Sai lệch mã băm mật khẩu (SHA-256 vs bcrypt) khiến tài khoản mẫu không đăng nhập được.
2. Không cập nhật trường `Last_Login_Time` sau khi user đăng nhập thành công.
3. Rò rỉ trường `HashPassword` trong JSON response trả về cho client.
4. Trạng thái tài khoản không phải "Active" (bị vô hiệu hóa) nhưng vẫn đăng nhập được.
5. Thiếu xử lý CORS credentials / cookie khiến frontend không gửi kèm được session cookie.

---

### Task 1: Backend Authentication Core (`POST /api/v1/auth/login`)

**Files:**
- Create: `backend/src/modules/auth/auth.validator.js`
- Create: `backend/src/modules/auth/auth.service.js`
- Create: `backend/src/modules/auth/auth.controller.js`
- Create: `backend/src/modules/auth/auth.routes.js`
- Modify: `backend/src/app.js` (gắn auth routes và rate limit)
- Test: `backend/tests/unit/login.test.js`

**Interfaces:**
- Consumes: `prisma.user` từ `backend/src/database/index.js` (hoặc PrismaClient).
- Produces: Endpoint `POST /api/v1/auth/login` nhận `{ email, password }`, trả về `{ success: true, data: { user: { id, name, email, dept, role, status }, token }, meta: {} }`.

- [x] **Step 1: Viết test unit kiểm thử `POST /api/v1/auth/login` (TDD Red)**
  - Tạo `backend/tests/unit/login.test.js`:
    - Case 1: Đăng nhập thành công với email và password đúng (kiểm tra trả về user info, không có `HashPassword`, và có token).
    - Case 2: Đăng nhập thành công với mật khẩu mặc định là số điện thoại (`Phone`) của nhân viên.
    - Case 3: Đăng nhập thất bại khi sai email hoặc sai password (trả về HTTP 401).
    - Case 4: Đăng nhập thất bại khi thiếu email/password (validation error 400).
    - Case 5: Không cho phép đăng nhập nếu `status !== 'Active'`.

- [x] **Step 2: Chạy test để xác nhận test fail**
  - Chạy `npm test` trong `backend/`.

- [x] **Step 3: Triển khai `auth.validator.js`**
  - Sử dụng Zod validate `email` (format email hợp lệ) và `password` (tối thiểu 6 ký tự).

- [x] **Step 4: Triển khai `auth.service.js`**
  - Tìm user theo `email`.
  - Kiểm tra trạng thái `status === 'Active'`.
  - So khớp mật khẩu: hỗ trợ cả SHA-256 (`crypto.createHash('sha256').update(password).digest('hex')`) và `bcrypt.compare`.
  - Cập nhật `lastLoginTime = new Date()`.
  - Tạo JWT token (`jwt.sign({ id: user.id, email: user.email, role: user.role }, secret, { expiresIn: '1d' })`).
  - Trả về thông tin user sạch (loại trừ `HashPassword`).

- [x] **Step 5: Triển khai `auth.controller.js` & `auth.routes.js`**
  - Gắn `express-rate-limit` (tối đa 5 lần thử/15 phút trên `/login`).
  - Gắn cookie `accessToken` (`httpOnly: true`, `sameSite: 'lax'`).
  - Gắn route vào `backend/src/app.js` tại prefix `/api/v1/auth`.

- [x] **Step 6: Chạy test xác nhận pass (TDD Green)**
  - Chạy `npm test` trong `backend/` kiểm tra 100% test pass.

---

### Task 2: Backend Auth Middleware & Current User Endpoint (`GET /api/v1/auth/me`)

**Files:**
- Create: `backend/src/middlewares/auth.middleware.js`
- Modify: `backend/src/modules/auth/auth.routes.js`
- Modify: `backend/src/modules/auth/auth.controller.js`
- Test: `backend/tests/unit/auth-me.test.js`

**Interfaces:**
- Consumes: Header `Authorization: Bearer <token>` hoặc cookie `accessToken`.
- Produces: `req.user` cho các route được bảo vệ và endpoint `GET /api/v1/auth/me`.

- [x] **Step 1: Viết test cho `GET /api/v1/auth/me`**
  - Test lấy thông tin user thành công khi có token hợp lệ.
  - Test trả về 401 khi không có token hoặc token hết hạn.

- [x] **Step 2: Triển khai `auth.middleware.js`**
  - Trích xuất token từ cookie hoặc header.
  - Verify JWT và nạp thông tin user từ database vào `req.user`.

- [x] **Step 3: Triển khai endpoint `GET /api/v1/auth/me`**
  - Trả về dữ liệu profile user hiện tại.

- [x] **Step 4: Chạy test xác nhận pass**
  - Chạy `npm test` trong `backend/`.

---

### Task 3: Frontend Auth API & State Management

**Files:**
- Create: `frontend/src/features/auth/api/authApi.js`
- Create: `frontend/src/features/auth/schemas/loginSchema.js`
- Create: `frontend/src/features/auth/hooks/useAuth.js`
- Create: `frontend/src/app/AuthContext.jsx`

**Interfaces:**
- Consumes: Backend API `/api/v1/auth/login` và `/api/v1/auth/me`.
- Produces: Context `AuthContext` cung cấp `{ user, isAuthenticated, login, logout, isLoading }`.

- [x] **Step 1: Triển khai `authApi.js`**
  - Tạo hàm `loginApi({ email, password })` gọi `POST /api/v1/auth/login`.
  - Tạo hàm `getMeApi()` gọi `GET /api/v1/auth/me`.

- [x] **Step 2: Triển khai `loginSchema.js`**
  - Sử dụng Zod định nghĩa schema validation cho form đăng nhập.

- [x] **Step 3: Triển khai `AuthContext.jsx` & hook `useAuth`**
  - Quản lý state đăng nhập, tự động fetch `getMeApi()` khi khởi động ứng dụng để duy trì phiên.

---

### Task 4: Frontend UI Trang Đăng nhập (Login Page & Component)

**Files:**
- Create: `frontend/src/features/auth/components/LoginForm.jsx`
- Create: `frontend/src/features/auth/pages/LoginPage.jsx`
- Create: `frontend/src/components/shared/ProtectedRoute.jsx`
- Modify: `frontend/src/routes/index.jsx` (hoặc `frontend/src/app/App.jsx`)
- Test: `frontend/src/features/auth/pages/LoginPage.test.jsx`

**Interfaces:**
- Consumes: `useAuth` hook, React Hook Form, Tailwind CSS, Lucide React icons.
- Produces: Giao diện đăng nhập chuẩn UX tại URL `/login`, tự động chuyển về `/` sau khi đăng nhập thành công.

- [x] **Step 1: Viết test cho `LoginPage`**
  - Test hiển thị đầy đủ trường Email, Mật khẩu, nút Đăng nhập.
  - Test hiển thị lỗi khi bỏ trống form.

- [x] **Step 2: Triển khai `LoginForm.jsx`**
  - Input Email (có icon Mail), Input Password (có icon Lock và nút bấm ẩn/hiện mật khẩu).
  - Nút bấm Đăng nhập có spinner loading khi đang submit request, disable chống duplicate submit.
  - Alert thông báo lỗi khi đăng nhập không thành công.

- [x] **Step 3: Triển khai `LoginPage.jsx`**
  - Layout hiện đại: Card trung tâm nền trắng, bóng mờ, logo thương hiệu BLC Admin, responsive đẹp mắt trên mobile và desktop.

- [x] **Step 4: Cấu hình `ProtectedRoute.jsx` & Router**
  - Nếu chưa đăng nhập -> Chuyển hướng về `/login`.
  - Nếu đã đăng nhập -> Cho phép truy cập Dashboard, có nút Logout ở header Dashboard.

- [x] **Step 5: Chạy test frontend**
  - Chạy `npm test` trong `frontend/` để kiểm tra test pass.

---

### Task 5: Kiểm thử liên thông End-to-End & Duyệt hoàn thành

**Files:**
- Verify: Luồng đăng nhập thực tế giữa Frontend và Backend.

- [x] **Step 1: Chạy toàn bộ test suites ở Backend và Frontend**
  - Xác nhận 100% test units pass sạch sẽ.

- [x] **Step 2: Kiểm thử thủ công bằng tài khoản mẫu**
  - Test với tài khoản `duc@vietqr.vn` / mật khẩu `123456`.
  - Xác nhận đăng nhập thành công, token được cấp, hiển thị đúng tên "Đức Nguyễn" và Role "Dev" trên giao diện Dashboard.
  - Kiểm tra database: xác nhận trường `Last_Login_Time` đã được cập nhật giá trị thời gian hiện tại.
