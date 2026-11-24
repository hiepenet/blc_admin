# Issues / Bugs Management & Related-User Update RBAC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (chạy nhiều subagent song song theo quy tắc `AGENTS.md`) to implement this plan task-by-task on branch `feat/issues-management`.

**Goal:** Xây dựng trọn bộ chức năng **Báo cáo lỗi & Sự cố (`/issues`)** trên nhánh mới `feat/issues-management`, đồng thời nâng cấp phân quyền cập nhật trên cả **Tasks** và **Issues**:
1. Tạo bảng `issues` đúng **14 cột** theo thiết kế (`ID`, `Title`, `Description`, `System`, `Severity`, `Status`, `Reporter`, `Reported_At`, `Assignee`, `Collaborators`, `Supervisor`, `SLA_Hours`, `Updated_At`, `Image_URLs`) kèm enum `IssueSeverity` & `IssueStatus`.
2. Xây dựng API Backend cho Issues (danh sách, thống kê 3 thẻ trạng thái + 5 thẻ hệ thống trong tháng hiện tại UTC+7, lọc `?mine=true`, tạo/xem/sửa/xóa, **upload ảnh minh chứng** trực tiếp lên Backend + Docker Volume, tối đa 3 ảnh, < 10MB/ảnh, xác thực magic bytes).
3. Áp dụng luật phân quyền **chỉ người liên quan mới được cập nhật** cho **cả `issues` và `tasks`** (tại cả 2 lớp Backend `403 FORBIDDEN` và Frontend chế độ chỉ xem).
4. Xây dựng giao diện `/issues` theo ảnh tham khảo kết hợp chuẩn UX đã hoàn thiện (3 thẻ KPI trạng thái, 5 thẻ hệ thống trong tháng, ô tick `Issue của tôi`, bảng `table-fixed w-full` tiêu đề 1 dòng, modal 2 cột `max-w-6xl` có Rich Text Editor + kéo thả ảnh + Lightbox phóng to, Sonner toast nền đậm chữ trắng).

**Tech Stack:** Express, Prisma 6 (PostgreSQL 16 `jsonb`), Multer (magic-byte verified local storage + Docker volume), `sanitize-html`, Zod, React 18, TipTap v2, DOMPurify, Sonner, Tailwind CSS v3.4, Lucide React, Vitest, Supertest, React Testing Library.

## Global Constraints
- **Strict Schema Integrity:**
  - Giữ nguyên tuyệt đối số cột các bảng hiện có: `users` (**12 cột**), `task_types` (**4 cột**), `tasks` (**24 cột**).
  - Bảng mới `issues` có đúng **14 cột** khớp chính xác tên cột trong ảnh 1.
- **ID Generation:** `IBS<YYYYMMDDHHmm><3 ký tự [A-Z0-9]>` (UTC+7).
- **Enums:**
  - `IssueSeverity`: `Low` (*Thấp*), `Medium` (*Trung bình*), `High` (*Cao*), `Critical` (*Nghiêm trọng*).
  - `IssueStatus`: `Open` (*Chờ xử lý*), `In_Progress @map("In Progress")` (*Đang xử lý*), `Review` (*Đang kiểm tra*), `Fix` (*Đã sửa*), `Closed` (*Đã đóng*).
- **KPI Card Mapping (3 thẻ trạng thái + 5 thẻ hệ thống theo tháng UTC+7):**
  - `open`: `Status = 'Open'`
  - `inProgress`: `Status IN ('In Progress', 'Review')`
  - `resolved`: `Status IN ('Fix', 'Closed')`
  - 5 hệ thống trong tháng hiện tại (theo `Reported_At` tháng/năm UTC+7): `core` (`Core_1.0`, `Core_2.0`), `eInvoice`, `attendance`, `mobileApp`, `web`.
- **Related-User Update RBAC & Locking (cho cả Tasks & Issues — đã xác nhận):**
  - **Update (khi chưa khóa):** **`BoD`** luôn được cập nhật mọi Task/Issue; nhân viên thường chỉ được cập nhật nếu là **người liên quan** (`Assignee`, `Collaborators`, `Supervisor`, `Created_By` với Task / `Reporter` với Issue). Người không liên quan nhận `403 FORBIDDEN` ở BE và chế độ chỉ xem ở FE kèm dòng nghiêng góc dưới trái footer (`* Bạn chỉ có quyền xem công việc này.` / `* Bạn chỉ có quyền xem issue này.`).
  - **Delete (khi chưa khóa):** **`BoD` hoặc `Created_By` / `Reporter`** (`403 FORBIDDEN` nếu không đủ quyền).
  - **Lock khi hoàn thành/đóng:** Task `Completed` (`100%`) và Issue `Closed` đều hỏi xác nhận trước khi lưu và **khóa vĩnh viễn** (`409 TASK_LOCKED` / `409 ISSUE_LOCKED` chặn sửa & xóa kể cả với `BoD`).
- **Image Upload Security:** Tối đa 3 ảnh/issue, < 10MB/ảnh, chỉ nhận JPEG/PNG/GIF/WebP (kiểm tra cả MIME lẫn magic bytes), lưu bằng tên UUIDv4 ngẫu nhiên trong Docker volume `uploads_data:/app/uploads`, chặn SVG/HTML/path traversal, phục vụ qua `/api/v1/issues/uploads/:filename` với `X-Content-Type-Options: nosniff`.
- **Sonner Toast Standard:** Nền màu đậm chữ trắng (`#16A34A`, `#DC2626`, `#D97706`, `#2563EB`).
- **Issue Update Modal UX (theo ảnh tham khảo):**
  - Header hiển thị `Người tạo: <Tên Reporter> | Ngày tạo: HH:mm - DD/MM/YYYY` (UTC+7).
  - Thanh **Stepper 5 bước trạng thái** ở đầu modal cập nhật: `1. OPEN → 2. IN PROGRESS → 3. REVIEW → 4. FIX → 5. CLOSED` (đồng bộ 2 chiều với dropdown `Trạng thái hiện tại`; bước đã qua hiện dấu tick xanh, bước hiện tại sáng xanh dương).
  - Bố cục 2 cột `max-w-6xl`: cột trái gồm Tiêu đề + Mô tả Rich Text Editor (Word paste + Phóng to) + Ảnh minh chứng (kéo thả tối đa 3 ảnh < 10MB + Lightbox); cột phải gồm Hệ thống, Trạng thái, Mức độ nghiêm trọng, Người xử lý, Người giám sát, Người phối hợp, SLA xử lý (Giờ).
  - **Footer góc dưới bên trái khi không có quyền sửa (cho cả Issue & Task):** Hiển thị dòng chữ nghiêng `* Bạn chỉ có quyền xem issue này.` (bên Task: `* Bạn chỉ có quyền xem công việc này.`), ẩn nút Lưu, chỉ giữ nút Đóng/Hủy góc dưới bên phải.
- **No Auto-Commit:** Chỉ `git commit` sau khi người dùng duyệt.

---

### Task 1: Tạo nhánh `feat/issues-management`, Prisma Schema (`issues` 14 cột), Docker Volume & Nginx Config

**Files:**
- Modify: `backend/prisma/schema.prisma` (thêm `IssueSeverity`, `IssueStatus`, `model Issue` 14 cột + back-relations trên `User` và `TaskType`)
- Modify: `docker-compose.yml` (thêm named volume `uploads_data:/app/uploads` cho `backend`)
- Modify: `backend/Dockerfile` (tạo thư mục `/app/uploads/issues` thuộc quyền `node:node`)
- Modify: `frontend/nginx.conf` (đổi `location /api/` -> `location ^~ /api/` và thêm `client_max_body_size 35m;`)

- [x] **Step 1:** Tạo nhánh mới `git checkout -b feat/issues-management` từ `master`.
- [x] **Step 2:** Cập nhật `backend/prisma/schema.prisma` với đúng 14 cột `issues`, chạy `npx prisma validate` và `npx prisma generate`.
- [x] **Step 3:** Cập nhật `docker-compose.yml`, `backend/Dockerfile`, `frontend/nginx.conf`.

---

### Task 2: Backend — Nâng cấp RBAC sửa Task & Xây dựng Module Issues + Upload Ảnh Bảo mật (TDD)

**Files:**
- Create: `backend/src/utils/htmlSanitizer.js` (tách dùng chung `sanitizeRichDescription` từ `tasks.service.js` cho cả Tasks và Issues)
- Modify: `backend/package.json`, `backend/package-lock.json` (cài `multer`)
- Modify: `backend/src/modules/tasks/tasks.service.js`, `backend/tests/unit/tasks.test.js` (chặn cập nhật Task nếu không phải người liên quan -> `403 FORBIDDEN`)
- Create: `backend/src/modules/issues/issues.validator.js`
- Create: `backend/src/modules/issues/issues.upload.js`
- Create: `backend/src/modules/issues/issues.service.js`
- Create: `backend/src/modules/issues/issues.controller.js`
- Create: `backend/src/modules/issues/issues.routes.js`
- Modify: `backend/src/app.js` (mount `/api/v1/issues`)
- Create: `backend/tests/unit/issues.test.js`

- [x] **Step 1:** Cài `multer` trong `backend/`, tách `htmlSanitizer.js`.
- [x] **Step 2:** Viết unit & route tests TDD cho Tasks related-user RBAC và toàn bộ module Issues (list + 3 KPI status + 5 monthly system counts + `?mine=true`, create với `IBS...` ID, upload ảnh hợp lệ & chặn file giả mạo/quá 10MB/quá 3 ảnh, update chỉ cho người liên quan + khóa khi `Closed`, delete theo quyền + dọn ảnh local, instant `meta` counts).
- [x] **Step 3:** Triển khai `tasks.service.js` RBAC và module `issues/*`, chạy `cd backend; npm test` xác nhận 100% pass.

---

### Task 3: Frontend — Cập nhật Quyền Sửa Tasks & Xây dựng Trang Báo cáo lỗi `/issues` (TDD)

**Files:**
- Modify: `frontend/src/features/tasks/constants/taskOptions.js`, `TasksTable.jsx`, `TaskFormModal.jsx`, `TasksPage.test.jsx` (chỉ người liên quan thấy icon sửa & được chỉnh sửa; người không liên quan chỉ xem bằng icon `Eye`)
- Modify: `frontend/src/layouts/MainLayout.jsx`, `frontend/src/app/App.jsx`, `frontend/src/pages/DashboardPage.test.jsx` (thêm menu Sidebar **`Báo cáo lỗi & Sự cố`** `/issues` và route `/issues`)
- Create: `frontend/src/features/issues/constants/issueOptions.js`
- Create: `frontend/src/features/issues/api/issuesApi.js`
- Create: `frontend/src/features/issues/schemas/issueSchemas.js`
- Create: `frontend/src/features/issues/components/IssueImageUploader.jsx` (+ `IssueImageUploader.test.jsx`)
- Create: `frontend/src/features/issues/components/IssuesTable.jsx`
- Create: `frontend/src/features/issues/components/IssueFormModal.jsx`
- Create: `frontend/src/features/issues/pages/IssuesPage.jsx` (+ `IssuesPage.test.jsx`)

- [x] **Step 1:** Cập nhật UI Tasks (chỉ người liên quan được sửa; người khác mở chế độ chỉ xem) và cập nhật `TasksPage.test.jsx`.
- [x] **Step 2:** Xây dựng `IssueImageUploader.jsx` (kéo thả/chọn tối đa 3 ảnh < 10MB, preview, xóa, Lightbox xem lớn).
- [x] **Step 3:** Xây dựng `IssuesTable.jsx` (full-width `table-fixed`, tiêu đề 1 dòng, đủ 10 cột theo ảnh 2), `IssueFormModal.jsx` (layout 2 cột `max-w-6xl`, RichTextEditor + ảnh minh chứng + SearchableSelect cho Hệ thống/Nhân sự + xác nhận khi đóng `Closed` + chế độ chỉ xem), và `IssuesPage.jsx` (3 thẻ KPI + 5 thẻ hệ thống tháng này + lọc `Issue của tôi` + đồng bộ tức thì KPI + Sonner toast).
- [x] **Step 4:** Chạy `cd frontend; npm test; npm run build` xác nhận 100% pass.

---

### Task 4: Review Bảo mật (Upload / XSS / RBAC) + Docker Rebuild & Live E2E Verification (Parallel Subagents)

- [x] **Step 1:** Subagent `Security & Code Reviewer` kiểm toán magic-byte upload, path traversal, Stored XSS, related-user RBAC trên cả Tasks & Issues, strict schema (`12/4/24/14` cột), và chuẩn Tailwind v3 + Sonner.
- [x] **Step 2:** Subagent `Docker & Live E2E Verifier` chạy `docker compose up -d --build`, đồng bộ bảng `issues` trên PostgreSQL 16 (14 cột), kiểm thử E2E upload ảnh PNG thật + chặn file giả mạo `400`, chặn người không liên quan sửa Task & Issue (`403 FORBIDDEN`), xác thực 3 thẻ KPI & 5 thẻ hệ thống tháng hiện tại, dọn sạch dữ liệu & file ảnh test.
- [x] **Step 3:** Báo cáo kết quả kiểm chứng và chờ người dùng duyệt trước khi commit.
