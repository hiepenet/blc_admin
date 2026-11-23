# Tasks & Task Types Database Schema Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (chạy subagent song song theo quy tắc `AGENTS.md`) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tạo 2 bảng cơ sở dữ liệu `task_types` (4 cột) và `tasks` (24 cột) cùng 2 enum `TaskPriority` (`0`, `1`) và `TaskStatus` (`Draft`, `To Do`, `In Progress`, `Completed`) trong PostgreSQL qua Prisma trên nhánh `feat/tasks-schema`, nạp sẵn 23 loại công việc vào `task_types` rồi xóa file seed tạm, không thêm API hay UI.

**Architecture:**
- Mở rộng [backend/prisma/schema.prisma](file:///d:/blc_admin/backend/prisma/schema.prisma) với 2 enum `TaskPriority`, `TaskStatus` và 2 model `TaskType` (`@@map("task_types")`), `Task` (`@@map("tasks")`), thiết lập khóa ngoại `tasks.Type -> task_types.type_id` và `tasks.(Assignee, Created_By, Supervisor) -> users.ID` (`onDelete: SetNull`).
- Đồng bộ schema trực tiếp lên container PostgreSQL (`blc_postgres`) bằng `npx prisma db push` và sinh lại Prisma Client (`npx prisma generate`).
- Chạy script nạp tạm 23 bản ghi `task_types` theo đúng bảng dữ liệu trong ảnh, xác minh đủ 23 dòng trong PostgreSQL, sau đó **xóa hoàn toàn script nạp tạm** để không bao giờ seed lại khi khởi động dự án.

**Tech Stack:** PostgreSQL 16, Prisma 6, Docker Compose (`blc_postgres`, `blc_backend`), Vitest (chạy lại suite hiện có đảm bảo không regression).

**Spec:** [AGENTS.md](file:///d:/blc_admin/AGENTS.md), [rules/DATABASE.md](file:///d:/blc_admin/rules/DATABASE.md).

## Global Constraints
- **Scope Strictness:** Chỉ tạo bảng `task_types` & `tasks` và nạp dữ liệu khởi tạo 23 dòng `task_types` (rồi xóa file seed). **KHÔNG** tạo API, route, controller, service hay giao diện Frontend nào khác.
- **Strict Schema Integrity:**
  - Bảng `users` giữ nguyên đúng 12 cột DB (chỉ thêm các trường quan hệ ngược của Prisma — không tạo thêm cột DB).
  - Bảng `task_types` có **đúng 4 cột**: `type_id`, `type_name`, `type_description`, `type_priority`.
  - Bảng `tasks` có **đúng 24 cột**: `ID`, `Title`, `Description`, `Type`, `Priority`, `Status`, `Assignee`, `Assignee_Seen_At`, `Created_By`, `Collaborators`, `Supervisor`, `Created_At`, `Accepted`, `StartDate`, `Deadline`, `AI_Review_At`, `AI_Smart_Scores`, `AI_Improvement_Suggestions`, `AI_Resolve_Suggestions`, `AI_Review_Count`, `Duration`, `Progress`, `Updated_At`, `Attached_URLs`.
  - Toàn bộ 4 trường chức năng AI (`AI_Review_At`, `AI_Smart_Scores`, `AI_Improvement_Suggestions`, `AI_Resolve_Suggestions`) dùng kiểu **`Json?`** (`JSONB` trong PostgreSQL).
- **Enums:**
  - `TaskPriority`: `P0 @map("0")`, `P1 @map("1")` (áp dụng cho `tasks.Priority` và `task_types.type_priority`).
  - `TaskStatus`: `Draft @map("Draft")`, `To_Do @map("To Do")`, `In_Progress @map("In Progress")`, `Completed @map("Completed")`.
- **No Persistent Seed File:** File nạp tạm 23 dòng `task_types` **phải bị xóa ngay sau khi nạp thành công** vào PostgreSQL.
- **Git Workflow:** Thực hiện trên nhánh `feat/tasks-schema`. Chỉ `git commit` sau khi người dùng kiểm tra và duyệt.

## Review Focus
1. **Ràng buộc 24 cột & 4 cột chính xác tuyệt đối:** Kiểm tra bằng `\d+ task_types` và `\d+ tasks` trong PostgreSQL xác nhận đúng tên cột, đúng kiểu dữ liệu (`jsonb`, `enum`, `date`, `timestamptz`), không dư bất kỳ cột nào.
2. **Enum `0` và `1` trong Prisma:** Prisma không cho tên identifier enum bắt đầu bằng chữ số nên phải khai báo `P0 @map("0")` và `P1 @map("1")`, đảm bảo giá trị lưu thực tế trong PostgreSQL là `'0'` và `'1'`.
3. **23 dòng dữ liệu `task_types` chính xác 100%:** Dòng `DevOps - CI/CD` có `type_name = 'Phát triển - Vận hành - CI/CD'`, `type_priority = '1'`; giữ nguyên toàn bộ 23 `type_id` đúng như ảnh mẫu (bao gồm `Maintaince`, `Zalo Mini App`, `Core_1.0`, `Core_2.0`...).
4. **Dọn sạch script seed tạm:** Xác minh bằng `git status` không còn tồn tại bất kỳ file seed nào sau khi nạp xong.
5. **Không ảnh hưởng hệ thống đang chạy:** Toàn bộ 52 backend tests hiện có vẫn PASS và container `blc_backend` khởi động lại bình thường sau khi cập nhật `schema.prisma`.

---

### Task 1: Cập nhật Prisma Schema (`TaskPriority`, `TaskStatus`, `TaskType`, `Task`)

**Files:**
- Modify: `backend/prisma/schema.prisma`

**Interfaces:**
- Produces:
  - `enum TaskPriority` (`P0 @map("0")`, `P1 @map("1")`)
  - `enum TaskStatus` (`Draft @map("Draft")`, `To_Do @map("To Do")`, `In_Progress @map("In Progress")`, `Completed @map("Completed")`)
  - `model TaskType` (`@@map("task_types")`) — đúng 4 cột:
    - `typeId String @id @map("type_id") @db.VarChar(50)`
    - `typeName String @map("type_name") @db.VarChar(100)`
    - `typeDescription String? @map("type_description") @db.Text`
    - `typePriority TaskPriority @default(P0) @map("type_priority")`
  - `model Task` (`@@map("tasks")`) — đúng 24 cột:
    - `id String @id @map("ID") @db.VarChar(50)`
    - `title String @map("Title") @db.VarChar(255)`
    - `description String? @map("Description") @db.Text`
    - `type String @map("Type") @db.VarChar(50)` (FK -> `TaskType.typeId`, `onDelete: Restrict`)
    - `priority TaskPriority @default(P0) @map("Priority")`
    - `status TaskStatus @default(Draft) @map("Status")`
    - `assignee String? @map("Assignee") @db.VarChar(20)` (FK -> `User.id`, `onDelete: SetNull`)
    - `assigneeSeenAt DateTime? @map("Assignee_Seen_At") @db.Timestamptz(6)`
    - `createdBy String? @map("Created_By") @db.VarChar(20)` (FK -> `User.id`, `onDelete: SetNull`)
    - `collaborators Json? @map("Collaborators")`
    - `supervisor String? @map("Supervisor") @db.VarChar(20)` (FK -> `User.id`, `onDelete: SetNull`)
    - `createdAt DateTime @default(now()) @map("Created_At") @db.Timestamptz(6)`
    - `accepted Boolean @default(false) @map("Accepted")`
    - `startDate DateTime? @map("StartDate") @db.Date`
    - `deadline DateTime? @map("Deadline") @db.Date`
    - `aiReviewAt Json? @map("AI_Review_At")`
    - `aiSmartScores Json? @map("AI_Smart_Scores")`
    - `aiImprovementSuggestions Json? @map("AI_Improvement_Suggestions")`
    - `aiResolveSuggestions Json? @map("AI_Resolve_Suggestions")`
    - `aiReviewCount Int @default(0) @map("AI_Review_Count")`
    - `duration Float? @map("Duration")`
    - `progress Int @default(0) @map("Progress")`
    - `updatedAt DateTime @updatedAt @map("Updated_At") @db.Timestamptz(6)`
    - `attachedUrls Json? @map("Attached_URLs")`
  - Indexes trên `tasks`: `@@index([type])`, `@@index([status])`, `@@index([priority])`, `@@index([assignee])`, `@@index([createdBy])`, `@@index([supervisor])`, `@@index([deadline])`.

- [x] **Step 1: Bổ sung 2 enum và 2 model vào `backend/prisma/schema.prisma`**
  - Thêm các trường quan hệ ngược (`assignedTasks`, `createdTasks`, `supervisedTasks`) vào `model User` (không tạo thêm cột DB).
- [x] **Step 2: Kiểm tra cú pháp & sinh Prisma Client**
  - Chạy: `cd backend; npx prisma validate; npx prisma generate`
  - Expected: `The schema at prisma\schema.prisma is valid` và `Generated Prisma Client` thành công.

---

### Task 2: Đẩy Schema lên PostgreSQL (Docker), Nạp 23 dòng `task_types` & Xóa File Seed Tạm

**Files:**
- Temporary Create & Delete: script nạp tạm 23 bản ghi `task_types` (chạy xong xóa ngay).

**Interfaces:**
- Consumes: `blc_postgres` container, `backend/prisma/schema.prisma`.
- Produces: 2 bảng `task_types` (23 dòng dữ liệu) và `tasks` (0 dòng) tồn tại thực tế trong PostgreSQL `blc_admin`.

- [x] **Step 1: Rebuild container `blc_backend` để chạy `npx prisma db push` đồng bộ 2 bảng mới lên `blc_postgres`**
  - Chạy: `docker compose up -d --build backend`
  - Expected: Log `Your database is now in sync with your Prisma schema` và server lắng nghe cổng `5000`.
- [x] **Step 2: Tạo script tạm nạp đủ 23 dòng `task_types`, chạy nạp vào DB, sau đó XÓA ngay script tạm**
  - 23 bản ghi đầy đủ:
    1. `Core_1.0` | `Core 1.0` | `Hệ thống Core 1.0` | `1`
    2. `Core_2.0` | `Core 2.0` | `Hệ thống Core 2.0` | `1`
    3. `PosAI` | `POS AI` | `Dự án POS AI` | `1`
    4. `eInvoice` | `Hoá đơn` | `Hệ thống Quản lý hoá đơn điện tử` | `0`
    5. `Attendance` | `Điểm danh` | `Hệ thống điểm danh` | `0`
    6. `Bank` | `Tích hợp Bank` | `Triển khai tích hợp Ngân hàng` | `1`
    7. `MobileApp` | `Mobile App` | `Ứng dụng Tingo Pay` | `1`
    8. `Merchant` | `Tích hợp đối tác` | `Tích hợp đối tác, khách hàng...` | `1`
    9. `N8N` | `N8N - AI Agent` | `N8N - AI Agent` | `0`
    10. `Web` | `Web` | `Hạng mục cho Website` | `0`
    11. `Maintaince` | `Bảo trì - Sửa chữa` | `Bảo trì - Sửa chữa` | `0`
    12. `SysOps` | `Hạ tầng - Vận hành` | `Các công việc Hạ tầng - Vận hành` | `1`
    13. `Test` | `Kiểm thử` | `Kiểm thử, Review, QA/QC...` | `0`
    14. `Documentation` | `Tài liệu - Quy trình` | `Xây dựng Tài liệu - Quy trình` | `0`
    15. `Operation` | `Hành chính` | `Công việc Hành chính - Nhân sự` | `0`
    16. `Support` | `Hỗ trợ` | `Các công việc Hỗ trợ khách hàng, đối tác` | `0`
    17. `Production` | `Sản phẩm - Chính sách` | `Xây dựng Sản phẩm, Chính sách, Pháp chế...` | `0`
    18. `Management` | `Quản lý - Vận hành` | `Quản lý - Vận hành` | `0`
    19. `Meeting` | `Họp/Trao đổi` | `Họp/Trao đổi` | `0`
    20. `RnD` | `Nghiên cứu - Phát triển` | `Các công việc liên quan RnD` | `0`
    21. `DevOps - CI/CD` | `Phát triển - Vận hành - CI/CD` | `Công việc về Phát triển - Vận hành và CI CD` | `1`
    22. `Zalo Mini App` | `Zalo Mini App` | `Dự án Zalo Mini App` | `0`
    23. `Other` | `Khác` | `Công việc khác` | `0`
  - Xóa file seed tạm ngay sau khi thực thi thành công.

---

### Task 3: Kiểm chứng Schema DB, Dữ liệu & Kiểm thử Regression (Parallel Subagents)

**Files:**
- Verify: `backend/prisma/schema.prisma`, PostgreSQL `blc_admin`, Backend tests.

- [x] **Step 1: Kiểm chứng cấu trúc 2 bảng và 23 dòng dữ liệu trực tiếp trên PostgreSQL**
  - Chạy `\d+ task_types`, `\d+ tasks`, và `SELECT type_id, type_name, type_priority FROM task_types;` trong `blc_postgres`.
  - Xác nhận đúng 4 cột (`task_types`), 24 cột (`tasks`), đúng enum `TaskPriority` (`0`, `1`) & `TaskStatus` (`Draft`, `To Do`, `In Progress`, `Completed`), đúng 4 cột AI là `jsonb`, và đủ 23 dòng `task_types`.
- [x] **Step 2: Chạy toàn bộ Backend test suite (`cd backend; npm test`) & kiểm tra `git status`**
  - Xác nhận 52/52 tests PASS, không còn file seed tạm trong repo, và giữ trạng thái chưa commit để chờ người dùng duyệt.
