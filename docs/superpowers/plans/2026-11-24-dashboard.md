# Dashboard & Task Approval Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (chạy nhiều subagent song song theo quy tắc `AGENTS.md`) để triển khai kế hoạch này từng task trên nhánh mới `feat/dashboard`. Các bước dùng cú pháp checkbox (`- [ ]`) để theo dõi.

**Goal:** Xây dựng trang **Dashboard Tổng quan (`/`)** hoàn chỉnh theo đúng 3 ảnh giao diện tham khảo, kết hợp **chuẩn hóa vòng đời phê duyệt & quyền hiển thị công việc (`Draft` → `To_Do` → `In_Progress` [bắt đầu từ `0%`] → `Completed` [`100%`])** xuyên suốt cả `/tasks` và Dashboard bằng dữ liệu thực từ PostgreSQL (không sửa schema DB).

**Architecture:**
- **Database:** **Không thay đổi `schema.prisma`** — tận dụng trọn vẹn 4 bảng hiện có (`users`, `task_types`, `tasks`, `issues`), bao gồm `task_types.type_priority = P1`, `tasks.Status`, `tasks.Priority`, `tasks.Accepted`, `tasks.Progress`, `tasks.Created_At`, `tasks.Updated_At`, và `users.Max_Off_Days`.
- **Tasks Lifecycle & Visibility (`backend/src/modules/tasks/` & `frontend/src/features/tasks/`):**
  - `Draft` (Bản nháp — `0%`): riêng tư tuyệt đối — chỉ `createdBy` và người liên quan trực tiếp (`assignee`, `supervisor`, `collaborators`) được thấy và thao tác. Tất cả những người còn lại (kể cả `BoD` nếu không thuộc nhóm liên quan của bản nháp) đều **không nhìn thấy**.
  - `To_Do` chưa phê duyệt (`status = 'To_Do'` & `accepted = false`, `0%`): mọi người nhìn thấy nhưng **tất cả chỉ có quyền xem** (cả trên bảng, modal và Backend `409 TASK_PENDING_APPROVAL`), chờ duyệt tại Dashboard.
  - Phê duyệt (`POST /api/v1/dashboard/tasks/:id/approve`): chỉ **`BoD`** hoặc **`Supervisor` của chính task đó** được bấm `Duyệt`, cập nhật nguyên tử sang **`In_Progress`** (`accepted = true`, **`progress = 0`**) để mở khóa cập nhật tiến độ **`0% → 99%`** (`In_Progress`) và **`100%`** (`Completed`) trên `/tasks`.
- **Dashboard Backend (`backend/src/modules/dashboard/`):** Module độc lập theo chuẩn `routes -> controller -> service -> validator`, bảo vệ bởi `authenticate` + `requireActiveUser`:
  1. `GET /api/v1/dashboard/summary` — gom toàn bộ dữ liệu 5 khối Dashboard trong 1 lượt `Promise.all` + `groupBy` (không N+1, không unbounded query, áp dụng `buildVisibleTaskWhere(actor)` để không rò rỉ bản nháp).
  2. `POST /api/v1/dashboard/tasks/:id/approve` — phê duyệt công việc đang ở `To_Do` (`accepted = false`) sang `In_Progress` (`progress = 0`, `accepted = true`) có kiểm tra RBAC fail-closed (`403 FORBIDDEN`) và chống duyệt trùng (`updateMany`).
- **Dashboard Frontend (`frontend/src/features/dashboard/`):** Tách thành các component đơn trách nhiệm (`DashboardKpiGrid`, `ProjectStatsGrid`, `WeeklyTaskChart`, `PendingApprovalCard`, `TopPerformersSection`, `LeaveStatsSection`, `DashboardSkeleton`) gắn vào `DashboardPage.jsx`. Hỗ trợ bấm tiêu đề công việc ở `Chờ phê duyệt` để xem nhanh chi tiết qua `TaskFormModal` (tải danh mục lazy). Biểu đồ cột nhóm 5 tuần tự dựng bằng **SVG + Tailwind CSS** (0 dependency mới, không phình bundle).

**Tech Stack:** Node.js + ExpressJS, Prisma 6 (PostgreSQL 16), Zod, React 18 + Vite 6, Tailwind CSS v3.4.17, Lucide React, Sonner (vivid solid toasts), Vitest, Supertest, React Testing Library.

**Target Git Branch:** `feat/dashboard` (tạo mới từ `master` khi bắt đầu triển khai).

---

## Global Constraints

1. **Strict Schema Integrity (Không sửa DB):** Giữ nguyên tuyệt đối `backend/prisma/schema.prisma` (`users` 12 cột, `task_types` 4 cột, `tasks` 24 cột, `issues` 14 cột). Không tạo migration mới, không tạo file seed.
2. **Zero Hardcoded Project List:** Khối `THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN` truy vấn **động** mọi `task_types` có `typePriority = 'P1'` (`type_priority = '1'`), tự động cập nhật khi DB thêm/sửa hạng mục `P1`, sắp xếp giảm dần theo tổng số công việc (`total desc`, tie-break theo thứ tự DB).
3. **Zero New Frontend Chart Dependency:** Không cài thêm `recharts`/`chart.js`; dựng biểu đồ 5 tuần bằng SVG + Tailwind thuần có nhãn số trên đầu mỗi cột và tooltip khi hover/focus.
4. **Timezone Standard:** Toàn bộ phép tính mốc 5 tuần gần nhất (Thứ 2 `00:00:00` → Chủ nhật `23:59:59.999`) và định dạng ngày giờ hiển thị sử dụng **múi giờ Việt Nam (UTC+7)**.
5. **Confirmed Task Lifecycle & Visibility Rules:**
   - **Trạng thái `Draft` (Bản nháp — Hiển thị riêng tư tuyệt đối):**
     - Chỉ **người tạo (`createdBy`)** và **người liên quan trực tiếp (`assignee`, `supervisor`, `collaborators`)** mới được thấy task ở trạng thái `Draft`. **Tất cả người còn lại (kể cả `BoD` nếu không nằm trong danh sách liên quan) đều KHÔNG thấy.**
     - Dùng helper riêng `extractActorId(actor)` + `isDraftVisibleToActor(task, actor)` (KHÔNG có ngoại lệ `BoD`, tuyệt đối không tái sử dụng `isTaskRelatedUser` cho việc kiểm tra ẩn hiện `Draft`) và `buildVisibleTaskWhere(actor)` áp dụng đồng bộ tại `listTasks`, `computeTaskCounts`, `getTaskById`, `updateTask`, `deleteTask` (`404 TASK_NOT_FOUND` nếu người không liên quan truy cập bản nháp) và `getDashboardSummary`.
     - Khi đang `Draft`: người liên quan được sửa nội dung hoặc chuyển `Draft -> To_Do`; người tạo (`createdBy`) được xóa bản nháp (hoặc `BoD` nếu là người liên quan; nếu `BoD` không liên quan nhận `404`).
   - **Chặn nhảy cóc qua bước phê duyệt khi Tạo mới hoặc Sửa từ `Draft`:**
     - `POST /api/v1/tasks` và `PUT /api/v1/tasks/:id` (trên task `Draft`) chỉ cho phép `status` thuộc `['Draft', 'To_Do']` với `progress = 0` và `accepted = false`. Mọi request gửi `In_Progress`, `Completed` hoặc `progress > 0` bị chặn ở Backend với `400 INVALID_STATUS_TRANSITION`.
     - Trên `TaskFormModal.jsx` khi Tạo mới hoặc Sửa task `Draft`: dropdown `Trạng thái hiện tại` dùng `getAvailableTaskStatusOptions({ isEdit, currentStatus, isReadOnly })` chỉ hiển thị `Draft (Nháp)` và `To Do (Chờ duyệt)`, thanh trượt `Tiến độ (%)` khóa ở `0%` kèm chú thích `"Tiến độ sẽ mở khóa sau khi công việc được phê duyệt"`.
   - **Trạng thái `To_Do` chưa phê duyệt (`status = 'To_Do'` & `accepted = false`) — Tất cả chỉ có quyền xem:**
     - Mọi user đều nhìn thấy task `To_Do`, nhưng **tất cả mọi người (kể cả `BoD`, `createdBy`, `assignee`, `supervisor`, `collaborators`) chỉ có quyền xem** trên `/tasks`:
       - Backend: `PUT /api/v1/tasks/:id` và `DELETE /api/v1/tasks/:id` trả `409 TASK_PENDING_APPROVAL` (`"Công việc đang chờ phê duyệt, tất cả chỉ có quyền xem"`).
       - Frontend `TasksTable.jsx`: chỉ hiển thị nút `Eye` (`Xem chi tiết`), ẩn hoàn toàn `Pencil` (Sửa) và `Trash2` (Xóa).
       - Frontend `TaskFormModal.jsx`: mở ở chế độ `isReadOnly = true` (`Chi tiết công việc`), badge `Đang chờ phê duyệt · Chỉ xem`, banner giải thích trạng thái chờ duyệt, ẩn nút `Lưu công việc`, dòng nghiêng góc dưới trái footer: `* Công việc đang chờ phê duyệt — tất cả chỉ có quyền xem.`.
   - **Phê duyệt (`Duyệt` trên Dashboard) — Chuyển trạng thái sang `In_Progress` (bắt đầu từ `0%`):**
     - Kiểm tra quyền chặt qua `canApproveTask(task, actor)`:
       `Boolean(actor?.id && (actor.role === 'BoD' || (typeof task?.supervisor === 'string' && task.supervisor.length > 0 && task.supervisor === actor.id)))`
       (`403 FORBIDDEN` ở BE nếu không đủ quyền; FE ẩn nút `Duyệt` và hiển thị nhãn tĩnh `Chờ duyệt` cho người khác; khi `supervisor = null` chỉ `BoD` được duyệt).
     - `POST /api/v1/dashboard/tasks/:id/approve` cập nhật nguyên tử:
       `prisma.task.updateMany({ where: { id, status: 'To_Do', accepted: false }, data: { accepted: true, status: 'In_Progress', progress: 0, updatedAt: new Date() } })`.
     - Sau khi duyệt: task biến mất khỏi `Chờ phê duyệt` trên Dashboard, KPI `Task đang làm` tăng `1`, thẻ dự án P1 tương ứng chuyển `ĐANG CHỜ -1` → `ĐANG LÀM +1`, đồng thời mở khóa cập nhật tiến độ trên `/tasks`.
     - **Quy ước tiến độ của `In_Progress` (`0%..99%`):**
       - Công việc `In_Progress` có tiến độ hợp lệ **`0%..99%`** (khởi điểm sau khi duyệt là **`0%`**); khi đạt **`100%`** mới chuyển sang **`Completed`**.
       - `normalizeStatusAndProgress(status, progress, existing)` trên Backend: khi `status === 'In_Progress'` với `progress === undefined`, `null` hoặc `0` giữ nguyên `{ status: 'In_Progress', progress: 0 }` (nếu `progress === undefined`/`null` và `existing?.progress` trong `0..99` thì giữ `existing.progress`, không tự nâng lên số khác); chỉ `100%` mới sang `Completed`.
       - Task đang ở `In_Progress` không được hạ ngược về `Draft` hoặc `To_Do` (`400 INVALID_STATUS_TRANSITION` ở BE; dropdown ở FE qua `getAvailableTaskStatusOptions` chỉ giữ `In Progress` và `Completed`; thanh trượt tiến độ mở khóa toàn dải **`min="0" max="100"`**; kéo về `0%` vẫn giữ nguyên trạng thái `In_Progress`).
6. **Confirmed Dashboard Metrics Rules:**
   - **4 thẻ KPI đầu trang:**
     - `Lỗi chưa xử lý`: `issues` có `status IN ('Open', 'In_Progress', 'Review')`.
     - `Task đang làm`: `tasks` có `status = 'In_Progress'`.
     - `Độ ưu tiên cao`: `tasks` hiển thị với `actor` (`buildVisibleTaskWhere(actor)`) và có `priority IN ('High', 'Urgent')` (toàn thời gian, kể cả đã hoàn thành).
     - `Đã hoàn thành`: `tasks` có `status = 'Completed'`.
   - **Thống kê theo hạng mục - dự án (`typePriority = 'P1'`):** lọc trên `buildVisibleTaskWhere(actor)` trong 1 lượt `Promise.all` (`prisma.taskType.findMany` song song với `prisma.task.groupBy`):
     - `inProgress` (`ĐANG LÀM`): `status = 'In_Progress'`.
     - `pending` (`ĐANG CHỜ`): `status IN ('Draft', 'To_Do')` (chỉ gồm `Draft` của người liên quan + toàn bộ `To_Do`, đảm bảo `inProgress + pending + completed === total`).
     - `completed` (`HOÀN THÀNH`): `status = 'Completed'`.
   - **Trạng thái công việc (5 tuần gần nhất, Thứ 2 → Chủ nhật UTC+7):** lọc trên `buildVisibleTaskWhere(actor)`, dùng công thức `(vnDay + 6) % 7` để lùi về Thứ 2 đầu tuần chính xác cho cả Chủ nhật (`getUTCDay() === 0`):
     - `created` (`Được tạo`): số `tasks` hiển thị có `createdAt` nằm trong tuần.
     - `completed` (`Hoàn thành`): số `tasks` có `status = 'Completed'` và `updatedAt` nằm trong tuần.
   - **Chờ phê duyệt:** `tasks` có `status = 'To_Do'` AND `accepted = false`, sắp xếp `createdAt DESC`, tối đa 20 bản ghi hiển thị kèm `total`. Cho phép bấm vào tiêu đề task để mở `TaskFormModal` ở chế độ xem chi tiết (tải danh mục lazy).
   - **Xếp hạng năng suất (Top 5):** Top 5 nhân viên theo tổng số `tasks` có `status = 'Completed'` toàn thời gian theo `assignee` (`assignee IS NOT NULL`), sắp xếp giảm dần theo số task hoàn thành (tie-break theo `assignee ASC`); hạng #1 có icon vương miện vàng (`Crown`), vòng tròn avatar hiển thị từ cuối của `name` (`Trường Đào` → `Đào`, fallback `firstName`/ký tự đầu).
   - **Thống kê nghỉ phép (`PHÉP NĂM CỦA TÔI`):** đọc `maxOffDays` từ tài khoản hiện tại (`users.Max_Off_Days`, mặc định `12`), trả `usedThisYear: 0`, `usedThisMonth: 0` (khung chuẩn chờ trang *Yêu cầu - Đề nghị / Nghỉ phép* làm sau).
7. **UI/UX & Styling Rules:**
   - Tuân thủ Tailwind CSS v3.4.17 (không dùng utility của Tailwind v4).
   - Icon từ `lucide-react` (tuyệt đối không dùng emoji).
   - Mọi thông báo thao tác dùng `sonner` toàn cục tại `App.jsx` với bảng màu nền đậm chữ trắng (`#16A34A`, `#DC2626`, `#D97706`, `#2563EB`).
   - Đủ 4 trạng thái UI: Skeleton loading, Error + nút `Thử lại`, Empty state cho từng khối dữ liệu, và Success state.
8. **No Auto-Commit / No Auto-Merge:** Chỉ commit/merge khi người dùng yêu cầu rõ ràng.

---

## API Contracts (Locked Before Implementation)

### 1. `GET /api/v1/dashboard/summary`
- **Auth:** `authenticate`, `requireActiveUser` (mọi nhân viên Active đều xem được Dashboard; dữ liệu `Draft` của người khác được lọc bỏ qua `buildVisibleTaskWhere(req.user)`).
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "kpis": {
      "unresolvedIssues": 8,
      "inProgressTasks": 16,
      "highPriorityTasks": 357,
      "completedTasks": 1050
    },
    "projectStats": [
      {
        "typeId": "SysOps",
        "typeName": "Hạ tầng - Vận hành",
        "typeDescription": "Các công việc Hạ tầng - Vận hành",
        "total": 206,
        "inProgress": 2,
        "pending": 1,
        "completed": 203
      }
    ],
    "weeklyStatus": [
      {
        "weekStart": "2026-10-19",
        "weekEnd": "2026-10-25",
        "label": "19/10 - 25/10",
        "created": 30,
        "completed": 16
      }
    ],
    "pendingApprovals": {
      "total": 2,
      "items": [
        {
          "id": "TSK202611050853ABC",
          "title": "Thêm xử lý gửi call back giao dịch vãng lai...",
          "createdAt": "2026-11-05T01:53:39.000Z",
          "status": "To_Do",
          "accepted": false,
          "supervisor": "BLC-001",
          "creatorUser": {
            "id": "BLC-002",
            "name": "Duy Anh",
            "firstName": "Anh"
          },
          "canApprove": true
        }
      ]
    },
    "topPerformers": [
      {
        "rank": 1,
        "userId": "BLC-003",
        "name": "Trường Đào",
        "firstName": "Trường",
        "avatarLabel": "Đào",
        "completedCount": 142
      }
    ],
    "leaveSummary": {
      "usedThisYear": 0,
      "maxOffDays": 12,
      "usedThisMonth": 0
    }
  },
  "meta": {
    "generatedAt": "2026-11-24T13:50:00.000Z",
    "timezone": "Asia/Ho_Chi_Minh"
  }
}
```

### 2. `POST /api/v1/dashboard/tasks/:id/approve`
- **Auth:** `authenticate`, `requireActiveUser`.
- **RBAC:** Chỉ `actor.role === 'BoD'` hoặc `task.supervisor === actor.id` (khi `task.supervisor === null`, chỉ `BoD` được duyệt).
- **Params Validation (Zod):** `id` là chuỗi trimmed `1..50` ký tự (`taskIdParamSchema`).
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "id": "TSK202611050853ABC",
    "status": "In_Progress",
    "progress": 0,
    "accepted": true,
    "message": "Đã phê duyệt và chuyển công việc sang đang thực hiện"
  },
  "meta": {}
}
```
- **Error Responses:**
  - `400 VALIDATION_ERROR`: mã `id` không hợp lệ.
  - `401 UNAUTHORIZED`: chưa đăng nhập / token hết hạn.
  - `403 FORBIDDEN`: không phải `BoD` và không phải `Supervisor` của task.
  - `404 TASK_NOT_FOUND`: task không tồn tại hoặc đang là `Draft` của người khác.
  - `409 TASK_ALREADY_APPROVED`: task đã được duyệt trước đó (`accepted === true`).
  - `409 TASK_NOT_PENDING_APPROVAL`: task không ở trạng thái `To_Do` (VD: vẫn là `Draft`, đã `In_Progress`, hoặc đã `Completed`).

### 3. Cập nhật Hợp đồng `/api/v1/tasks`
- `GET /api/v1/tasks`: lọc thêm `buildVisibleTaskWhere(req.user)` vào cả `items` và `meta.counts`.
- `GET /api/v1/tasks/:id`: nếu `task.status === 'Draft'` và `!isDraftVisibleToActor(task, req.user)` → trả **`404 TASK_NOT_FOUND`**.
- `POST /api/v1/tasks`: chỉ chấp nhận `status IN ('Draft', 'To_Do')` với `progress = 0` và `accepted = false`. Nếu gửi `In_Progress`/`Completed`/`progress > 0` → trả **`400 INVALID_STATUS_TRANSITION`**.
- `PUT /api/v1/tasks/:id`:
  - `404 TASK_NOT_FOUND`: không tồn tại hoặc là `Draft` của người khác (`!isDraftVisibleToActor`).
  - `409 TASK_LOCKED`: task đã `Completed` / `progress >= 100`.
  - `409 TASK_PENDING_APPROVAL`: task đang `status === 'To_Do' && !accepted` (áp dụng cho **tất cả mọi người kể cả `BoD`**).
  - `403 FORBIDDEN`: không phải người liên quan hoặc `BoD`.
  - `400 INVALID_STATUS_TRANSITION`: cố chuyển thẳng `Draft` → `In_Progress`/`Completed` (hoặc `progress > 0`), hoặc cố hạ ngược `In_Progress` → `Draft`/`To_Do`. (Cập nhật `In_Progress` với `progress` từ `0` đến `99` hợp lệ; `100` hoặc `status = 'Completed'` chuyển sang hoàn thành).
- `DELETE /api/v1/tasks/:id`:
  - `404 TASK_NOT_FOUND`: không tồn tại hoặc là `Draft` của người khác.
  - `409 TASK_LOCKED`: task đã `Completed` / `progress >= 100`.
  - `409 TASK_PENDING_APPROVAL`: task đang `status === 'To_Do' && !accepted` (áp dụng cho **tất cả mọi người kể cả `BoD`**).
  - `403 FORBIDDEN`: không phải `createdBy` hoặc `BoD`.

---

## Review Focus (5 Failure Modes Pinned by Tests)

1. **Cô lập tuyệt đối bản nháp (`Strict Draft Visibility`):** Người không liên quan (kể cả `BoD` không nằm trong `createdBy`/`assignee`/`supervisor`/`collaborators`) không thấy task `Draft` trong `GET /tasks`, `meta.counts`, `GET/PUT/DELETE /tasks/:id` (`404 TASK_NOT_FOUND`), và không bị cộng lệch vào số liệu `GET /dashboard/summary` -> *Pinned in Task 2 (`tasks.test.js` & `dashboard.test.js`)*.
2. **Khóa chỉ xem toàn cục khi `To_Do` chưa duyệt (`409 TASK_PENDING_APPROVAL`), chặn nhảy cóc qua phê duyệt & giữ `In_Progress` ở `0%..99%`:** Kể cả `BoD` hoặc người tạo gọi `PUT`/`DELETE /tasks/:id` khi task đang `To_Do` (`accepted = false`) đều bị chặn `409`; tạo mới hoặc sửa `Draft` gửi thẳng `In_Progress`/`Completed`/`progress > 0` hoặc hạ ngược `In_Progress` về `Draft`/`To_Do` bị chặn `400 INVALID_STATUS_TRANSITION`; task `In_Progress` cập nhật `progress = 0` vẫn giữ nguyên `In_Progress` hợp lệ (`200 OK`) -> *Pinned in Task 2 (`tasks.test.js`) & Task 3 (`TasksPage.test.jsx`)*.
3. **Phê duyệt nguyên tử chuyển thẳng sang `In_Progress` (`progress = 0`, `accepted = true`) & chống Race Condition / IDOR / falsy `supervisor`:** Chỉ `BoD` hoặc `Supervisor` (`typeof supervisor === 'string' && supervisor.length > 0 && supervisor === actor.id`) được duyệt (`403 FORBIDDEN` với user khác kể cả khi `supervisor = null`); `updateMany` đảm bảo 2 lượt bấm đồng thời chỉ thành công 1 lượt, lượt sau nhận `409` -> *Pinned in Task 2 (`dashboard.test.js`) & Task 4 (`DashboardPage.test.jsx`)*.
4. **Ranh giới tuần & Chủ nhật UTC+7 (`Asia/Ho_Chi_Minh`):** Task tạo lúc Thứ 2 `00:30 UTC+7` (`Chủ nhật 17:30 UTC`) thuộc tuần mới và Chủ nhật `23:30 UTC+7` (`Chủ nhật 16:30 UTC`) thuộc tuần cũ đúng theo `(vnDay + 6) % 7` -> *Pinned in Task 2 (`dashboard.test.js`)*.
5. **An toàn dữ liệu rỗng / 0, khóa ngoại `SetNull` & danh mục dự án P1 động:** Không sinh `NaN` trên SVG/thanh tiến độ khi `total = 0`, không crash khi `creatorUser = null`, tự động hiển thị dự án mới khi DB thêm `task_types` có `typePriority = 'P1'` -> *Pinned in Task 2, Task 4*.

---

## File Structure Map

### Backend (New & Modified)
- Modify: `backend/src/modules/tasks/tasks.service.js` — Export `extractActorId(actor)`, `isDraftVisibleToActor(task, actor)`, `buildVisibleTaskWhere(actor)`; cập nhật `normalizeStatusAndProgress` (`In_Progress` cho phép `0..99%`, không tự đẩy lên `10%`), `listTasks`, `getTaskById(id, actor)`, `createTask`, `updateTask`, `deleteTask`.
- Modify: `backend/src/modules/tasks/tasks.controller.js` — Truyền `req.user` vào `tasksService.getTaskById(id, req.user)`.
- Modify: `backend/tests/unit/tasks.test.js` — Cập nhật các ca test tạo/sửa/xóa và `normalizeStatusAndProgress('In_Progress', 0/undefined)` cho khớp luật mới + bổ sung bộ test Draft isolation, `To_Do` lock (`409`), `In_Progress` tại `0%`, và status transition guard (`400`).
- Create: `backend/src/modules/dashboard/dashboard.validator.js` — Zod validate `:id` param khi duyệt task.
- Create: `backend/src/modules/dashboard/dashboard.service.js` — Pure date/week UTC+7 helpers (`getLast5VNWeeks`, `getAvatarShortLabel`, `canApproveTask`) + `getDashboardSummary(actor, now)` + `approvePendingTask(taskId, actor)`.
- Create: `backend/src/modules/dashboard/dashboard.controller.js` — Thin Express handlers bọc `try/catch` trả envelope chuẩn.
- Create: `backend/src/modules/dashboard/dashboard.routes.js` — Mount `GET /summary` và `POST /tasks/:id/approve` sau `authenticate, requireActiveUser`.
- Modify: `backend/src/app.js` — Mount `app.use('/api/v1/dashboard', dashboardRoutes)`.
- Create: `backend/tests/unit/dashboard.test.js` — Unit + Supertest route integration tests (đầy đủ Review Focus #1, #3, #4, #5 + RBAC + approve → `In_Progress`, `progress: 0`).

### Frontend (New & Modified)
- Modify: `frontend/src/features/tasks/constants/taskOptions.js` — Thêm `isPendingApprovalTask(task)`, `getAvailableTaskStatusOptions({ isEdit, currentStatus, isReadOnly })`, cập nhật `getStatusForProgress` (`0%` giữ `In_Progress` khi đang sửa `In_Progress`/`Completed`) và `getProgressForStatus` (chuyển sang `In_Progress` từ `Completed` đưa về `0%`, giữ nguyên `0..99%`).
- Modify: `frontend/src/features/tasks/components/TasksTable.jsx` — Hàng ở `To_Do` chưa duyệt chỉ hiện nút `Eye` (`Xem chi tiết`), ẩn `Pencil` & `Trash2`, thêm tooltip chỉ thị trạng thái chờ phê duyệt.
- Modify: `frontend/src/features/tasks/components/TaskFormModal.jsx` — Dùng `getAvailableTaskStatusOptions`; mặc định tạo mới là `To_Do` hoặc `Draft` (khóa thanh trượt `0%`); khi mở task `To_Do && !accepted` chuyển `isReadOnly = true` với badge `Đang chờ phê duyệt · Chỉ xem`, banner thông báo và footer nghiêng `* Công việc đang chờ phê duyệt — tất cả chỉ có quyền xem.`; khi mở task `In_Progress` giữ dải slider `min="0" max="100"` và chỉ cho chọn `In Progress` / `Completed`.
- Modify: `frontend/src/features/tasks/pages/TasksPage.test.jsx` — Cập nhật test tạo mới (`Draft`/`To_Do` khóa tiến độ `0%`), kéo thanh trượt 2 chiều `0%..100%` trên modal sửa task `In_Progress`, xóa trên `Draft`/`In_Progress`, và kiểm chứng `To_Do` chỉ xem cho mọi vai trò (kể cả `BoD`).
- Create: `frontend/src/features/dashboard/api/dashboardApi.js` — `getDashboardSummaryApi()`, `approveDashboardTaskApi(taskId)`.
- Create: `frontend/src/features/dashboard/constants/dashboardOptions.js` — Color accent cycle (Blue/Emerald/Amber/Purple), format helpers (`formatApprovalDateTime`, `computeChartScale`).
- Create: `frontend/src/features/dashboard/components/DashboardSkeleton.jsx` — Pulse skeleton phản chiếu đúng 5 khu vực Dashboard khi đang tải.
- Create: `frontend/src/features/dashboard/components/DashboardKpiGrid.jsx` — 4 thẻ KPI trên cùng (click dẫn sang `/issues` & `/tasks`).
- Create: `frontend/src/features/dashboard/components/ProjectStatsGrid.jsx` — Lưới thẻ `THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN` (viền trái 4px, 3 bộ đếm + thanh tiến độ phân đoạn).
- Create: `frontend/src/features/dashboard/components/WeeklyTaskChart.jsx` — Biểu đồ cột nhóm 5 tuần SVG + Tailwind (nhãn số trên đầu cột, gridlines trục Y, tooltip hover/focus, legend `Được tạo` / `Hoàn thành`).
- Create: `frontend/src/features/dashboard/components/PendingApprovalCard.jsx` — Khối `Chờ phê duyệt` + bấm tiêu đề xem chi tiết + nút `Duyệt` theo `canApprove`, trạng thái đang duyệt từng dòng và EmptyState.
- Create: `frontend/src/features/dashboard/components/TopPerformersSection.jsx` — Khối `XẾP HẠNG NĂNG SUẤT (TOP 5)` với vương miện #1, avatar nhãn ngắn, tên đầy đủ và số việc hoàn thành.
- Create: `frontend/src/features/dashboard/components/LeaveStatsSection.jsx` — Khối `THỐNG KÊ NGHỈ PHÉP` (`PHÉP NĂM CỦA TÔI`: `0 / {maxOffDays} ngày`, `Tháng này: 0 ngày`).
- Create: `frontend/src/features/dashboard/pages/DashboardPage.jsx` — Trang tổng hợp gọi API, quản lý loading/error+retry/refresh, xem chi tiết task chờ duyệt qua `TaskFormModal` (tải danh mục lazy), thao tác duyệt + đồng bộ số liệu (`kpis`, `projectStats`) + Sonner toast, footer bản quyền Bluecom.
- Modify: `frontend/src/pages/DashboardPage.jsx` — Re-export `DashboardPage` từ `features/dashboard/pages/DashboardPage.jsx`.
- Create: `frontend/src/features/dashboard/components/WeeklyTaskChart.test.jsx` — Test biểu đồ 5 tuần (dữ liệu thực, toàn số 0, tooltip).
- Create: `frontend/src/features/dashboard/pages/DashboardPage.test.jsx` — Test toàn diện 5 khối Dashboard, xem chi tiết task chờ duyệt, nút `Duyệt` chuyển sang `In_Progress` (`0%`) và cập nhật KPI + Sonner toast.
- Modify: `frontend/src/pages/DashboardPage.test.jsx` — Mock `dashboardApi` để bộ test `MainLayout` + sidebar + dropdown tiếp tục pass ổn định.

---

## Execution Strategy (Parallel Subagents per `AGENTS.md`)

Sau khi tạo nhánh `feat/dashboard` (Task 1), triển khai song song 2 luồng độc lập dựa trên **API Contracts** đã khóa (tuyệt đối không sửa trùng file giữa 2 luồng):
- **Wave 1 (Song song):**
  - **Subagent A (Backend Implementer):** Thực hiện trọn bộ **Task 2** (chuẩn hóa vòng đời `tasks` + module `dashboard` + `app.js` + unit/route tests Backend).
  - **Subagent B (Frontend Implementer):** Thực hiện trọn bộ **Task 3 & Task 4** (nâng cấp RBAC/trạng thái `/tasks` + xây dựng trang Dashboard `features/dashboard/*` + unit/component tests + Vite build).
- **Wave 2 (Song song sau khi Wave 1 xanh test):**
  - **Subagent C (Independent Security & Code Reviewer — `research`):** Audit bảo mật (cô lập bản nháp không bỏ sót `BoD`, khóa `To_Do` fail-closed `409`, RBAC nút `Duyệt` `403` kể cả `supervisor = null` + race condition `updateMany`, không N+1, UTC+7 accuracy, `In_Progress` giữ `0%..99%`, XSS/a11y, Sonner standard, schema untouched).
  - **Subagent D (Docker Rebuild & Live E2E Verifier):** Rebuild & up Docker Compose (`blc_backend`, `blc_frontend`), kiểm thử trọn vòng đời trên trình duyệt & API thật (`Draft` ẩn với người không liên quan kể cả `BoD` → `To_Do` tất cả chỉ xem → xem nhanh chi tiết & bấm `Duyệt` trên Dashboard chuyển `In_Progress` `0%` → mở khóa cập nhật tiến độ `0% → 50% → 100%` → dọn sạch dữ liệu test), chạy lại toàn bộ Backend + Frontend test suites.

---

### Task 1: Khởi tạo nhánh `feat/dashboard` và xác nhận trạng thái nền sạch

**Files:**
- None (Git branch setup only; xác minh `backend/prisma/schema.prisma` không thay đổi).

- [x] **Step 1:** Kiểm tra `git status -sb` tại `d:\blc_admin` để chắc chắn đang ở `master` sạch.
  Run: `cd d:\blc_admin; git status -sb`
  Expected: `## master` không có file uncommitted.
- [x] **Step 2:** Tạo nhánh mới `feat/dashboard`.
  Run: `cd d:\blc_admin; git checkout -b feat/dashboard`
  Expected: `Switched to a new branch 'feat/dashboard'`.

---

### Task 2: Backend — Chuẩn hóa Vòng đời `tasks` (`Draft` riêng tư, `To_Do` chỉ xem, `In_Progress` từ `0%`) + Xây dựng Module `dashboard` (TDD)

**Files:**
- Modify: `backend/src/modules/tasks/tasks.service.js`
- Modify: `backend/src/modules/tasks/tasks.controller.js`
- Modify: `backend/tests/unit/tasks.test.js`
- Create: `backend/src/modules/dashboard/dashboard.validator.js`
- Create: `backend/src/modules/dashboard/dashboard.service.js`
- Create: `backend/src/modules/dashboard/dashboard.controller.js`
- Create: `backend/src/modules/dashboard/dashboard.routes.js`
- Modify: `backend/src/app.js`
- Create: `backend/tests/unit/dashboard.test.js`

**Interfaces:**
- Consumes: `prisma` (`backend/src/database/prisma.js`), `AppError`, `authenticate`, `requireActiveUser`.
- Produces:
  - Từ `tasks.service.js`: `USER_MINI_SELECT`, `combineWhere`, `extractActorId(actor)`, `isDraftVisibleToActor(task, actor)`, `buildVisibleTaskWhere(actor)` (không có ngoại lệ `BoD` đối với bản nháp `Draft`), `normalizeStatusAndProgress(status, progress, existing)` (hỗ trợ `In_Progress` từ `0%` đến `99%`), cùng hành vi chặt cho `listTasks`, `getTaskById(id, actor)`, `createTask`, `updateTask`, `deleteTask`.
  - Từ `dashboard` routes: `GET /api/v1/dashboard/summary` và `POST /api/v1/dashboard/tasks/:id/approve` theo đúng **API Contracts #1 & #2**.
  - Pure exports trong `dashboard.service.js`: `getLast5VNWeeks(now)`, `getAvatarShortLabel(name, firstName)`, `canApproveTask(task, actor)`, `getDashboardSummary(actor, now)`, `approvePendingTask(id, actor)`.

- [x] **Step 1: Viết/cập nhật tests TDD thất bại trước cho `tasks.test.js` và tạo `dashboard.test.js`**
  1. Trong `backend/tests/unit/tasks.test.js`:
     - Cập nhật test `normalizeStatusAndProgress`: `normalizeStatusAndProgress('In_Progress', 0)` → `{ status: 'In_Progress', progress: 0 }`; `normalizeStatusAndProgress('In_Progress', undefined)` → `{ status: 'In_Progress', progress: 0 }`; `normalizeStatusAndProgress('In_Progress', undefined, { progress: 45 })` → `{ status: 'In_Progress', progress: 45 }`.
     - Test `extractActorId`, `isDraftVisibleToActor` & `buildVisibleTaskWhere`: `createdBy`, `assignee`, `supervisor`, phần tử `collaborators` (có trim) đều thấy `Draft`; user khác **bao gồm cả `BoD` không liên quan** đều không thấy (`GET /api/v1/tasks/:id`, `PUT /api/v1/tasks/:id`, `DELETE /api/v1/tasks/:id` trả `404 TASK_NOT_FOUND`; `listTasks` chèn `buildVisibleTaskWhere` vào cả query `items` và `meta.counts`).
     - Test `POST /api/v1/tasks`: tạo `Draft` (`0%`) hoặc `To_Do` (`0%`) thành công với `accepted = false`; gửi `In_Progress`/`Completed`/`progress > 0` bị chặn `400 INVALID_STATUS_TRANSITION`.
     - Test `PUT /api/v1/tasks/:id` & `DELETE /api/v1/tasks/:id` khi `status = 'To_Do'` & `accepted = false`: trả `409 TASK_PENDING_APPROVAL` kể cả khi caller là `BoD` hoặc `createdBy`.
     - Test chuyển trạng thái: `Draft -> To_Do` hợp lệ (`progress = 0`); `Draft -> In_Progress` / `Completed` bị chặn `400 INVALID_STATUS_TRANSITION`; sửa `In_Progress` với `progress = 0` hợp lệ (`200 OK`, giữ `status = 'In_Progress', progress = 0`); hạ ngược `In_Progress -> Draft` / `To_Do` bị chặn `400 INVALID_STATUS_TRANSITION`; cập nhật các ca test cũ đang giả định tạo trực tiếp `In_Progress` hoặc sửa/xóa trực tiếp `To_Do` cho khớp luật mới.
  2. Trong `backend/tests/unit/dashboard.test.js`:
     - `getLast5VNWeeks(now)`: kiểm tra đúng 5 tuần Thứ 2 → Chủ nhật UTC+7 theo `(vnDay + 6) % 7`, nhãn `DD/MM - DD/MM`, ranh giới Thứ 2 **`2026-11-23T00:30:00+07:00`** (`2026-11-22T17:30:00Z`) thuộc tuần mới và Chủ nhật **`2026-11-22T23:30:00+07:00`** (`2026-11-22T16:30:00Z`) thuộc tuần cũ (**Review Focus #4**).
     - `getAvatarShortLabel(name, firstName)`: `'Trường Đào'` → `'Đào'`, `'Nguyễn Hoàng Hiệp'` → `'Hiệp'`, `'Single'` → `'Single'`, rỗng fallback `firstName` hoặc `'?'`.
     - `canApproveTask(task, actor)`: trả `true` cho `BoD` (kể cả khi `supervisor = null`) và cho đúng `task.supervisor === actor.id`; trả `false` khi `supervisor = null` và `actor` không phải `BoD`, hoặc khi `actor` null/undefined.
     - `GET /api/v1/dashboard/summary`: chặn `401` khi thiếu token; lọc task qua `buildVisibleTaskWhere(actor)` để bản nháp của người khác không rò rỉ (**Review Focus #1**); kiểm tra 4 KPI, danh sách dự án P1 động tự cập nhật khi DB thêm P1 mới, 5 tuần biểu đồ, danh sách `Chờ phê duyệt` (`status = 'To_Do', accepted = false`) gắn đúng `canApprove` và không crash khi `creatorUser = null` (**Review Focus #5**), `topPerformers` Top 5 toàn thời gian + mảng rỗng `[]` an toàn, và `leaveSummary` từ `maxOffDays`.
     - `POST /api/v1/dashboard/tasks/:id/approve`:
       - `BoD` hoặc `Supervisor` của task duyệt thành công (`200 OK`) -> `prisma.task.updateMany` được gọi với `where: { id, status: 'To_Do', accepted: false }` và `data: { accepted: true, status: 'In_Progress', progress: 0, updatedAt: expect.any(Date) }`, trả về `status: 'In_Progress'`, **`progress: 0`**, `accepted: true`.
       - `Dev` không phải `Supervisor` của task (hoặc khi `supervisor = null`) -> `403 FORBIDDEN` (**Review Focus #3**).
       - Task không tồn tại hoặc là `Draft` của người khác -> `404 TASK_NOT_FOUND`.
       - Duyệt trùng / task không ở `To_Do` / `updateMany` trả `{ count: 0 }` -> `409 TASK_ALREADY_APPROVED` hoặc `409 TASK_NOT_PENDING_APPROVAL` (**Review Focus #3**).
       - Param `id` rỗng / vượt 50 ký tự -> `400 VALIDATION_ERROR`.

- [x] **Step 2: Chạy test xác nhận FAIL trước khi implement**
  Run: `cd d:\blc_admin\backend; npx vitest run tests/unit/tasks.test.js tests/unit/dashboard.test.js`
  Expected: FAIL vì chưa có logic khóa `Draft`/`To_Do`, chưa cập nhật `In_Progress` `0%` và chưa có module `dashboard`.

- [x] **Step 3: Triển khai nâng cấp `tasks.service.js` + `tasks.controller.js` và module `dashboard/*`**
  - Trong `backend/src/modules/tasks/tasks.service.js`:
    - Thêm `extractActorId(actor)` (hỗ trợ cả string và object `{ id }`, trả `null` nếu rỗng), `isDraftVisibleToActor(task, actor)` (nếu `task.status === 'Draft'`, chỉ trả `true` khi `actorId` trùng `createdBy`, `assignee`, `supervisor`, hoặc nằm trong `collaborators` đã trim — tuyệt đối KHÔNG bypass theo role `BoD`), và `buildVisibleTaskWhere(actor)` (`OR: [{ status: { not: 'Draft' } }, combineWhere({ status: 'Draft' }, buildMineWhere(actorId))]`).
    - Cập nhật `normalizeStatusAndProgress(status, progress, existing)`:
      - `status === 'In_Progress'` khi `progress === undefined || progress === null` giữ `existing.progress` nếu `0..99`, mặc định `0` (không nâng thành `10`).
      - Khi `progress === 0`: nếu `status === 'In_Progress'` trả `{ status: 'In_Progress', progress: 0 }`; nếu `status === 'Draft'` trả `{ status: 'Draft', progress: 0 }`; nếu `status === 'Completed' && existing?.status !== 'Completed'` trả `{ status: 'Completed', progress: 100 }`; ngược lại trả `{ status: 'To_Do', progress: 0 }`.
    - Cập nhật `listTasks` ghép `buildVisibleTaskWhere(actorId)` với `mineWhere` cho cả `findMany`, `count` và `computeTaskCounts`.
    - Cập nhật `getTaskById(id, actor = null)`: kiểm tra `if (task.status === 'Draft' && !isDraftVisibleToActor(task, actor))` → ném `404 TASK_NOT_FOUND`.
    - Cập nhật `createTask`: từ chối bằng `400 INVALID_STATUS_TRANSITION` nếu `payload.status` không thuộc `['Draft', 'To_Do']` hoặc `(payload.progress ?? 0) > 0`; luôn tạo với `accepted: false`, `progress: 0`.
    - Cập nhật `updateTask`:
      1. Nếu `!existing` hoặc `(existing.status === 'Draft' && !isDraftVisibleToActor(existing, actor))` → `404 TASK_NOT_FOUND`.
      2. Nếu `existing.status === 'Completed' || Number(existing.progress) >= 100` → `409 TASK_LOCKED`.
      3. Nếu `existing.status === 'To_Do' && !existing.accepted` → `409 TASK_PENDING_APPROVAL`.
      4. Nếu `!isTaskRelatedUser(existing, actor)` → `403 FORBIDDEN`.
      5. Kiểm tra chuyển trạng thái hợp lệ: từ `Draft` chỉ sang `Draft`/`To_Do` (`progress = 0`); từ `In_Progress` chỉ sang `In_Progress`/`Completed` (cho phép `progress` từ `0` đến `100`, chỉ chặn khi cố chuyển về `Draft` hoặc `To_Do`). Vi phạm → `400 INVALID_STATUS_TRANSITION`.
    - Cập nhật `deleteTask`: áp dụng lần lượt kiểm tra bản nháp (`404 TASK_NOT_FOUND`), khóa `Completed` (`409 TASK_LOCKED`), khóa `To_Do && !accepted` (`409 TASK_PENDING_APPROVAL`), và quyền xóa `BoD` / `createdBy` (`403 FORBIDDEN`).
  - Trong `backend/src/modules/tasks/tasks.controller.js`: truyền `req.user` vào `tasksService.getTaskById(id, req.user)`.
  - Tạo `backend/src/modules/dashboard/*` và gắn `/api/v1/dashboard` trong `backend/src/app.js`:
    - `getDashboardSummary(actor, now)`: chạy toàn bộ truy vấn song song trong **1 lượt `Promise.all` duy nhất** (bao gồm `prisma.taskType.findMany({ where: { typePriority: 'P1' } })` song song với `prisma.task.groupBy({ by: ['type', 'status'], where: visibleWhere, _count: { _all: true } })`, các `count`, truy vấn 5 tuần chỉ select 1 cột ngày theo `(vnDay + 6) % 7`, tối đa 20 pending approval, top 5 assignee, và `maxOffDays` của actor — không N+1).
    - `approvePendingTask(id, actor)`: đọc task (`id`, `status`, `accepted`, `supervisor`, `createdBy`, `assignee`, `collaborators`), kiểm tra tồn tại (`404`), nếu `task.status === 'Draft'` → `404` nếu `!isDraftVisibleToActor` hoặc `409 TASK_NOT_PENDING_APPROVAL` nếu của chính họ; kiểm tra `canApproveTask(task, actor)` → `403 FORBIDDEN`; kiểm tra `task.status !== 'To_Do'` (`409 TASK_NOT_PENDING_APPROVAL`) và `task.accepted === true` (`409 TASK_ALREADY_APPROVED`); chạy `prisma.task.updateMany({ where: { id, status: 'To_Do', accepted: false }, data: { accepted: true, status: 'In_Progress', progress: 0, updatedAt: new Date() } })`.

- [x] **Step 4: Chạy toàn bộ test suite Backend xác nhận 100% PASS**
  Run: `cd d:\blc_admin\backend; npm test`
  Expected: 10/10 files PASS (tất cả test cũ + toàn bộ test mới trong `tasks.test.js` và `dashboard.test.js`).

---

### Task 3: Frontend — Nâng cấp Vòng đời Trạng thái (`In_Progress` từ `0%`) & Quyền Chỉ xem `To_Do` trên `/tasks` (TDD)

**Files:**
- Modify: `frontend/src/features/tasks/constants/taskOptions.js`
- Modify: `frontend/src/features/tasks/components/TasksTable.jsx`
- Modify: `frontend/src/features/tasks/components/TaskFormModal.jsx`
- Modify: `frontend/src/features/tasks/pages/TasksPage.test.jsx`

**Interfaces:**
- Consumes: Task object từ `tasksApi.js` (`status`, `accepted`, `progress`, `createdBy`, `assignee`, `supervisor`, `collaborators`).
- Produces:
  - `isPendingApprovalTask(task): boolean` (`Boolean(task && task.status === 'To_Do' && !task.accepted)`).
  - `getAvailableTaskStatusOptions({ isEdit = false, currentStatus = 'To_Do', isReadOnly = false }): Array<{ value, label, tableLabel }>`.
  - Giao diện `/tasks` phản ánh chính xác 3 trạng thái: `Draft` (ẩn người ngoài từ BE, người liên quan sửa/chuyển sang `To_Do`), `To_Do` chưa duyệt (tất cả chỉ có quyền xem), `In_Progress` (mở khóa cập nhật toàn dải `0..100%` sau khi được duyệt trên Dashboard).

- [x] **Step 1: Cập nhật & bổ sung test TDD trong `frontend/src/features/tasks/pages/TasksPage.test.jsx`**
  - Cập nhật test tạo mới công việc (`opens Create Task modal...`): dropdown `Trạng thái hiện tại` mặc định là `To_Do`, chỉ chứa 2 lựa chọn `Draft (Nháp)` và `To Do (Chờ duyệt)`, thanh trượt `Tiến độ (%)` disabled ở `0%`, cho phép chọn `Draft` hoặc `To_Do` khi gửi `createTaskApi`.
  - Tách riêng test đồng bộ 2 chiều `progress <-> status` khi mở modal **Sửa task `In_Progress`**: kéo về `0%` vẫn giữ `In_Progress`, kéo lên `40%` giữ `In_Progress`, kéo lên `100%` chuyển `Completed`, đổi dropdown về `In_Progress` từ `Completed` đưa thanh trượt về **`0%`**; xác nhận dropdown chỉ có `In Progress` và `Completed`.
  - Test dòng `To_Do` (`accepted: false`) trong bảng: chỉ hiển thị nút `Eye` (`Xem chi tiết`), không có nút Sửa/Xóa kể cả khi đang đăng nhập `BoD`.
  - Test mở modal công việc `To_Do` (`accepted: false`) bằng tài khoản `BoD` hoặc người tạo: tiêu đề modal là `Chi tiết công việc`, gắn badge `Đang chờ phê duyệt · Chỉ xem`, tất cả ô nhập liệu disabled, ẩn nút `Lưu công việc`, góc dưới trái footer hiển thị `* Công việc đang chờ phê duyệt — tất cả chỉ có quyền xem.`.
  - Test mở modal công việc `Draft` bởi người liên quan: cho phép sửa tiêu đề và chuyển trạng thái `Draft -> To_Do` rồi lưu bình thường.

- [x] **Step 2: Chạy test xác nhận FAIL trước khi sửa**
  Run: `cd d:\blc_admin\frontend; npx vitest run src/features/tasks/pages/TasksPage.test.jsx`
  Expected: FAIL ở các assertion vòng đời `To_Do` chỉ xem, giới hạn trạng thái tạo mới/cập nhật và quy tắc `In_Progress` bắt đầu từ `0%`.

- [x] **Step 3: Triển khai nâng cấp trên `taskOptions.js`, `TasksTable.jsx` và `TaskFormModal.jsx`**
  - `taskOptions.js`:
    - Cập nhật label hiển thị dropdown cho `To_Do` thành `'To Do (Chờ duyệt)'` (`tableLabel` giữ `'To Do'`).
    - Thêm `isPendingApprovalTask(task)` trả về `Boolean(task && task.status === 'To_Do' && !task.accepted)`.
    - Cập nhật `getStatusForProgress(progress, currentStatus)`: nếu `p >= 100` → `'Completed'`; nếu `p >= 1 && p <= 99` → `'In_Progress'`; nếu `p === 0`: giữ `'In_Progress'` khi `currentStatus === 'In_Progress' || currentStatus === 'Completed'`, giữ `'Draft'` khi `currentStatus === 'Draft'`, ngược lại trả `'To_Do'`.
    - Cập nhật `getProgressForStatus(newStatus, currentProgress)`: `'Draft'`/`'To_Do'` → `0`; `'Completed'` → `100`; `'In_Progress'` → nếu `p === 100` thì trả **`0`**, còn trong `0..99` thì giữ nguyên `p` (không ép lên `10`).
    - Thêm `getAvailableTaskStatusOptions({ isEdit = false, currentStatus = 'To_Do', isReadOnly = false })`:
      - Khi `isReadOnly`: trả đủ `TASK_STATUS_OPTIONS` để hiển thị nhãn hiện tại.
      - Khi `!isEdit` hoặc `currentStatus === 'Draft'`: chỉ trả `['Draft', 'To_Do']`.
      - Khi `currentStatus === 'In_Progress'` hoặc `currentStatus === 'Completed'`: chỉ trả `['In_Progress', 'Completed']`.
  - `TasksTable.jsx`:
    - Tính `const isPendingApproval = isPendingApprovalTask(task);`
    - Đặt `const canEdit = !isCompleted && !isPendingApproval && isUserRelatedToTask(task, currentUser);`
    - Đặt `const canDelete = !isCompleted && !isPendingApproval && (currentUser?.role === 'BoD' || task.createdBy === currentUser?.id);`
    - Khi `isPendingApproval`, cột Thao tác chỉ render nút `Eye` với `title="Xem chi tiết (Đang chờ phê duyệt · Chỉ xem)"`.
  - `TaskFormModal.jsx`:
    - Tính `const isPendingApprovalLocked = isEdit && isPendingApprovalTask(loadedTask);`
    - Cập nhật `const isReadOnly = isCompletedLocked || isPendingApprovalLocked || !hasEditPermission;`
    - Khi `isPendingApprovalLocked`:
      - Header hiển thị badge amber `Đang chờ phê duyệt · Chỉ xem` với icon `Clock`.
      - Đầu form hiển thị banner nhẹ nhắc: `"Công việc đang ở trạng thái To Do (chờ phê duyệt trên Dashboard). Mọi người chỉ có quyền xem cho đến khi được BoD hoặc Người giám sát phê duyệt sang In Progress."`
      - Footer góc dưới trái hiển thị `* Công việc đang chờ phê duyệt — tất cả chỉ có quyền xem.`.
    - Dùng `getAvailableTaskStatusOptions({ isEdit, currentStatus, isReadOnly })` cho dropdown `Trạng thái hiện tại`.
    - Khi tạo mới hoặc sửa `Draft` (không `isReadOnly`): khóa thanh trượt tiến độ (`disabled`) ở `0%` kèm dòng gợi ý `"Tiến độ sẽ mở khóa sau khi công việc được phê duyệt"`.
    - Khi sửa `In_Progress`: mở khóa thanh trượt với **`min="0" max="100" step="1"`** để chỉnh tiến độ tự do từ `0%` tới `100%`.

- [x] **Step 4: Chạy test `TasksPage.test.jsx` xác nhận PASS**
  Run: `cd d:\blc_admin\frontend; npx vitest run src/features/tasks/pages/TasksPage.test.jsx`
  Expected: 100% PASS.

---

### Task 4: Frontend — Xây dựng Trang Dashboard Tổng quan `/` (TDD)

**Files:**
- Create: `frontend/src/features/dashboard/api/dashboardApi.js`
- Create: `frontend/src/features/dashboard/constants/dashboardOptions.js`
- Create: `frontend/src/features/dashboard/components/DashboardSkeleton.jsx`
- Create: `frontend/src/features/dashboard/components/DashboardKpiGrid.jsx`
- Create: `frontend/src/features/dashboard/components/ProjectStatsGrid.jsx`
- Create: `frontend/src/features/dashboard/components/WeeklyTaskChart.jsx`
- Create: `frontend/src/features/dashboard/components/PendingApprovalCard.jsx`
- Create: `frontend/src/features/dashboard/components/TopPerformersSection.jsx`
- Create: `frontend/src/features/dashboard/components/LeaveStatsSection.jsx`
- Create: `frontend/src/features/dashboard/pages/DashboardPage.jsx`
- Modify: `frontend/src/pages/DashboardPage.jsx` (re-export từ feature page)
- Test: `frontend/src/features/dashboard/components/WeeklyTaskChart.test.jsx`
- Test: `frontend/src/features/dashboard/pages/DashboardPage.test.jsx`
- Modify: `frontend/src/pages/DashboardPage.test.jsx` (mock `dashboardApi` cho test `MainLayout`)

**Interfaces:**
- Consumes: `apiClient`, API Contracts #1 & #2, `useAuth`, `TaskFormModal` + `getTaskTypesApi` / `getTaskEmployeesApi` (tải lazy khi mở xem chi tiết task chờ duyệt), `toast` từ `sonner`.
- Produces: Trang Dashboard hoàn chỉnh tại `/` đáp ứng toàn bộ 3 ảnh tham khảo và đồng bộ tức thì sau khi duyệt.

- [x] **Step 1: Viết bộ test TDD thất bại trước cho `WeeklyTaskChart.test.jsx` và `DashboardPage.test.jsx`**
  1. `WeeklyTaskChart.test.jsx`:
     - Hiển thị tiêu đề `Trạng thái công việc`, phụ đề `Thống kê 5 tuần gần nhất`, chú giải `Được tạo` và `Hoàn thành`.
     - Render đủ 5 nhãn tuần (`DD/MM - DD/MM`) và đúng nhãn số liệu phía trên từng cột (`30`, `16`, ...).
     - **Review Focus #5 (All zeros):** Khi cả 5 tuần đều `created: 0, completed: 0`, không sinh `NaN` trong thuộc tính SVG `height`/`y`, vẫn hiển thị trục Y sạch và thông báo trạng thái không có biến động.
     - Hover/focus nhóm tuần hiển thị tooltip chi tiết tuần đó.
  2. `DashboardPage.test.jsx`:
     - Hiển thị `DashboardSkeleton` trong lúc đang tải API.
     - Hiển thị đầy đủ 5 khu vực khi API thành công:
       - 4 thẻ KPI đúng số (`8`, `16`, `357`, `1050`).
       - Các thẻ `THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN` (bao gồm cả thẻ `0 VIỆC` không `NaN`).
       - Biểu đồ `Trạng thái công việc` (5 tuần).
       - Danh sách `Chờ phê duyệt` (có `Yêu cầu bởi: <Tên> - ...` và fallback `Không rõ` khi `creatorUser = null` — **Review Focus #5**).
       - `XẾP HẠNG NĂNG SUẤT (TOP 5)` với vương miện #1 (`aria-label="Hạng 1"`), nhãn avatar (`Đào`, `Nguyễn`, ...) và tên đầy đủ.
       - `THỐNG KÊ NGHỈ PHÉP` -> `PHÉP NĂM CỦA TÔI` hiển thị `0 / 12 ngày` và `Tháng này: 0 ngày`.
     - **Xem nhanh chi tiết & Hành động `Duyệt` (Review Focus #3):**
       - Bấm tiêu đề 1 task trong `Chờ phê duyệt` mở modal xem chi tiết (`Chi tiết công việc`, ở chế độ chỉ xem).
       - Với item `canApprove: true`: bấm `Duyệt` gọi `approveDashboardTaskApi(id)`, disable nút trong lúc đang gửi (chống double-click), gọi `toast.success(...)`, gỡ task khỏi danh sách và tải/đồng bộ lại số liệu Dashboard (`Task đang làm` và dự án).
       - Với item `canApprove: false`: không hiển thị nút bấm `Duyệt` (hiển thị nhãn tĩnh `Chờ duyệt`).
       - Khi API duyệt trả lỗi (`403`/`409`/network): gọi `toast.error(...)` và giữ nguyên danh sách an toàn.
     - **Trạng thái rỗng & lỗi (Review Focus #5):**
       - Khi `pendingApprovals.items = []` hiển thị EmptyState `"Không có công việc nào đang chờ phê duyệt"`.
       - Khi `topPerformers = []` hiển thị EmptyState rõ ràng.
       - Khi tải Dashboard thất bại hiển thị khối ErrorState có nút `Thử lại`, bấm vào gọi lại `getDashboardSummaryApi`.

- [x] **Step 2: Chạy test xác nhận FAIL**
  Run: `cd d:\blc_admin\frontend; npx vitest run src/features/dashboard/components/WeeklyTaskChart.test.jsx src/features/dashboard/pages/DashboardPage.test.jsx`
  Expected: FAIL vì module `features/dashboard` chưa tồn tại.

- [x] **Step 3: Triển khai `dashboardApi.js`, constants, 7 component UI, `DashboardPage.jsx` và cập nhật wrapper + test `MainLayout`**
  - `DashboardKpiGrid.jsx`: 4 thẻ dạng `<Link>` dẫn `/issues` (`Lỗi chưa xử lý`), `/tasks` (`Task đang làm`, `Độ ưu tiên cao`, `Đã hoàn thành`).
  - `ProjectStatsGrid.jsx`: Lưới `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4`, viền trái `border-l-4` xoay vòng 4 màu, badge `<total> VIỆC`, 3 cột `ĐANG LÀM` / `ĐANG CHỜ` / `HOÀN THÀNH` + thanh tiến độ phân đoạn (an toàn chia 0).
  - `WeeklyTaskChart.jsx`: SVG `viewBox` responsive (`w-full h-64`), trục Y chẵn đẹp tối thiểu `6`, 2 cột bo đầu (`#3B82F6` & `#34D399`), nhãn số trên đầu cột, tooltip khi hover/keyboard focus.
  - `PendingApprovalCard.jsx`: Danh sách `max-h-80 overflow-y-auto`; tiêu đề là `<button type="button">` gọi `onInspectTask?.(item)` để mở modal xem nhanh; nút `Duyệt` xanh dương (vô hiệu hóa + `Loader2` khi đang gửi; hiện nhãn tĩnh `Chờ duyệt` khi `!item.canApprove`).
  - `TopPerformersSection.jsx`: Lưới 5 thẻ ngang, thẻ #1 gắn `Crown`, vòng tròn avatar nhãn ngắn, tên đầy đủ + `<completedCount> hoàn thành`.
  - `LeaveStatsSection.jsx`: Thẻ `PHÉP NĂM CỦA TÔI` (`0 / {maxOffDays} ngày`, `Tháng này: 0 ngày`).
  - `DashboardPage.jsx`: Tái sử dụng `TaskFormModal` (`mode="edit"`) ở chế độ chỉ xem khi bấm tiêu đề công việc chờ duyệt (lazy-fetch `taskTypes` + `employees` lần đầu mở modal); sau khi `approveDashboardTaskApi(id)` thành công gọi `toast.success(...)` và fetch lại `getDashboardSummaryApi()` ngầm (không nhấp nháy skeleton) để cập nhật chính xác tức thì `Task đang làm`, `projectStats` và `pendingApprovals`.
  - Cập nhật `frontend/src/pages/DashboardPage.jsx` (re-export) và `frontend/src/pages/DashboardPage.test.jsx` (mock `dashboardApi`).

- [x] **Step 4: Chạy toàn bộ Frontend test suite + production build**
  Run: `cd d:\blc_admin\frontend; npm test; if ($LASTEXITCODE -eq 0) { npm run build }`
  Expected: 100% test PASS (tất cả file test cũ + mới) và Vite build thành công không lỗi.

---

### Task 5: Review Độc Lập (Bảo mật, Nghiệp vụ, UX) & Kiểm thử Live E2E trên Docker

**Files:**
- Không sửa thêm ngoài các bản vá phát sinh từ bước review (nếu có).

- [x] **Step 1: Subagent Reviewer độc lập (`research`) kiểm tra toàn nhánh `feat/dashboard`**
  Checklist bắt buộc:
  - Xác minh `backend/prisma/schema.prisma` không thay đổi (Strict Schema Integrity).
  - Kiểm tra **cô lập `Draft`** nghiêm ngặt (kể cả `BoD` không liên quan cũng không thấy/không đọc/không sửa/không xóa được bản nháp của người khác).
  - Kiểm tra **khóa `To_Do` chưa duyệt (`409 TASK_PENDING_APPROVAL`)** và chặn nhảy cóc `Draft -> In_Progress`/`Completed`.
  - Kiểm tra RBAC fail-closed trên `POST /api/v1/dashboard/tasks/:id/approve` (`BoD` hoặc `Supervisor` với check `supervisor` non-empty), cập nhật nguyên tử sang **`status = 'In_Progress', progress = 0, accepted = true`**, `In_Progress` hỗ trợ đầy đủ `0%..99%`, và chống race condition qua `updateMany`.
  - Kiểm tra không có N+1 query, không unbounded query, không hardcode dự án P1, UTC+7 chính xác kể cả Chủ nhật `(vnDay + 6) % 7`, không `NaN`, không emoji, Sonner toast chuẩn màu đậm chữ trắng.

- [x] **Step 2: Rebuild Docker stack & Live E2E verification**
  Run: `cd d:\blc_admin; docker compose up -d --build`
  Xác minh trên môi trường chạy thật `http://localhost`:
  - `GET /api/v1/health` -> `200 OK`.
  - Kịch bản End-to-End đầy đủ (sau đó xóa dữ liệu test sạch sẽ):
    1. Đăng nhập tài khoản `Dev` tạo 1 task `Draft` (không gắn `BoD` làm supervisor/collaborator) → `BoD` và user khác không thấy trong `/api/v1/tasks` và `/tasks/:id` trả `404`.
    2. `Dev` sửa chuyển task từ `Draft` sang `To_Do` (gắn supervisor) → task xuất hiện trên `/tasks` ở chế độ **chỉ xem** (kể cả với `BoD` và `Dev` đều không có nút Sửa/Xóa, `PUT`/`DELETE` trả `409`) và xuất hiện trong `Chờ phê duyệt` trên Dashboard.
    3. `Dev` không phải supervisor gọi duyệt → `403 FORBIDDEN`.
    4. Bấm tiêu đề task trong `Chờ phê duyệt` xem modal chỉ xem → sau đó `BoD` bấm `Duyệt` trên Dashboard → Sonner toast xanh đậm, task chuyển sang `In_Progress` (**`0%`**, `accepted = true`), biến mất khỏi `Chờ phê duyệt`, tăng `Task đang làm` trên Dashboard, và mở khóa cập nhật tiến độ `0% → 50% → 100%` trên `/tasks`.
    5. Xóa task test (khi đang `In_Progress` dưới `100%`) bằng `BoD` để DB hoàn nguyên sạch.
    6. Chụp ảnh xác minh Desktop + Mobile Dashboard không tràn ngang.

- [x] **Step 3: Chạy xác minh cuối cùng trước khi báo cáo**
  - `cd d:\blc_admin\backend; npm test`
  - `cd d:\blc_admin\frontend; npm test; if ($LASTEXITCODE -eq 0) { npm run build }`
  - `cd d:\blc_admin; git status -sb`
  - Báo cáo kết quả đầy đủ và **chờ xác nhận của người dùng trước khi `git commit` / merge**.
