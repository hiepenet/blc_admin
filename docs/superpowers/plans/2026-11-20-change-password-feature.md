# Change Password Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng chức năng Đổi mật khẩu (Change Password) hoàn chỉnh từ Backend (`PUT /api/v1/auth/change-password` bảo vệ bằng JWT, Rate Limiting, mã hóa `bcrypt`) đến Frontend (cụm User Avatar Icon có Dropdown chứa `Đổi mật khẩu` và `Đăng xuất` theo đúng thiết kế ảnh mẫu + Modal đổi mật khẩu).

**Architecture:**
- **Backend:** Mở rộng module `auth` theo kiến trúc phân lớp sẵn có (`auth.validator.js` -> `auth.routes.js` -> `auth.controller.js` -> `auth.service.js`). Xác thực mật khẩu cũ bằng `verifyPassword` (hỗ trợ cả SHA-256 cũ và bcrypt), băm mật khẩu mới bằng `bcrypt` (salt rounds = 10) qua `hashPassword` trong `utils/hash.js` và cập nhật duy nhất trường `HashPassword` của `req.user.id`.
- **Frontend:** Tách 2 component gọn nhẹ trong `frontend/src/features/auth/components/`: `UserMenuDropdown.jsx` (hiển thị tên, vai trò, avatar tròn chữ cái đầu và dropdown `Đổi mật khẩu` / `Đăng xuất`) và `ChangePasswordModal.jsx` (form React Hook Form + Zod validation). Tích hợp trực tiếp vào Header của `DashboardPage.jsx`, loại bỏ các nút `Đăng xuất` rời rạc cũ.

**Tech Stack:** Express, Prisma, Zod, `bcryptjs`, `express-rate-limit`, React, React Hook Form, Tailwind CSS, Lucide React, Vitest, React Testing Library.

**Spec:** [AGENTS.md](file:///d:/blc_admin/AGENTS.md), [docs/SECURITY.md](file:///d:/blc_admin/docs/SECURITY.md), [docs/API_CONVENTIONS.md](file:///d:/blc_admin/docs/API_CONVENTIONS.md), [docs/UI_UX.md](file:///d:/blc_admin/docs/UI_UX.md), [rules/BACKEND.md](file:///d:/blc_admin/rules/BACKEND.md), [rules/FRONTEND.md](file:///d:/blc_admin/rules/FRONTEND.md).

## Global Constraints
- **Strict Schema Integrity:** Bảng `users` giữ nguyên vẹn đúng 12 thuộc tính theo `backend/prisma/schema.prisma`, **TUYỆT ĐỐI KHÔNG thêm bất kỳ trường dữ liệu nào khác** (không thêm `passwordChangedAt`, `updatedAt`, v.v.).
- **Authentication & Authorization:** Chỉ người dùng đã đăng nhập (`authenticate` middleware) mới được đổi mật khẩu của chính mình dựa trên `req.user.id` từ JWT token; không nhận `userId` từ request body.
- **Password Policy & Hashing:**
  - Mật khẩu hiện tại phải khớp với `HashPassword` trong DB (hỗ trợ cả SHA-256 ban đầu và bcrypt).
  - Mật khẩu mới tối thiểu 6 ký tự, không được trùng mật khẩu hiện tại, và phải khớp với `confirmPassword`.
  - Mật khẩu mới được băm bằng `bcrypt` (cost factor = 10) trước khi lưu vào `HashPassword`.
- **Rate Limiting:** Áp dụng `express-rate-limit` (tối đa 5 lần / 15 phút) cho `PUT /api/v1/auth/change-password` để chống dò mật khẩu cũ.
- **Response Envelope & Security:** Tuân thủ chuẩn `{ success, data, meta }` / `{ success: false, error: { code, message, details } }`; không trả về `HashPassword`, stack trace hay lỗi ORM thô.
- **UI/UX theo hình mẫu người dùng cung cấp:**
  - Không hiển thị nút `Đổi mật khẩu` và `Đăng xuất` tách rời.
  - Ở góc phải Header sau khi đăng nhập, hiển thị tên người dùng (chữ đậm), vai trò bên dưới (chữ xám căn phải), và icon Avatar hình tròn nền xanh nhạt (`bg-blue-50 border border-blue-200 text-blue-600`) chứa chữ cái đầu của tên.
  - Click vào cụm icon/avatar sẽ xổ xuống Dropdown màu trắng bo góc đổ bóng gồm 2 mục ngăn cách bằng đường kẻ mảnh: `Đổi mật khẩu` (chữ xám đậm) và `Đăng xuất` (chữ đỏ).
- **Git Workflow:** Chỉ thực hiện `git commit` sau khi người dùng kiểm tra và duyệt.

## Review Focus
1. **Tương thích ngược SHA-256 -> bcrypt:** Tài khoản mẫu (`thinh@vietqr.vn` / `0913552688` hoặc `duc@vietqr.vn` / `123456`) ban đầu lưu hash SHA-256 -> đổi mật khẩu mới phải verify được mật khẩu cũ SHA-256, lưu mật khẩu mới dưới dạng bcrypt (`$2a$`/`$2b$`), và đăng nhập lại thành công bằng mật khẩu mới.
2. **Sai mật khẩu hiện tại:** Người dùng nhập sai `currentPassword` -> API trả về HTTP `400` với mã `INVALID_CURRENT_PASSWORD` và thông báo `"Mật khẩu hiện tại không chính xác"`, tuyệt đối không cập nhật DB.
3. **Mật khẩu mới trùng mật khẩu cũ:** Khi `newPassword === currentPassword` -> bị từ chối ở cả Zod Frontend lẫn Backend (`400`, `"Mật khẩu mới không được trùng với mật khẩu hiện tại"`).
4. **Tài khoản bị khóa (`status !== 'Active'`) hoặc thiếu/hết hạn token:** Request bị chặn (`401 UNAUTHORIZED` hoặc `403 ACCOUNT_INACTIVE`) trước khi ghi DB.
5. **Tương tác Dropdown & Modal:** Click bên ngoài vùng dropdown hoặc nhấn phím `Escape` phải đóng dropdown/modal; khi đang submit phải disable nút để chống duplicate submit; khi đóng modal hoặc đổi mật khẩu thành công phải xóa sạch giá trị mật khẩu khỏi form state.

---

### Task 1: Backend Password Hash Helper & Change Password Validator

**Files:**
- Modify: `backend/src/utils/hash.js`
- Modify: `backend/src/modules/auth/auth.validator.js`
- Create: `backend/tests/unit/change-password.test.js`

**Interfaces:**
- Consumes: `bcryptjs` (đã cài sẵn trong `backend/package.json`), `zod`.
- Produces:
  - `hashPassword(plainPassword: string) -> Promise<string>` trong `backend/src/utils/hash.js`
  - `changePasswordSchema` trong `backend/src/modules/auth/auth.validator.js` nhận `{ currentPassword, newPassword, confirmPassword }`

- [ ] **Step 1: Viết unit test kiểm tra `hashPassword` và `changePasswordSchema` (TDD Red)**
  - Tạo `backend/tests/unit/change-password.test.js` kiểm tra:
    - `hashPassword('newpass123')` trả về chuỗi bcrypt bắt đầu bằng `$2` và `verifyPassword('newpass123', hashed)` trả về `true`.
    - `changePasswordSchema.parse` chấp nhận payload hợp lệ `{ currentPassword, newPassword, confirmPassword }`.
    - `changePasswordSchema.parse` từ chối khi `newPassword.length < 6`, khi `confirmPassword !== newPassword`, hoặc khi `newPassword === currentPassword`.

- [ ] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd backend && npm test`
  - Kết quả mong đợi: FAIL vì `hashPassword` và `changePasswordSchema` chưa tồn tại.

- [ ] **Step 3: Triển khai `hashPassword` và `changePasswordSchema`**
  - Trong `backend/src/utils/hash.js`: thêm `export async function hashPassword(plainPassword)` gọi `bcrypt.hash(String(plainPassword), 10)`.
  - Trong `backend/src/modules/auth/auth.validator.js`: thêm `changePasswordSchema` với các ràng buộc:
    - `currentPassword`: string, tối thiểu 1 ký tự (`'Vui lòng nhập mật khẩu hiện tại'`).
    - `newPassword`: string, tối thiểu 6 ký tự (`'Mật khẩu mới phải có ít nhất 6 ký tự'`).
    - `confirmPassword`: string, tối thiểu 1 ký tự (`'Vui lòng xác nhận mật khẩu mới'`).
    - `.refine`: `confirmPassword === newPassword` (path: `['confirmPassword']`, message: `'Mật khẩu xác nhận không khớp'`).
    - `.refine`: `newPassword !== currentPassword` (path: `['newPassword']`, message: `'Mật khẩu mới không được trùng với mật khẩu hiện tại'`).

- [ ] **Step 4: Chạy test xác nhận pass (TDD Green)**
  - Chạy: `cd backend && npm test`
  - Kết quả mong đợi: PASS toàn bộ test mới.

---

### Task 2: Backend Change Password Endpoint (`PUT /api/v1/auth/change-password`)

**Files:**
- Modify: `backend/src/modules/auth/auth.service.js`
- Modify: `backend/src/modules/auth/auth.controller.js`
- Modify: `backend/src/modules/auth/auth.routes.js`
- Modify: `backend/tests/unit/change-password.test.js`

**Interfaces:**
- Consumes: `authenticate` middleware (`req.user.id`), `changePasswordSchema`, `verifyPassword`, `hashPassword`, `prisma.user`.
- Produces:
  - `changePassword(userId, { currentPassword, newPassword }) -> Promise<{ message: string }>` trong `auth.service.js`
  - Endpoint `PUT /api/v1/auth/change-password` trả về HTTP `200`: `{ success: true, data: { message: 'Đổi mật khẩu thành công' }, meta: {} }`.

- [ ] **Step 1: Bổ sung route/integration tests vào `backend/tests/unit/change-password.test.js` (TDD Red)**
  - Kiểm tra các kịch bản:
    1. Thành công (`200`) khi user có mật khẩu cũ mã hóa SHA-256 -> gọi `prisma.user.update` với `hashPassword` là chuỗi bcrypt mới và response không chứa `hashPassword`.
    2. Thành công (`200`) khi user có mật khẩu cũ mã hóa bcrypt.
    3. Thất bại (`400`, `INVALID_CURRENT_PASSWORD`) khi nhập sai mật khẩu hiện tại -> `prisma.user.update` không được gọi.
    4. Thất bại (`400`, `VALIDATION_ERROR`) khi mật khẩu mới < 6 ký tự, xác nhận không khớp, hoặc trùng mật khẩu cũ.
    5. Thất bại (`401`, `UNAUTHORIZED`) khi không gửi token.
    6. Thất bại (`403`, `ACCOUNT_INACTIVE`) khi tài khoản có `status !== 'Active'`.
    7. Thất bại (`404`, `USER_NOT_FOUND`) khi không tìm thấy user trong DB.

- [ ] **Step 2: Chạy test xác nhận fail**
  - Chạy: `cd backend && npm test`
  - Kết quả mong đợi: FAIL vì route `PUT /api/v1/auth/change-password` chưa tồn tại (trả về 404).

- [ ] **Step 3: Triển khai Service, Controller và Route**
  - `backend/src/modules/auth/auth.service.js`: thêm `export async function changePassword(userId, { currentPassword, newPassword })`:
    - Tìm user bằng `prisma.user.findUnique({ where: { id: userId } })`. Nếu không có -> `AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND')`.
    - Kiểm tra `user.status !== 'Active'` -> `AppError('Tài khoản đã bị khóa hoặc không hoạt động', 403, 'ACCOUNT_INACTIVE')`.
    - Kiểm tra `await verifyPassword(currentPassword, user.hashPassword)`. Nếu sai -> `AppError('Mật khẩu hiện tại không chính xác', 400, 'INVALID_CURRENT_PASSWORD')`.
    - Băm mật khẩu mới: `const newHash = await hashPassword(newPassword)`.
    - Cập nhật DB: `await prisma.user.update({ where: { id: user.id }, data: { hashPassword: newHash } })`.
    - Trả về `{ message: 'Đổi mật khẩu thành công' }`.
  - `backend/src/modules/auth/auth.controller.js`: thêm `export async function changePassword(req, res, next)` parse `changePasswordSchema.parse(req.body)`, gọi `authService.changePassword(req.user.id, validatedData)`, trả về `200` theo chuẩn envelope.
  - `backend/src/modules/auth/auth.routes.js`: thêm `changePasswordLimiter` (tối đa 5 request / 15 phút, bỏ qua giới hạn hoặc đặt giới hạn cao khi `NODE_ENV === 'test'` nếu cần để tránh ảnh hưởng unit test), đăng ký `router.put('/change-password', authenticate, changePasswordLimiter, authController.changePassword)`.

- [ ] **Step 4: Chạy toàn bộ Backend test suite xác nhận pass (TDD Green)**
  - Chạy: `cd backend && npm test`
  - Kết quả mong đợi: 100% test files và test cases PASS.

---

### Task 3: Frontend API & Zod Schema cho Đổi mật khẩu

**Files:**
- Modify: `frontend/src/features/auth/api/authApi.js`
- Create: `frontend/src/features/auth/schemas/changePasswordSchema.js`

**Interfaces:**
- Consumes: `apiClient` từ `frontend/src/services/apiClient.js`, `zod`.
- Produces:
  - `changePasswordApi({ currentPassword, newPassword, confirmPassword }) -> Promise<{ message: string }>`
  - `changePasswordSchema` cho React Hook Form `zodResolver`.

- [ ] **Step 1: Thêm `changePasswordApi` vào `frontend/src/features/auth/api/authApi.js`**
  - Gọi `apiClient.put('/auth/change-password', { currentPassword, newPassword, confirmPassword })` và trả về `response.data.data`.

- [ ] **Step 2: Tạo `frontend/src/features/auth/schemas/changePasswordSchema.js`**
  - Định nghĩa schema Zod đồng bộ quy tắc với Backend:
    - `currentPassword`: bắt buộc nhập.
    - `newPassword`: tối thiểu 6 ký tự.
    - `confirmPassword`: bắt buộc nhập, phải khớp `newPassword`.
    - `newPassword !== currentPassword`.

---

### Task 4: Frontend User Avatar Dropdown & Change Password Modal

**Files:**
- Create: `frontend/src/features/auth/components/UserMenuDropdown.jsx`
- Create: `frontend/src/features/auth/components/ChangePasswordModal.jsx`
- Modify: `frontend/src/pages/DashboardPage.jsx`
- Create: `frontend/src/features/auth/components/UserMenuDropdown.test.jsx`
- Create: `frontend/src/features/auth/components/ChangePasswordModal.test.jsx`

**Interfaces:**
- Consumes: `useAuth()`, `changePasswordApi`, `changePasswordSchema`, `react-hook-form`, `@hookform/resolvers/zod`, `lucide-react`.
- Produces:
  - `<UserMenuDropdown user={user} onOpenChangePassword={fn} onLogout={fn} />`
  - `<ChangePasswordModal isOpen={boolean} onClose={fn} />`

- [ ] **Step 1: Viết component tests cho `UserMenuDropdown` và `ChangePasswordModal` (TDD Red)**
  - `UserMenuDropdown.test.jsx`:
    - Hiển thị tên người dùng (`Thinh Nguyen`), vai trò (`BoD`), và avatar chữ cái đầu (`T`), mặc định không hiển thị mục `Đổi mật khẩu` / `Đăng xuất`.
    - Khi click vào nút avatar/profile -> hiển thị `Đổi mật khẩu` và `Đăng xuất`.
    - Click `Đổi mật khẩu` -> gọi `onOpenChangePassword` và đóng dropdown.
    - Click `Đăng xuất` -> gọi `onLogout` và đóng dropdown.
    - Click bên ngoài hoặc nhấn phím `Escape` -> đóng dropdown.
  - `ChangePasswordModal.test.jsx`:
    - Khi `isOpen={true}`, hiển thị tiêu đề `Đổi mật khẩu`, 3 ô input mật khẩu (hiện tại, mới, xác nhận) và nút xác nhận.
    - Submit form trống -> hiển thị lỗi validation tiếng Việt.
    - Nhập mật khẩu xác nhận không khớp -> hiển thị `'Mật khẩu xác nhận không khớp'`.
    - Submit hợp lệ -> gọi `changePasswordApi` đúng payload, hiển thị thông báo thành công và reset form.
    - Khi API báo lỗi (ví dụ sai mật khẩu cũ) -> hiển thị thông báo lỗi trên banner trong modal.

- [ ] **Step 2: Chạy test frontend xác nhận fail**
  - Chạy: `cd frontend && npm test`
  - Kết quả mong đợi: FAIL vì 2 component chưa tồn tại.

- [ ] **Step 3: Triển khai `UserMenuDropdown.jsx` theo đúng thiết kế ảnh mẫu**
  - Giao diện nút trigger (ngăn cách bên trái bằng `border-l border-slate-200 pl-4`):
    - Khối chữ căn phải: Tên người dùng (`font-semibold text-sm text-slate-900 leading-tight`) + Role bên dưới (`text-xs text-slate-500 leading-tight mt-0.5`).
    - Vòng tròn Avatar (`w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-blue-600 font-semibold text-sm flex items-center justify-center`), lấy chữ cái đầu từ `user?.firstName || user?.name` viết hoa.
  - Dropdown popover (`absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-lg border border-slate-100 py-1.5 z-50`):
    - Nút `Đổi mật khẩu`: chữ `text-slate-700 hover:bg-slate-50`, căn trái, padding thoáng (`px-5 py-3`).
    - Đường kẻ ngăn cách mảnh: `border-t border-slate-100 mx-3`.
    - Nút `Đăng xuất`: chữ `text-red-600 hover:bg-red-50/60`, căn trái, padding thoáng (`px-5 py-3`).
  - Dùng `useRef` + `useEffect` lắng nghe sự kiện `mousedown` bên ngoài và `keydown` phím `Escape` để đóng menu; gắn thuộc tính accessibility (`aria-haspopup="menu"`, `aria-expanded`).

- [ ] **Step 4: Triển khai `ChangePasswordModal.jsx`**
  - Overlay nền mờ (`fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4`).
  - Card Modal nền trắng bo góc, nút đóng (X) ở góc trên phải, hỗ trợ đóng bằng phím `Escape`.
  - 3 trường mật khẩu (`Mật khẩu hiện tại`, `Mật khẩu mới`, `Xác nhận mật khẩu mới`) đều có icon Lock và nút toggle ẩn/hiện mật khẩu (`Eye`/`EyeOff`).
  - Alert banner hiển thị lỗi server hoặc thông báo đổi mật khẩu thành công.
  - Nút `Hủy` và nút `Cập nhật mật khẩu` (có spinner `Loader2`, disable chống duplicate submit khi `isSubmitting`).
  - Tự động reset form khi đóng modal hoặc sau khi cập nhật thành công.

- [ ] **Step 5: Cập nhật `DashboardPage.jsx`**
  - Thay thế cụm hiển thị user + nút `Đăng xuất` ở Top Navbar bằng `<UserMenuDropdown />`.
  - Loại bỏ nút `LogOut` rời ở góc dưới Sidebar để thống nhất thao tác tài khoản (Đổi mật khẩu & Đăng xuất) qua icon Avatar ở Header.
  - Quản lý state `isChangePasswordOpen` và render `<ChangePasswordModal isOpen={isChangePasswordOpen} onClose={() => setIsChangePasswordOpen(false)} />`.

- [ ] **Step 6: Chạy test & build Frontend xác nhận pass (TDD Green)**
  - Chạy: `cd frontend && npm test && npm run build`
  - Kết quả mong đợi: 100% test pass và `vite build` thành công không có lỗi.

---

### Task 5: Kiểm thử toàn hệ thống & Cập nhật Docker

**Files:**
- Verify: Toàn bộ Backend, Frontend và Docker Compose stack.

- [ ] **Step 1: Chạy lại toàn bộ test suites**
  - Chạy `npm test` trong `backend/` và `npm test && npm run build` trong `frontend/`.

- [ ] **Step 2: Rebuild và khởi động lại Docker containers**
  - Chạy `docker compose up -d --build` tại `d:\blc_admin`.
  - Kiểm tra `docker compose ps` xác nhận các container chạy `Up (healthy)`.

- [ ] **Step 3: Kiểm thử End-to-End thực tế**
  - Test API `PUT http://localhost/api/v1/auth/change-password` với token của `thinh@vietqr.vn` (mật khẩu cũ `0913552688` -> mật khẩu mới -> thử đăng nhập lại bằng mật khẩu mới -> đổi lại nếu cần để giữ sạch dữ liệu test).
  - Kiểm tra giao diện trên trình duyệt tại `http://localhost`: xác nhận cụm Avatar Dropdown giống ảnh mẫu, click mở `Đổi mật khẩu` / `Đăng xuất`, mở Modal đổi mật khẩu hoạt động mượt mà.
