# Tasks UX Upgrade: 2-Column Rich Text Editor, Deadline Recalc Fix, Full-Width Table, Edit Icon & Vivid Sonner Toast Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (chạy song song các subagent theo `AGENTS.md`) to implement this plan task-by-task.

**Goal:** Giải quyết triệt để các phản hồi kiểm thử thực tế trên `/tasks` và nâng chuẩn thông báo + trải nghiệm soạn thảo mô tả công việc dài:
1. **Fix lỗi giảm số giờ không tính lại Deadline:** Khi thay đổi `Thời gian dự kiến (Giờ)` (tăng **lẫn giảm** ở **cả chế độ Tạo mới lẫn Cập nhật**), luôn tự động tính lại `Deadline` theo công thức `baseDate + Math.ceil(duration / 8)`.
2. **Nâng chuẩn màu Sonner Toast (Nền đậm, chữ trắng) trong UI & Skill Agent:**
   - Success: `#16A34A` (`bg-green-600`), Error: `#DC2626` (`bg-red-600`), Warning: `#D97706` (`bg-amber-600`), Info: `#2563EB` (`bg-blue-600`), chữ trắng, nút đóng tương phản cao.
   - Cập nhật quy chuẩn màu vào `.agents/skills/frontend-design/SKILL.md`, `rules/FRONTEND.md`, `AGENTS.md`, và áp dụng vào `frontend/src/app/App.jsx` + `frontend/src/styles/index.css`.
3. **Table khớp 100% chiều rộng màn hình (`width == max_width`, không tràn ngang) & bổ sung Icon chỉnh sửa:**
   - Chuyển `TasksTable.jsx` sang `table-fixed w-full` với `<colgroup>` tỷ lệ chuẩn tổng `100%`, không làm tràn ngang viewport.
   - Bổ sung nút **Icon chỉnh sửa (`Pencil`)** trong cột `THAO TÁC` bên cạnh nút Xóa (`Trash2`). Giữ nguyên quyền xóa (`BoD` hoặc `Created_By`).
4. **Cải tiến Mô tả công việc — Phương án A (Modal 2 cột Jira/Linear + TipTap Rich Text Editor + Phóng to toàn màn hình):**
   - Nâng cấp `TaskFormModal.jsx` sang bố cục 2 cột `max-w-5xl` trên desktop (trái ~60%: Tiêu đề + Mô tả Rich Text rộng rãi `320px+`; phải ~40%: các thuộc tính công việc).
   - Dùng TipTap v2 + `DOMPurify` (FE) & `sanitize-html` (BE, giới hạn `50.000` ký tự) giữ nguyên cấu trúc khi paste từ Word (tiêu đề, in đậm/nghiêng/gạch chân, danh sách, link, bảng đơn giản), lọc sạch rác Word/XSS, tương thích ngược dữ liệu text cũ, và có nút **Phóng to / Thu nhỏ**.

## Global Constraints
- **Strict Schema Integrity:** Giữ nguyên đúng **12 cột** `users`, **4 cột** `task_types`, **24 cột** `tasks` (`Description` giữ nguyên kiểu `TEXT` — **KHÔNG đổi schema DB**).
- **Tailwind CSS v3.4.17:** Không dùng utility chỉ có ở Tailwind v4 (`-xs`).
- **RBAC Xóa Task:** Giữ nguyên quy tắc `BoD` hoặc `Created_By`.
- **No Auto-Commit:** Chỉ `git commit` sau khi người dùng xác nhận.

---

### Task 1: Cập nhật Skill/Rules (Màu Sonner Toast) & Backend Sanitizer (`sanitize-html`) + Giới hạn `Description` 50k ký tự

**Files:**
- Modify: `.agents/skills/frontend-design/SKILL.md`, `rules/FRONTEND.md`, `AGENTS.md`
- Modify: `backend/package.json`, `backend/package-lock.json`
- Modify: `backend/src/modules/tasks/tasks.validator.js`, `backend/src/modules/tasks/tasks.service.js`, `backend/tests/unit/tasks.test.js`

- [x] **Step 1:** Cập nhật bảng màu Sonner Toast (`#16A34A`, `#DC2626`, `#D97706`, `#2563EB`, chữ trắng) vào Skill & Rules.
- [x] **Step 2:** Cài `sanitize-html` trong `backend/`, nâng giới hạn `description` lên `50000` ký tự, thêm `sanitizeTaskDescription` chống Stored XSS & lọc HTML rác Word, giữ nguyên plain text cũ, chuyển HTML rỗng (`<p></p>`) về `null`.
- [x] **Step 3:** Viết unit & route tests TDD trong `backend/tests/unit/tasks.test.js` và chạy `cd backend; npm test`.

---

### Task 2: Frontend — Sonner Solid Colors, `RichTextEditor` (TipTap + DOMPurify + Expand), Modal 2 Cột, Fix Giảm Giờ Deadline, Full-Width `TasksTable` & Edit Icon

**Files:**
- Modify: `frontend/package.json`, `frontend/package-lock.json`
- Modify: `frontend/src/styles/index.css`, `frontend/src/app/App.jsx`, `frontend/src/layouts/MainLayout.jsx`
- Create: `frontend/src/utils/richText.js`, `frontend/src/utils/richText.test.js`
- Create: `frontend/src/components/ui/RichTextEditor.jsx`, `frontend/src/components/ui/RichTextEditor.test.jsx`
- Modify: `frontend/src/features/tasks/schemas/taskSchemas.js`, `frontend/src/features/tasks/components/TaskFormModal.jsx`, `frontend/src/features/tasks/components/TasksTable.jsx`, `frontend/src/features/tasks/pages/TasksPage.jsx`, `frontend/src/features/tasks/pages/TasksPage.test.jsx`

- [x] **Step 1:** Cài TipTap v2 packages + `dompurify` trong `frontend/`.
- [x] **Step 2:** Cấu hình màu Sonner Toast đậm chữ trắng ở `App.jsx` & `styles/index.css`.
- [x] **Step 3:** Xây dựng `richText.js` & `RichTextEditor.jsx` (kèm unit test) hỗ trợ paste từ Word sạch đẹp, toolbar đầy đủ, và chế độ phóng to toàn màn hình.
- [x] **Step 4:** Nâng cấp `TaskFormModal.jsx` (layout 2 cột `max-w-5xl` + tích hợp `RichTextEditor` + fix `handleDurationChange` tính lại Deadline khi cả tăng lẫn giảm giờ ở cả mode create & edit).
- [x] **Step 5:** Chỉnh `TasksTable.jsx` (`table-fixed w-full`, tỷ lệ cột tổng 100%, không tràn ngang) + thêm nút **Edit (`Pencil`)** ở cột `THAO TÁC` + chỉnh `TasksPage.jsx` full-width.
- [x] **Step 6:** Cập nhật `TasksPage.test.jsx`, chạy `cd frontend; npm test; npm run build`.

---

### Task 3: Review Bảo mật & XSS + Docker Rebuild & Live E2E Verification (Parallel Subagents)

- [x] **Step 1:** Subagent `Security & Code Reviewer` kiểm toán XSS (Word paste / `<script>` / `javascript:` URLs), `handleDurationChange` (tăng & giảm giờ), `table-fixed` overflow, Edit icon, màu Sonner & Skill docs.
- [x] **Step 2:** Subagent `Docker & Live E2E Verifier` chạy `docker compose up -d --build`, kiểm thử live API lưu mô tả HTML từ Word + lọc Stored XSS trên PostgreSQL 16, dọn sạch dữ liệu test.
- [x] **Step 3:** Khắc phục mọi phát hiện (nếu có), báo cáo kết quả và chờ người dùng duyệt commit.
