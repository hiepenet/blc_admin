# Setup Frameworks & Agent Skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khởi tạo `package.json`, cài đặt toàn bộ dependencies/frameworks cần thiết cho Backend (Node.js/Express/Prisma) và Frontend (React/Vite/Tailwind), đồng thời nạp các AI Agent Skills thiết yếu vào dự án.

**Architecture:** Thiết lập cấu hình độc lập cho 2 phân hệ: `backend/` (REST API server modular monolith) và `frontend/` (SPA React + Vite). Không chia sẻ node_modules chung nhằm giữ vững ranh giới repository (Repository Boundaries). Đồng bộ bộ kỹ năng chuyên biệt vào `.agents/skills/` theo chuẩn khuyến nghị trong `skills/README.md`.

**Tech Stack:** 
- Frontend: React 18/19, Vite, Tailwind CSS, React Router v6, Axios, TanStack Query, React Hook Form, Zod, Lucide React.
- Backend: Node.js, Express, Prisma ORM, PostgreSQL client, Zod, bcryptjs, jsonwebtoken, cors, helmet, express-rate-limit, cookie-parser, dotenv.
- Testing: Vitest, Supertest, React Testing Library.
- Agent Skills: frontend-design, vercel-react-best-practices, nodejs-best-practices, expressjs, postgresql, prisma, test-driven-development, security-review.

**Spec:** [docs/PROJECT_OVERVIEW.md](file:///d:/blc_admin/docs/PROJECT_OVERVIEW.md), [rules/BACKEND.md](file:///d:/blc_admin/rules/BACKEND.md), [rules/FRONTEND.md](file:///d:/blc_admin/rules/FRONTEND.md), [rules/DATABASE.md](file:///d:/blc_admin/rules/DATABASE.md), [skills/README.md](file:///d:/blc_admin/skills/README.md).

## Global Constraints
- `frontend/` chỉ chứa browser-facing React code; `backend/` chỉ chứa server-side code.
- Tuyệt đối không dùng chung hay gộp dependencies giữa FE và BE; giữ file `.env` và `package.json` tách bạch.
- Không chỉnh sửa file lockfile thủ công.
- Không cài các thư viện thừa ngoài phạm vi stack đã duyệt trong `AGENTS.md`.
- Các skill AI phải được lưu trữ trong `.agents/skills/` hoặc `.agent/skills/` của dự án để agent nhận diện cục bộ.

## Review Focus
1. Sai lệch phiên bản Node hoặc xung đột module ES Module (`"type": "module"`) vs CommonJS trong backend.
2. Thiếu file cấu hình bắt buộc (`vite.config.js`, `tailwind.config.js`, `postcss.config.js`) khiến build frontend thất bại trong Docker.
3. Prisma CLI chưa khởi tạo được file `schema.prisma` tại `backend/prisma/schema.prisma`.
4. Thiếu script kiểm tra chất lượng chuẩn trong `package.json` (`dev`, `build`, `lint`, `test`).
5. Thư mục skill thiếu file `SKILL.md` hoặc cấu trúc frontmatter YAML không hợp lệ.

---

### Task 1: Khởi tạo và cài đặt Backend (Node.js + Express + Prisma)

**Files:**
- Create: `backend/package.json`
- Create: `backend/prisma/schema.prisma`
- Create: `backend/.env.example`
- Create: `backend/src/app.js`
- Create: `backend/src/server.js`
- Test: `backend/tests/unit/health.test.js`

**Interfaces:**
- Consumes: PostgreSQL connection string từ biến môi trường `DATABASE_URL`.
- Produces: REST API server chạy trên cổng `PORT` (mặc định 5000) với endpoint `/api/v1/health`.

- [x] **Step 1: Khởi tạo `backend/package.json`**
  - Cấu hình `"type": "module"`, khai báo dependencies: `express`, `cors`, `helmet`, `dotenv`, `zod`, `cookie-parser`, `express-rate-limit`, `jsonwebtoken`, `bcryptjs`, `@prisma/client`.
  - Khai báo devDependencies: `prisma`, `nodemon`, `vitest`, `supertest`.
  - Khai báo scripts: `"dev": "nodemon src/server.js"`, `"start": "node src/server.js"`, `"test": "vitest run"`, `"prisma:generate": "prisma generate"`, `"prisma:migrate": "prisma migrate dev"`.

- [x] **Step 2: Khởi tạo `backend/prisma/schema.prisma` và `backend/.env.example`**
  - Cấu hình `datasource db` với `provider = "postgresql"` và `generator client` với `provider = "prisma-client-js"`.
  - Tạo model mẫu ban đầu (ví dụ: `User` theo chuẩn `rules/DATABASE.md`).
  - Tạo `backend/.env.example` với `PORT=5000` và `DATABASE_URL=postgresql://postgres:postgres_password@localhost:5432/blc_admin?schema=public`.

- [x] **Step 3: Viết test mẫu kiểm tra endpoint `/api/v1/health`**
  - Tạo `backend/tests/unit/health.test.js` kiểm tra endpoint GET `/api/v1/health` trả về status 200 và `{ success: true, data: { status: "ok" } }`.

- [x] **Step 4: Chạy test để xác nhận test fail (TDD Red)**
  - Chạy `npm test` trong `backend/` và kiểm tra lỗi do chưa có server/app.

- [x] **Step 5: Cài đặt dependencies và triển khai `backend/src/app.js` & `backend/src/server.js`**
  - Chạy `npm install` trong `backend/`.
  - Triển khai `backend/src/app.js` tích hợp middleware an toàn (`helmet`, `cors`, `express.json`) và route `/api/v1/health`.
  - Triển khai `backend/src/server.js` khởi động HTTP listener.

- [x] **Step 6: Chạy test và build xác thực (TDD Green)**
  - Chạy `npm test` trong `backend/` để xác nhận test pass.
  - Chạy `npx prisma generate` để đảm bảo Prisma Client được sinh ra thành công.

---

### Task 2: Khởi tạo và cài đặt Frontend (React + Vite + Tailwind CSS)

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/vite.config.js`
- Create: `frontend/tailwind.config.js`
- Create: `frontend/postcss.config.js`
- Create: `frontend/index.html`
- Create: `frontend/src/main.jsx`
- Create: `frontend/src/app/App.jsx`
- Create: `frontend/src/styles/index.css`
- Test: `frontend/src/app/App.test.jsx`

**Interfaces:**
- Consumes: REST API backend qua reverse proxy `/api/v1`.
- Produces: Ứng dụng SPA React hỗ trợ routing, Tailwind styling và build tĩnh vào `dist/`.

- [x] **Step 1: Khởi tạo `frontend/package.json`**
  - Khai báo dependencies: `react`, `react-dom`, `react-router-dom`, `axios`, `@tanstack/react-query`, `lucide-react`, `clsx`, `tailwind-merge`, `react-hook-form`, `@hookform/resolvers`, `zod`.
  - Khai báo devDependencies: `vite`, `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
  - Khai báo scripts: `"dev": "vite"`, `"build": "vite build"`, `"preview": "vite preview"`, `"test": "vitest run"`.

- [x] **Step 2: Cấu hình `vite.config.js`, `tailwind.config.js`, `postcss.config.js`**
  - Thiết lập proxy trong `vite.config.js`: forward `/api` về `http://localhost:5000`.
  - Cấu hình content paths cho Tailwind: `"./index.html"`, `"./src/**/*.{js,ts,jsx,tsx}"`.
  - Import Tailwind directives (`@tailwind base; @tailwind components; @tailwind utilities;`) vào `src/styles/index.css`.

- [x] **Step 3: Viết test mẫu kiểm tra render Component `App`**
  - Tạo `frontend/src/app/App.test.jsx` kiểm tra tiêu đề hoặc layout chính xuất hiện trên DOM.

- [x] **Step 4: Chạy test để xác nhận test fail**
  - Chạy `npm test` trong `frontend/`.

- [x] **Step 5: Cài đặt dependencies và triển khai mã nguồn ban đầu cho Frontend**
  - Chạy `npm install` trong `frontend/`.
  - Tạo `frontend/index.html`, `frontend/src/main.jsx`, `frontend/src/app/App.jsx`.

- [x] **Step 6: Chạy test và verify build Vite**
  - Chạy `npm test` trong `frontend/` để kiểm tra test pass.
  - Chạy `npm run build` kiểm tra thư mục `dist/` được sinh ra sạch sẽ.

---

### Task 3: Thiết lập bộ AI Agent Skills theo chuẩn dự án

**Files:**
- Create: `d:\blc_admin\.agents\skills\frontend-design\SKILL.md`
- Create: `d:\blc_admin\.agents\skills\nodejs-best-practices\SKILL.md`
- Create: `d:\blc_admin\.agents\skills\api-design\SKILL.md`
- Create: `d:\blc_admin\.agents\skills\postgresql-prisma\SKILL.md`
- Create: `d:\blc_admin\.agents\skills\security-review\SKILL.md`
- Test: Xác thực danh sách skills bằng kiểm tra cấu trúc thư mục và nội dung frontmatter.

**Interfaces:**
- Consumes: Quy chuẩn từ `skills/README.md` và các rule trong `rules/`.
- Produces: Bộ skill cục bộ nằm tại `d:\blc_admin\.agents\skills/` phục vụ AI agent trong toàn bộ vòng đời dự án.

- [x] **Step 1: Rà soát danh mục skill tối thiểu theo `skills/README.md`**
  - Đối chiếu 4 nhóm kỹ năng: Frontend, Backend, Database, Security & Quality.
  - Tận dụng các skill sẵn có trong môi trường và tạo playbook chi tiết cho các skill còn thiếu.

- [x] **Step 2: Khởi tạo thư mục và các file `SKILL.md` chuẩn hóa**
  - `frontend-design`: Quy tắc thiết kế UI/UX, phân cấp thị giác, token màu sắc, responsive.
  - `nodejs-best-practices`: Quản lý async/await, unhandled promise rejections, graceful shutdown.
  - `api-design`: Chuẩn hóa REST endpoint, response envelope theo `docs/API_CONVENTIONS.md`.
  - `postgresql-prisma`: Migration an toàn, indexing, chống N+1, schema modeling.
  - `security-review`: Review mật khẩu, auth middleware, CORS, token, input validation.

- [x] **Step 3: Kiểm tra tính hợp lệ của toàn bộ file Skill**
  - Xác nhận mỗi file đều có đầy đủ YAML frontmatter (`name`, `description`) và nội dung hướng dẫn chi tiết.

---

### Task 4: Kiểm thử toàn diện và xác thực tương thích Docker

**Files:**
- Verify: `d:\blc_admin\backend\Dockerfile`
- Verify: `d:\blc_admin\frontend\Dockerfile`
- Verify: `d:\blc_admin\docker-compose.yml`

- [x] **Step 1: Chạy test suite ở cả Backend và Frontend**
  - Chạy lệnh test ở cả 2 thư mục và xác nhận kết quả 100% pass.

- [x] **Step 2: Thử nghiệm Build Docker cho Backend & Frontend**
  - Chạy kiểm tra cú pháp Dockerfile và build thử nghiệm để đảm bảo không bị thiếu files hoặc sai lệnh build (`npm ci`, `npm run build`, `prisma generate`).

- [x] **Step 3: Báo cáo kết quả và tổng kết tài liệu**
  - Cập nhật tài liệu hướng dẫn khởi chạy trong `README.md` (nếu cần).
