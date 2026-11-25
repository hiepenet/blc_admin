# PRD — BLC Admin · Hệ thống Quản trị Nội bộ
**Product Requirements Document — v1.0**  
**Tổ chức:** CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM  
**Ngày:** 2026-11-25  
**Trạng thái:** Living Document  

---

## Mục lục

1. [Tổng quan sản phẩm](#1-tổng-quan-sản-phẩm)
2. [Người dùng & Phân quyền (RBAC)](#2-người-dùng--phân-quyền-rbac)
3. [Kiến trúc hệ thống](#3-kiến-trúc-hệ-thống)
4. [Database Schema](#4-database-schema)
5. [API Specification](#5-api-specification)
6. [Phân hệ chức năng](#6-phân-hệ-chức-năng)
   - 6.1 [Dashboard](#61-dashboard)
   - 6.2 [Danh sách công việc (Tasks)](#62-danh-sách-công-việc-tasks)
   - 6.3 [Báo cáo lỗi & Sự cố (Issues)](#63-báo-cáo-lỗi--sự-cố-issues)
   - 6.4 [Yêu cầu - Đề nghị (Off Requests)](#64-yêu-cầu---đề-nghị-off-requests)
   - 6.5 [Năng suất (Productivity)](#65-năng-suất-productivity)
   - 6.6 [Nhân viên (Users)](#66-nhân-viên-users)
   - 6.7 [Cài đặt (Settings)](#67-cài-đặt-settings)
7. [Business Rules & Workflows](#7-business-rules--workflows)
8. [Yêu cầu phi chức năng](#8-yêu-cầu-phi-chức-năng)
9. [Cấu trúc dự án](#9-cấu-trúc-dự-án)
10. [Danh mục TaskType](#10-danh-mục-tasktype)
11. [Roadmap & Tính năng chờ phát triển](#11-roadmap--tính-năng-chờ-phát-triển)

---

## 1. Tổng quan sản phẩm

### 1.1 Mô tả
**BLC Admin** là hệ thống quản trị nội bộ dành cho BLUECOM VIỆT NAM, cung cấp bảng điều khiển tập trung để:
- Theo dõi tiến độ công việc (Task tracking)
- Báo cáo và xử lý sự cố kỹ thuật (Issue management)
- Quản lý đơn xin nghỉ phép (Leave request workflow)
- Đánh giá năng suất nhân viên (Productivity leaderboard)
- Quản lý thông tin nhân sự (HR management)

### 1.2 Mục tiêu sản phẩm

| Mục tiêu | Chỉ số đo lường |
|----------|-----------------|
| Minh bạch tiến độ công việc | 100% task được gắn assignee, deadline, loại |
| Rút ngắn thời gian duyệt nghỉ phép | Workflow duyệt ≤ 1 ngày làm việc |
| Đánh giá năng suất khách quan | PPI được tính tự động, cập nhật theo ngày |
| Giảm thời gian báo cáo sự cố | Issue được tạo ≤ 5 phút, có ảnh đính kèm |

### 1.3 Phạm vi phiên bản hiện tại (v1.0)
- 7 màn hình chức năng hoạt động
- Xác thực JWT, phân quyền theo vai trò
- Không có module tài chính, lương, chấm công tích hợp (scope tương lai)

---

## 2. Người dùng & Phân quyền (RBAC)

### 2.1 Vai trò (Role)

| Role | Mô tả | Phòng ban |
|------|-------|-----------|
| `BoD` | Ban Giám đốc — quyền cao nhất | BoD |
| `Manager` | Trưởng nhóm / Quản lý phòng | IT, Sale, Finance, BoD |
| `Dev` | Lập trình viên | IT |
| `Sale` | Nhân viên kinh doanh | Sale |
| `IT_Support` | Hỗ trợ kỹ thuật | IT |
| `Staff` | Nhân viên văn phòng | Finance |
| `Finance` | Kế toán / Tài chính | Finance |
| `Marketing` | Marketing | Sale |

### 2.2 Phòng ban (Dept)

| Dept | Vai trò thuộc |
|------|---------------|
| `IT` | Dev, IT_Support, Manager |
| `Sale` | Sale, Marketing, Manager |
| `Finance` | Staff, Finance, Manager |
| `BoD` | BoD, Manager |

### 2.3 Ma trận phân quyền theo module

> [!NOTE]
> Bảng này đã được đối chiếu trực tiếp với source code (route handlers, service functions, middleware). Các cột "Người liên quan" = assignee + supervisor + creator + collaborator của entity đó.

#### Dashboard

| Hành động | BoD | Manager | Dev/Sale/IT_Support/Staff/Finance/Marketing |
|-----------|-----|---------|---------------------------------------------|
| Xem KPI tổng hợp | ✅ Toàn bộ hệ thống | ✅ Giới hạn theo phòng | ✅ Giới hạn theo cá nhân |
| Xem Pending Approvals (task chờ duyệt) | ✅ Tất cả task Draft | ✅ Task Draft mình là Supervisor | ✅ Task Draft mình là Supervisor |
| Duyệt task nhanh từ Dashboard | ✅ | ✅ Nếu là Supervisor của task | ✅ Nếu là Supervisor của task |
| Xem Notification Bell | ✅ | ✅ | ✅ |

#### Tasks — Công việc

| Hành động | BoD | Manager | Dev/Sale/IT_Support/Staff/Finance/Marketing |
|-----------|-----|---------|---------------------------------------------|
| Xem danh sách | ✅ Task không Draft + Draft của mình | ✅ Task không Draft + Draft của mình | ✅ Task không Draft + Draft của mình |
| Tạo task | ✅ (Draft hoặc To\_Do) | ✅ (Draft hoặc To\_Do) | ✅ (Draft hoặc To\_Do) |
| Sửa task | ✅ Tất cả task mình liên quan | ✅ Task mình là người liên quan | ✅ Task mình là người liên quan |
| Duyệt (Draft → To\_Do) | ✅ Tất cả | ✅ Nếu là Supervisor của task | ✅ Nếu là Supervisor của task |
| Xóa task | ✅ Tất cả | ✅ Task do mình tạo | ✅ Task do mình tạo |
| BoD Workload Cards | ✅ Chỉ BLC-001 BoD | ❌ | ❌ |

#### Issues — Sự cố

| Hành động | BoD | Manager | Dev/Sale/IT_Support/Staff/Finance/Marketing |
|-----------|-----|---------|---------------------------------------------|
| Xem danh sách | ✅ Tất cả | ✅ Tất cả | ✅ Tất cả |
| Tạo issue | ✅ | ✅ | ✅ |
| Sửa issue | ✅ Tất cả | ✅ Issue mình là người liên quan | ✅ Issue mình là người liên quan |
| Xóa issue | ✅ Tất cả | ✅ Issue do mình báo cáo | ✅ Issue do mình báo cáo |

#### Off Requests — Yêu cầu nghỉ

| Hành động | BoD | Manager | Dev/Sale/IT_Support/Staff/Finance/Marketing |
|-----------|-----|---------|---------------------------------------------|
| Xem danh sách | ✅ Tất cả phòng | ✅ Chỉ phòng mình | ✅ Chỉ đơn của mình |
| Tạo đơn | ✅ | ✅ | ✅ |
| Duyệt đơn | ✅ Mọi đơn, mọi số ngày | ✅ Phòng mình, < 2 ngày, **không phải đơn của mình** | ❌ |
| Từ chối đơn | ✅ | ✅ Phòng mình, < 2 ngày, không phải đơn của mình | ❌ |
| Hủy đơn | ✅ Mọi đơn | ✅ Đơn của mình (Waiting) | ✅ Đơn của mình (Waiting) |
| Quản lý ngày lễ (thêm/xóa) | ✅ | ❌ | ❌ |

#### Các module khác

| Module | BoD | Manager | Dev/Sale/IT_Support/Staff/Finance/Marketing |
|--------|-----|---------|---------------------------------------------|
| Productivity — Bảng xếp hạng | ✅ Chỉ BLC-001 BoD | ❌ | ❌ |
| Users — Nhân viên (CRUD) | ✅ | ❌ | ❌ |
| Settings — Thông tin cá nhân | ✅ Read-only | ✅ Read-only | ✅ Read-only |
| Settings — Quản trị & Hệ thống | ✅ | ❌ | ❌ |

### 2.4 Quy tắc đặc biệt
- **BLC-001 BoD**: Trang Năng suất và BoD Workload Cards chỉ dành cho tài khoản có **đồng thời** `role = BoD` **VÀ** `id = BLC-001`. Điều kiện AND — BoD khác (BLC-002...) không được vào.
- **Supervisor duyệt task**: Không phải chỉ BoD mới duyệt được task. Người được gán làm **Supervisor** của một task cụ thể cũng có quyền duyệt task đó (Draft → To_Do), thực hiện qua `POST /dashboard/tasks/:id/approve`.
- **Người liên quan (task/issue)**: = assignee + supervisor + createdBy + collaborator của entity đó. BoD mặc định là "liên quan" với mọi entity (sửa/xóa), **nhưng vẫn chỉ thấy Draft của bản thân** khi list (giống role khác).
- **Tạo task — status ban đầu**: Mọi role đều tạo được task với `status = Draft` hoặc `To_Do` (và `progress = 0`). Không cho phép tạo thẳng `In_Progress` hoặc `Completed`.
- **Manager duyệt Off Request**: Chỉ duyệt được khi **đồng thời**: phòng ban khớp + số ngày < 2 + **không phải đơn của chính mình**. Ngoài phạm vi đó, phải chuyển lên BoD duyệt.
- **Issues xem tất cả**: Khác với Tasks, Issues **không** bị filter theo "của mình" khi list — mọi nhân viên đều thấy toàn bộ danh sách issues.

---

## 3. Kiến trúc hệ thống

### 3.1 Tổng quan

```
┌─────────────────────────────────────────────────────────────┐
│                     Docker Compose                          │
│                                                             │
│  ┌────────────────┐    ┌────────────────┐    ┌──────────┐  │
│  │  blc_frontend  │    │  blc_backend   │    │blc_postgres│ │
│  │  (Nginx:80)    │───▶│  (Node.js:5000)│───▶│(PG:5432) │  │
│  │  React + Vite  │    │  Express +     │    │PostgreSQL│  │
│  └────────────────┘    │  Prisma ORM    │    │  v15+    │  │
│                        └────────────────┘    └──────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Tech Stack

| Thành phần | Công nghệ |
|-----------|-----------|
| Frontend Framework | React 18 + Vite 5 |
| Routing | React Router v6 |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Rich Text | TipTap |
| Charts | Recharts |
| Testing (FE) | Vitest + React Testing Library |
| Backend | Node.js + Express.js |
| ORM | Prisma 5 |
| Database | PostgreSQL 15 |
| Auth | JWT (jsonwebtoken) |
| File Upload | Multer |
| Containerization | Docker + Docker Compose |

### 3.3 Code Splitting (Frontend)
Các page được lazy-load bằng `React.lazy()`:
- `vendor-tiptap` chunk — TipTap editor
- `vendor-icons` chunk — Lucide icons  
- `vendor` chunk — React, React Router, Recharts
- Initial JS bundle: **~136 kB** (gzip)

---

## 4. Database Schema

### 4.1 Enums

```prisma
enum Role     { BoD | Manager | Dev | Sale | IT_Support | Staff | Finance | Marketing }
enum Dept     { IT | Sale | Finance | BoD }
enum TaskTypePriority  { P0 | P1 }
enum TaskPriority      { Low | Medium | High | Urgent }
enum TaskStatus        { Draft | To_Do | In_Progress | Completed }
enum IssueSeverity     { Low | Medium | High | Critical }
enum IssueStatus       { Open | In_Progress | Review | Fix | Closed }
enum OffDatetimeType   { Full | Morning | Afternoon | Multi }
enum OffRequestStatus  { Waiting | Approved | Reject | Delete }
```

### 4.2 Model: `users`

| Cột | Kiểu | Mô tả |
|-----|------|-------|
| `ID` | VARCHAR(20) PK | Auto-gen: `BLC-001`, `BLC-002`... (sequence `users_id_seq`) |
| `Name` | VARCHAR(100) | Họ và tên đầy đủ |
| `First_Name` | VARCHAR(100) nullable | Tên riêng (dùng hiển thị ngắn gọn) |
| `Email` | VARCHAR(255) UNIQUE | Email đăng nhập |
| `Phone` | VARCHAR(20) nullable | Số điện thoại |
| `Dept` | Enum Dept | Phòng ban |
| `Role` | Enum Role | Vai trò |
| `Status` | VARCHAR(50) default `Active` | `Active` / `Inactive` |
| `Last_Login_Time` | Timestamptz nullable | Lần đăng nhập gần nhất |
| `Max_Off_Days` | Int default 12 | Số ngày nghỉ tối đa trong năm |
| `HashPassword` | VARCHAR(255) | Mật khẩu băm (bcrypt) |
| `github` | VARCHAR(255) nullable | GitHub username |

### 4.3 Model: `task_types`

| Cột | Kiểu | Mô tả |
|-----|------|-------|
| `type_id` | VARCHAR(50) PK | Mã loại (e.g. `Core_1.0`, `PosAI`) |
| `type_name` | VARCHAR(100) | Tên hiển thị tiếng Việt |
| `type_description` | Text nullable | Mô tả chi tiết |
| `type_priority` | Enum TaskTypePriority | P0 (thấp) / P1 (cao) |

### 4.4 Model: `tasks`

| Cột | Kiểu | Mô tả |
|-----|------|-------|
| `ID` | VARCHAR(50) PK | Mã task (e.g. `TSK-001`) |
| `Title` | VARCHAR(255) | Tiêu đề |
| `Description` | Text nullable | Nội dung HTML (TipTap) |
| `Type` | VARCHAR(50) FK → task_types | Loại công việc |
| `Priority` | Enum TaskPriority | Độ ưu tiên |
| `Status` | Enum TaskStatus | Trạng thái |
| `Assignee` | VARCHAR(20) FK → users nullable | Người thực hiện |
| `Assignee_Seen_At` | Timestamptz nullable | Thời điểm assignee xem task |
| `Created_By` | VARCHAR(20) FK → users nullable | Người tạo |
| `Collaborators` | JSON nullable | Mảng user ID cộng tác |
| `Supervisor` | VARCHAR(20) FK → users nullable | Người giám sát |
| `Created_At` | Timestamptz | Thời gian tạo |
| `Accepted` | Boolean default false | Assignee đã xác nhận nhận việc |
| `StartDate` | Date nullable | Ngày bắt đầu |
| `Deadline` | Date nullable | Hạn chót |
| `AI_Review_At` | JSON nullable | Metadata AI review |
| `AI_Smart_Scores` | JSON nullable | Điểm AI đánh giá |
| `AI_Improvement_Suggestions` | Text nullable | Gợi ý cải thiện từ AI |

### 4.5 Model: `issues`

| Cột | Kiểu | Mô tả |
|-----|------|-------|
| `ID` | VARCHAR(50) PK | Mã sự cố (e.g. `IBS-001`) |
| `Title` | VARCHAR(255) | Tiêu đề |
| `Description` | Text nullable | Mô tả HTML |
| `System` | VARCHAR(50) FK → task_types | Hệ thống bị ảnh hưởng |
| `Severity` | Enum IssueSeverity | Mức độ nghiêm trọng |
| `Status` | Enum IssueStatus | Trạng thái xử lý |
| `Reporter` | VARCHAR(20) FK → users nullable | Người báo cáo |
| `Assignee` | VARCHAR(20) FK → users nullable | Người xử lý |
| `Supervisor` | VARCHAR(20) FK → users nullable | Người giám sát |
| `Reported_At` | Timestamptz | Thời điểm báo cáo |
| `SLA_Hours` | Int nullable | Mục tiêu giải quyết (giờ) |
| `Images` | JSON nullable | Mảng đường dẫn ảnh đính kèm |

### 4.6 Model: `settings_off_dates`

| Cột | Kiểu | Mô tả |
|-----|------|-------|
| `id` | VARCHAR(50) PK | UUID ngày nghỉ lễ |
| `name` | VARCHAR(255) | Tên ngày lễ |
| `from_date` | Date | Từ ngày |
| `to_date` | Date | Đến ngày |
| `created_by` | VARCHAR(20) FK → users | Người cấu hình |
| `created_at` | Timestamptz | Thời gian tạo |

### 4.7 Model: `off_requests`

| Cột | Kiểu | Mô tả |
|-----|------|-------|
| `off_id` | VARCHAR(50) PK | UUID đơn xin nghỉ |
| `user_id` | VARCHAR(20) FK → users | Người xin nghỉ |
| `dept_id` | Enum Dept | Phòng ban xin nghỉ |
| `off_from_datetime` | Timestamptz | Thời điểm bắt đầu nghỉ |
| `off_to_datetime` | Timestamptz | Thời điểm kết thúc nghỉ |
| `off_datetime` | Enum OffDatetimeType | Loại nghỉ (Full/Morning/Afternoon/Multi) |
| `off_type` | VARCHAR(100) default "Nghỉ phép" | Loại đơn |
| `reason` | Text | Lý do xin nghỉ |
| `created_by` | VARCHAR(20) FK → users | Người tạo đơn (có thể là BoD) |
| `created_at` | Timestamptz | Ngày tạo |
| `status` | Enum OffRequestStatus | Trạng thái duyệt |
| `approved_by` | VARCHAR(20) FK → users nullable | Người duyệt |
| `approved_at` | Timestamptz nullable | Thời điểm duyệt |

---

## 5. API Specification

**Base URL:** `http://localhost/api/v1`  
**Auth:** Bearer JWT (header: `Authorization: Bearer <token>`)

### 5.1 Auth

| Method | Path | Mô tả | Auth |
|--------|------|-------|------|
| `POST` | `/auth/login` | Đăng nhập, trả về JWT | ❌ |
| `GET` | `/auth/me` | Lấy thông tin user hiện tại | ✅ |

**POST /auth/login body:**
```json
{ "email": "thinh@vietqr.vn", "password": "123456" }
```
**Response:** `{ "token": "...", "user": { id, name, role, dept, ... } }`

### 5.2 Users

| Method | Path | Mô tả | Role |
|--------|------|-------|------|
| `GET` | `/users` | Danh sách nhân viên | BoD |
| `GET` | `/users/next-id` | Lấy ID tiếp theo (`BLC-NNN`) | BoD |
| `POST` | `/users` | Tạo nhân viên mới | BoD |
| `GET` | `/users/:id` | Chi tiết nhân viên | BoD |
| `PUT` | `/users/:id` | Cập nhật thông tin | BoD |
| `PATCH` | `/users/:id` | Cập nhật một phần (status) | BoD |

### 5.3 Tasks

| Method | Path | Mô tả | Role |
|--------|------|-------|------|
| `GET` | `/tasks` | Danh sách task (filter theo role) | All |
| `GET` | `/tasks/options/types` | Danh mục TaskType | All |
| `GET` | `/tasks/options/employees` | Danh sách nhân viên cho dropdown | All |
| `POST` | `/tasks` | Tạo task mới | All |
| `GET` | `/tasks/:id` | Chi tiết task | All |
| `PUT` | `/tasks/:id` | Cập nhật task | Owner/BoD (người liên quan) |
| `DELETE` | `/tasks/:id` | Xoá task | BoD hoặc người tạo |
| `POST` | `/dashboard/tasks/:id/approve` | Duyệt task (Draft→To_Do) | BoD hoặc Supervisor |

**Query params cho GET /tasks:**
- `status` — filter theo TaskStatus
- `type` — filter theo type_id
- `assignee` — filter theo user ID
- `priority` — filter theo TaskPriority
- `page`, `limit` — phân trang

### 5.4 Issues

| Method | Path | Mô tả | Role |
|--------|------|-------|------|
| `GET` | `/issues` | Danh sách sự cố | All |
| `POST` | `/issues` | Báo cáo sự cố mới | All |
| `GET` | `/issues/:id` | Chi tiết sự cố | All |
| `PUT` | `/issues/:id` | Cập nhật sự cố | Owner/BoD |
| `DELETE` | `/issues/:id` | Xoá sự cố | BoD |

**Upload ảnh:** `multipart/form-data` với field `images` (tối đa nhiều file)

### 5.5 Dashboard

| Method | Path | Mô tả | Role |
|--------|------|-------|------|
| `GET` | `/dashboard/summary` | KPI tổng hợp | All |
| `GET` | `/dashboard/notifications` | Danh sách thông báo cá nhân | All |
| `POST` | `/dashboard/tasks/:id/approve` | Duyệt nhanh task từ dashboard | BoD |

### 5.6 Off Requests

| Method | Path | Mô tả | Role |
|--------|------|-------|------|
| `GET` | `/off-requests` | Danh sách đơn nghỉ | All |
| `POST` | `/off-requests` | Tạo đơn xin nghỉ | All |
| `GET` | `/off-requests/holidays` | Danh sách ngày lễ | All |
| `POST` | `/off-requests/holidays` | Thêm ngày lễ | BoD |
| `DELETE` | `/off-requests/holidays/:id` | Xoá ngày lễ | BoD |
| `PATCH` | `/off-requests/:id/approve` | Duyệt đơn | BoD/Manager |
| `PATCH` | `/off-requests/:id/reject` | Từ chối đơn | BoD/Manager |
| `PATCH` | `/off-requests/:id/cancel` | Huỷ đơn (người xin) | Chủ đơn |

### 5.7 Productivity

| Method | Path | Mô tả | Role |
|--------|------|-------|------|
| `GET` | `/productivity` | Bảng xếp hạng năng suất 30 ngày | BoD + id=BLC-001 (cả hai) |

---

## 6. Phân hệ chức năng

### 6.1 Dashboard

**URL:** `/`  
**Truy cập:** Tất cả vai trò

#### 6.1.1 Thành phần giao diện

**Thẻ KPI (5 thẻ):**

| Thẻ | Chỉ số |
|-----|--------|
| Tổng công việc | Tổng số task trong hệ thống |
| Đang thực hiện | Task có status `In_Progress` |
| Hoàn thành | Task có status `Completed` |
| Sự cố mở | Issue có status ≠ `Closed` |
| Chờ duyệt | Task `Draft` + Off Request `Waiting` |

**Biểu đồ công việc theo tuần:**
- Hiển thị 5 tuần gần nhất
- Mỗi tuần: số task tạo mới + số task hoàn thành (grouped bar chart - Recharts)

**Phần Chờ duyệt (Pending Approvals — BoD only):**
- Danh sách task trạng thái `Draft` cần duyệt
- Mỗi thẻ: title, assignee, deadline, type, nút "Duyệt ngay"
- Duyệt trực tiếp không cần vào trang Tasks

**Top Performers:**
- Top 5 nhân viên hoàn thành nhiều task nhất trong 30 ngày gần nhất
- Hiển thị: avatar, tên, số task hoàn thành

**Sự cố chưa xử lý:**
- Danh sách 5 issue gần nhất chưa Closed
- Mỗi thẻ: title, system, severity, status, thời gian báo cáo

**Thống kê nghỉ phép:**
- Số đơn đang chờ duyệt
- Số ngày nghỉ trong tháng hiện tại theo phòng ban

#### 6.1.2 Notification Bell
- Vị trí: Header, góc phải
- Polling tự động mỗi **60 giây**
- Refresh khi mở dropdown
- Lắng nghe custom events: `blc:entity-created`, `blc:notifications-refresh`
- Click thông báo task → điều hướng tới `/tasks?taskId=TSK-XXX` và auto-mở modal edit
- Click thông báo issue → điều hướng tới `/issues?issueId=IBS-XXX` và auto-mở modal edit

---

### 6.2 Danh sách công việc (Tasks)

**URL:** `/tasks`  
**Truy cập:** Tất cả vai trò (dữ liệu được lọc theo role)

#### 6.2.1 Tabs lọc

| Tab | Điều kiện | Hiển thị |
|-----|-----------|----------|
| Tất cả | Tất cả status | Tất cả |
| Chờ duyệt | `status = Draft` | BoD: tất cả; Others: của mình |
| Đang làm | `status = In_Progress` | Theo role |
| Cần gấp | `deadline ≤ 3 ngày` và chưa Completed | Theo role |
| Hoàn thành | `status = Completed` | Theo role |

#### 6.2.2 Luồng trạng thái Task

```
Draft ──[BoD duyệt]──▶ To_Do ──[Assignee nhận]──▶ In_Progress ──[Hoàn thành]──▶ Completed
  │                                                                                    │
  └──────────────────────────────────[BoD reset]──────────────────────────────────────┘
```

**Quy tắc chuyển trạng thái:**
- `Draft → To_Do`: Chỉ BoD (qua nút Duyệt hoặc POST `/tasks/:id/approve`)
- `To_Do → In_Progress`: Assignee nhấn "Bắt đầu" hoặc BoD cập nhật
- `In_Progress → Completed`: Assignee hoặc BoD
- Chỉ BoD có thể xoá task

#### 6.2.3 Trường của Task

| Trường | Bắt buộc | Ghi chú |
|--------|----------|---------|
| Tiêu đề | ✅ | VARCHAR(255) |
| Loại công việc | ✅ | Dropdown từ `/tasks/options/types` |
| Độ ưu tiên | ✅ | Low / Medium / High / Urgent |
| Trạng thái | ✅ | Auto: Draft khi tạo |
| Người thực hiện | ❌ | Dropdown từ `/tasks/options/employees` |
| Giám sát | ❌ | Dropdown |
| Cộng tác viên | ❌ | Multi-select |
| Ngày bắt đầu | ❌ | Date picker VN format |
| Hạn chót | ❌ | Date picker VN format |
| Mô tả | ❌ | Rich text (TipTap HTML) |

#### 6.2.4 BoD Workload View
- Hiển thị khi người dùng là BoD
- Thẻ tổng hợp cho từng nhân viên: số task đang làm, task hoàn thành, task quá hạn
- Component: `BoDWorkloadCards.jsx`

#### 6.2.5 Deep-link từ Notification
URL format: `/tasks?taskId=TSK-001`  
→ Trang Tasks tự động mở modal edit của task tương ứng  
→ Đóng modal: xoá param khỏi URL

---

### 6.3 Báo cáo lỗi & Sự cố (Issues)

**URL:** `/issues`  
**Truy cập:** Tất cả vai trò

#### 6.3.1 KPI Cards (5 thẻ theo hệ thống)

Mỗi thẻ hiển thị số issue **Open** theo hệ thống:

| Hệ thống | TaskType ID |
|----------|------------|
| Core 1.0 | `Core_1.0` |
| Core 2.0 | `Core_2.0` |
| eInvoice | `eInvoice` |
| Attendance | `Attendance` |
| Mobile App | `MobileApp` |

#### 6.3.2 Luồng trạng thái Issue

```
Open ──▶ In_Progress ──▶ Review ──▶ Fix ──▶ Closed
  ▲                                            │
  └────────────────[Reopen]───────────────────┘
```

#### 6.3.3 Trường của Issue

| Trường | Bắt buộc | Ghi chú |
|--------|----------|---------|
| Tiêu đề | ✅ | VARCHAR(255) |
| Hệ thống | ✅ | Dropdown task_types |
| Mức độ | ✅ | Low / Medium / High / Critical |
| Trạng thái | ✅ | Default: Open |
| Người báo cáo | ✅ | Auto: current user |
| Người xử lý | ❌ | Dropdown nhân viên |
| Giám sát | ❌ | Dropdown |
| SLA (giờ) | ❌ | Số nguyên |
| Mô tả | ❌ | Rich text HTML |
| Ảnh đính kèm | ❌ | Upload nhiều file (Multer) |

#### 6.3.4 Thống kê theo tháng
- Biểu đồ cột: số issue tạo mới vs. số issue đóng theo tháng (12 tháng gần nhất)

---

### 6.4 Yêu cầu - Đề nghị (Off Requests)

**URL:** `/off-requests`  
**Truy cập:** Tất cả vai trò

#### 6.4.1 Loại nghỉ

| Loại | OffDatetimeType | Số ngày tính |
|------|-----------------|--------------|
| Cả ngày | `Full` | 1.0 |
| Buổi sáng | `Morning` | 0.5 |
| Buổi chiều | `Afternoon` | 0.5 |
| Nhiều ngày | `Multi` | Tính theo ngày làm việc thực tế |

#### 6.4.2 Tính số ngày làm việc
- Loại trừ **Thứ Bảy, Chủ Nhật**
- Loại trừ **ngày lễ** được cấu hình trong `settings_off_dates`
- Áp dụng cho loại `Multi`: đếm ngày làm việc từ `off_from_datetime` đến `off_to_datetime`

#### 6.4.3 Luồng duyệt đơn

```
Waiting ──[Manager/BoD duyệt]──▶ Approved
   │
   ├──[Manager/BoD từ chối]──▶ Reject
   │
   └──[Chủ đơn huỷ]──▶ Delete
```

**Quy tắc phân quyền duyệt:**

| Người duyệt | Điều kiện có thể duyệt |
|-------------|------------------------|
| `Manager` | Đơn trong phòng ban mình VÀ số ngày nghỉ < 2 ngày làm việc |
| `BoD` | Mọi đơn, không giới hạn số ngày |

#### 6.4.4 Quota nghỉ phép
- Mặc định: **12 ngày/năm** (`Max_Off_Days` trong bảng users)
- Tính tổng ngày đã sử dụng (các đơn `Approved`) trong năm hiện tại
- Hiển thị còn lại trên UI

#### 6.4.5 Quản lý ngày lễ (BoD only)
- Thêm/xoá ngày nghỉ lễ qua `HolidaySettingsModal`
- Truy cập từ: Trang Cài đặt → Quản trị & Hệ thống → "Ngày nghỉ"
- API: `POST /off-requests/holidays`, `DELETE /off-requests/holidays/:id`

---

### 6.5 Năng suất (Productivity)

**URL:** `/productivity`  
**Truy cập:** Chỉ tài khoản có **role = BoD VÀ id = BLC-001** (điều kiện AND — không phải OR)

> [!IMPORTANT]
> Cả BoD khác (BLC-002, BLC-003...) lẫn BLC-001 với role khác đều bị chặn ở cả frontend (`RoleProtectedRoute requireAllConditions`) và backend middleware (`requireBoDAdmin`).

#### 6.5.1 PPI — Productivity Performance Index

**Công thức:**
```
PPI = (Số task Completed trong 30 ngày) / (Số ngày làm việc thực tế - Số ngày nghỉ phép)
      × 100
```

**Ngày làm việc thực tế:** 30 ngày trừ Thứ 7, CN và ngày lễ trong khoảng thời gian đó.

#### 6.5.2 Bảng xếp hạng
- Hiển thị tất cả nhân viên `Active`
- Cột: Hạng, Tên, Phòng ban, Số task hoàn thành, Ngày làm việc, Ngày nghỉ, PPI
- Sắp xếp: PPI giảm dần
- Huy chương: 🥇 🥈 🥉 cho Top 3

#### 6.5.3 Modal chi tiết
- Click vào nhân viên → xem chi tiết các task đã hoàn thành trong 30 ngày
- Component: `ProductivityDetailModal.jsx`

---

### 6.6 Nhân viên (Users)

**URL:** `/users`  
**Truy cập:** Chỉ **BoD**

#### 6.6.1 Chức năng

| Chức năng | Mô tả |
|-----------|-------|
| Xem danh sách | Bảng nhân viên: ID, Tên, Email, Phòng ban, Vai trò, Trạng thái |
| Tạo nhân viên | Modal "Thêm nhân viên" — ID auto-gen từ `/users/next-id` |
| Cập nhật | Modal "Sửa thông tin" — cập nhật đầy đủ thông tin |
| Khoá/Mở khoá | PATCH `/users/:id` — toggle `Status: Active/Inactive` |
| Làm mới | Nút refresh cạnh "Thêm nhân viên" |

#### 6.6.2 Auto-generate ID
- Format: `BLC-NNN` (3 chữ số, padding 0)
- Sử dụng PostgreSQL sequence `users_id_seq`
- API `GET /users/next-id` trả về ID tiếp theo (không tăng sequence cho đến khi INSERT)

#### 6.6.3 Trường của User

| Trường | Bắt buộc |
|--------|----------|
| ID (auto-gen) | ✅ |
| Họ và tên | ✅ |
| Tên riêng | ❌ |
| Email | ✅ (unique) |
| Mật khẩu | ✅ (bcrypt hash) |
| Phòng ban | ✅ |
| Vai trò | ✅ |
| Số điện thoại | ❌ |
| GitHub | ❌ |
| Ngày nghỉ tối đa/năm | ✅ default 12 |

---

### 6.7 Cài đặt (Settings)

**URL:** `/settings`  
**Truy cập:** Tất cả vai trò

#### 6.7.1 Thông tin cá nhân (mọi role)
Hiển thị ở chế độ **read-only**:
- Họ và tên
- Vai trò
- Email  
- Số điện thoại (nếu có)

> Không có tính năng chỉnh sửa thông tin cá nhân (xem Roadmap).

#### 6.7.2 Quản trị & Hệ thống (chỉ BoD)
6 thẻ chức năng shortcut:

| Thẻ | Icon màu | Chức năng |
|-----|----------|-----------|
| Nhân sự | Xanh lá | → `/users` (Quản lý nhân viên) |
| Data Thu phí | Xanh dương | Kiểm tra dữ liệu thu phí (placeholder) |
| Danh mục Doanh thu | Vàng | Chi tiết danh mục doanh thu (placeholder) |
| Danh mục Chi phí | Đỏ/Hồng | Chi tiết danh mục chi phí (placeholder) |
| Thiết bị điểm danh | Tím | Chi tiết thiết bị điểm danh (placeholder) |
| Ngày nghỉ | Cam | Mở `HolidaySettingsModal` |

---

---

## 7. Business Rules & Workflows

### 7.1 Quy trình tạo và duyệt Task

```
1. Nhân viên tạo task → status = Draft
2. BoD nhận notification "Task mới chờ duyệt"
3. BoD duyệt → status = To_Do
4. Assignee nhận notification "Bạn được giao việc"
5. Assignee xác nhận (Accepted = true) → status = In_Progress
6. Assignee hoàn thành → status = Completed
```

### 7.2 Quy trình xử lý Off Request

```
1. Nhân viên tạo đơn → status = Waiting
2. Manager nhận notification (nếu đủ điều kiện duyệt)
3. Manager hoặc BoD duyệt/từ chối
4. Nhân viên nhận kết quả
5. Nếu chưa được duyệt, nhân viên có thể huỷ → status = Delete
```

### 7.3 Quy tắc tính ngày nghỉ

```
Loại Full    → 1 ngày làm việc
Loại Morning → 0.5 ngày
Loại Afternoon → 0.5 ngày
Loại Multi   → đếm ngày làm việc(từ_ngày, đến_ngày, bỏ_T7_CN_lễ)
```

**Giới hạn Manager duyệt:**
- `so_ngay_nghi < 2` ngày làm việc VÀ `dept = Manager.dept`
- Nếu không: phải chờ BoD duyệt

### 7.4 Quy tắc Productivity PPI

- Cửa sổ thời gian: **30 ngày** kể từ hôm nay về trước
- Chỉ tính task `status = Completed` với `Assignee = user.id`
- Ngày làm việc thực tế = 30 - (số T7 CN trong 30 ngày) - (số ngày lễ trong 30 ngày)
- Ngày nghỉ = tổng ngày `Approved` off requests trong 30 ngày
- **PPI cao** = hoàn thành nhiều task / ít ngày nghỉ

### 7.5 Quy tắc Auto-notification

Hệ thống tự động tạo notification khi:
1. Task mới được tạo với `status = Draft` → thông báo tới BoD
2. Task được duyệt → thông báo tới Assignee
3. Off Request mới → thông báo tới Manager/BoD liên quan
4. Off Request được duyệt/từ chối → thông báo tới người xin nghỉ

---

## 8. Yêu cầu phi chức năng

### 8.1 Hiệu năng

| Chỉ số | Mục tiêu |
|--------|----------|
| Thời gian phản hồi API (P95) | ≤ 300ms |
| Initial JS bundle size | ≤ 200kB (gzip) |
| Tải trang đầu tiên | ≤ 2 giây (LAN nội bộ) |
| Polling thông báo | Mỗi 60 giây |

### 8.2 Bảo mật

| Yêu cầu | Thực hiện |
|---------|-----------|
| Xác thực | JWT, hết hạn sau thời gian nhất định |
| Mật khẩu | Băm bằng bcrypt (salt rounds ≥ 10) |
| RBAC | Middleware `authorize.middleware.js` kiểm tra role trước mỗi route |
| SQL Injection | Prisma ORM với parameterized queries |
| XSS | HTML sanitize trước khi lưu (htmlSanitizer.js) |
| File Upload | Chỉ nhận ảnh (images/*), giới hạn kích thước |
| Active User Check | `activeUser.middleware.js` — kiểm tra `status = Active` |

### 8.3 Khả năng sử dụng (UX)

| Yêu cầu | Chi tiết |
|---------|----------|
| Responsive | Hỗ trợ desktop (1280px+) |
| Ngôn ngữ giao diện | Tiếng Việt |
| Tìm kiếm dropdown | `SearchableSelect` — không phân biệt dấu tiếng Việt |
| Phân trang | Hỗ trợ page/limit params |
| Lazy loading | Tất cả page đều lazy-load |
| Loading states | Skeleton UI trong khi tải |
| Error handling | Toast notification cho lỗi API |
| Deep-link | URL params để mở modal cụ thể từ notification |

### 8.4 Vận hành & Triển khai

| Yêu cầu | Chi tiết |
|---------|----------|
| Containerization | Docker Compose (3 services) |
| Database migrations | Prisma migrate |
| Hot-reload dev | Vite HMR |
| Test coverage | ≥ 124 unit tests (Vitest) |
| Không commit dist/ | `.gitignore` loại trừ build artifacts |
| Environment | `.env` cho DATABASE_URL, JWT_SECRET, PORT |

---

## 9. Cấu trúc dự án

```
d:\blc_admin\
├── backend\
│   ├── prisma\
│   │   └── schema.prisma           # Database schema
│   └── src\
│       ├── app.js                  # Express app setup
│       ├── server.js               # Entry point
│       ├── config\env.js           # Environment config
│       ├── database\prisma.js      # Prisma client singleton
│       ├── errors\AppError.js      # Custom error class
│       ├── middlewares\
│       │   ├── auth.middleware.js          # JWT verify
│       │   ├── authorize.middleware.js     # Role check
│       │   └── activeUser.middleware.js    # Status check
│       ├── utils\
│       │   ├── hash.js             # bcrypt helpers
│       │   └── htmlSanitizer.js    # XSS sanitize
│       └── modules\
│           ├── auth\               # Login, /me
│           ├── users\              # CRUD nhân viên
│           ├── tasks\              # Task management
│           ├── issues\             # Issue tracking
│           ├── dashboard\          # KPI, notifications
│           ├── offRequests\        # Leave requests
│           └── productivity\       # PPI leaderboard
│
├── frontend\
│   └── src\
│       ├── app\
│       │   ├── App.jsx             # Routes + lazy imports
│       │   └── AuthContext.jsx     # Auth state global
│       ├── components\
│       │   ├── shared\
│       │   │   ├── ProtectedRoute.jsx
│       │   │   └── RoleProtectedRoute.jsx
│       │   └── ui\
│       │       ├── SearchableSelect.jsx   # Dropdown tìm kiếm VN
│       │       ├── MultiSearchableSelect.jsx
│       │       ├── DateInputVN.jsx        # Date picker VN
│       │       └── RichTextEditor.jsx     # TipTap wrapper
│       ├── layouts\
│       │   ├── MainLayout.jsx      # Sidebar + Header + Footer
│       │   └── HeaderQuickCreateMenu.jsx
│       └── features\
│           ├── auth\               # Login, Change Password
│           ├── dashboard\          # KPI, Charts, Notifications
│           ├── tasks\              # Task CRUD + BoD Workload
│           ├── issues\             # Issue CRUD + Image Upload
│           ├── offRequests\        # Leave + Holiday Settings
│           ├── productivity\       # PPI Leaderboard
│           ├── users\              # HR Management
│           └── settings\           # Settings Page
│
├── docker\
│   └── docker-compose.yml          # 3 services: FE + BE + DB
│
└── docs\
    └── PRD-BLC-Admin.md            # Tài liệu này
```

---

## 10. Danh mục TaskType

Dữ liệu gốc 23 loại công việc (bảng `task_types`):

| type_id | type_name | type_description | Priority |
|---------|-----------|-----------------|----------|
| `Core_1.0` | Core 1.0 | Hệ thống Core 1.0 | P1 |
| `Core_2.0` | Core 2.0 | Hệ thống Core 2.0 | P1 |
| `PosAI` | POS AI | Dự án POS AI | P1 |
| `eInvoice` | Hoá đơn | Hệ thống Quản lý hoá đơn điện tử | P0 |
| `Attendance` | Điểm danh | Hệ thống điểm danh | P0 |
| `Bank` | Tích hợp Bank | Triển khai tích hợp Ngân hàng | P1 |
| `MobileApp` | Mobile App | Ứng dụng Tingo Pay | P1 |
| `Merchant` | Tích hợp đối tác | Tích hợp đối tác, khách hàng... | P1 |
| `N8N` | N8N - AI Agent | N8N - AI Agent | P0 |
| `Web` | Web | Hạng mục cho Website | P0 |
| `Maintaince` | Bảo trì - Sửa chữa | Bảo trì - Sửa chữa | P0 |
| `SysOps` | Hạ tầng - Vận hành | Các công việc Hạ tầng - Vận hành | P1 |
| `Test` | Kiểm thử | Kiểm thử, Review, QA/QC... | P0 |
| `Documentation` | Tài liệu - Quy trình | Xây dựng Tài liệu - Quy trình | P0 |
| `Operation` | Hành chính | Công việc Hành chính - Nhân sự | P0 |
| `Support` | Hỗ trợ | Các công việc Hỗ trợ khách hàng, đối tác | P0 |
| `Production` | Sản phẩm - Chính sách | Xây dựng Sản phẩm, Chính sách, Pháp chế... | P0 |
| `Management` | Quản lý - Vận hành | Quản lý - Vận hành | P0 |
| `Meeting` | Hop/Trao đổi | Hop/Trao đổi | P0 |
| `RnD` | Nghiên cứu - Phát triển | Các công việc liên quan RnD | P0 |
| `DevOps - CI/CD` | Phát triển - Vận hành - CI/CD | Công việc về Phát triển - Vận hành và CI CD | P1 |
| `Zalo Mini App` | Zalo Mini App | Dự án Zalo Mini App | P0 |
| `Other` | Khác | Công việc khác | P0 |

---

## 11. Roadmap & Tính năng chờ phát triển

### 11.1 Ưu tiên Cao (P0)

| Tính năng | Mô tả |
|-----------|-------|
| **Chỉnh sửa thông tin cá nhân** | Cho phép user cập nhật phone, github, avatar từ trang Settings |
| **Đổi mật khẩu tự phục vụ** | Modal đổi mật khẩu không cần BoD reset |
| **Phân trang backend** | Tasks và Issues hiện tải all → cần cursor/page pagination |

### 11.2 Ưu tiên Trung bình (P1)

| Tính năng | Mô tả |
|-----------|-------|
| **Email notification** | Gửi email khi task được duyệt, off request được phê duyệt |
| **Filter nâng cao cho Task** | Lọc theo nhiều điều kiện kết hợp (type + priority + assignee) |
| **Task comment/thread** | Cho phép thảo luận trong task |
| **Issue SLA tracking** | Cảnh báo khi issue quá SLA hours |
| **Export báo cáo** | Xuất Excel/PDF cho dashboard và productivity |
| **Danh mục Doanh thu & Chi phí** | Các thẻ placeholder trong Settings |
| **Thiết bị điểm danh** | Tích hợp quản lý thiết bị chấm công |

### 11.3 Ưu tiên Thấp (P2)

| Tính năng | Mô tả |
|-----------|-------|
| **AI Smart Scores** | Tích hợp AI đánh giá chất lượng task (trường `AI_Smart_Scores` đã có) |
| **Mobile responsive** | Tối ưu cho màn hình ≤ 768px |
| **Dark mode** | Theme tối |
| **Audit log** | Lịch sử thay đổi trên mỗi entity |
| **Multi-language** | English version |
| **Data Thu phí** | Kiểm tra dữ liệu thu phí từ hệ thống ngoài |

---

*Tài liệu này được tạo tự động từ source code hiện tại. Cập nhật cùng với mỗi lần thay đổi lớn.*  
*Last updated: 2026-11-25 | Commit: 2f416a6 | Author: BLC Admin Team*
