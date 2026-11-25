# Leave Requests (`Yêu cầu - Đề nghị`) & Holiday Settings (`Settings_Off_Dates`, `Off_Requests`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (chạy nhiều subagent song song theo quy tắc `AGENTS.md`) để triển khai kế hoạch này từng task trên nhánh mới `feat/off-requests`. Các bước dùng cú pháp checkbox (`- [ ]`) để theo dõi.

**Goal:** Khởi tạo 2 bảng mới **`Settings_Off_Dates`** (6 cột) và **`Off_Requests`** (13 cột) theo đúng thiết kế, xây dựng trọn bộ tính năng **Yêu cầu - Đề nghị (`/off-requests`)** hỗ trợ 4 loại thời gian nghỉ (`Cả ngày`, `Sáng`, `Chiều`, `Nhiều ngày` có trừ Thứ 7, Chủ nhật và ngày lễ), phân quyền phê duyệt theo số ngày nghỉ (`>= 2 ngày` cần `BoD` duyệt; `<= 1 ngày` do `Manager` cùng bộ phận hoặc `BoD` duyệt), kèm quản lý ngày nghỉ lễ cho `BoD` và đồng bộ số liệu thật lên **Dashboard** + **Chuông thông báo**.

**Architecture:**
- **Database (`backend/prisma/schema.prisma`):**
  - Giữ nguyên tuyệt đối 4 bảng cũ (`users` 12 cột, `task_types` 4 cột, `tasks` 24 cột, `issues` 14 cột).
  - Thêm 2 enum mới (`OffDatetimeType`: `Full`, `Morning`, `Afternoon`, `Multi`; `OffRequestStatus`: `Waiting`, `Approved`, `Reject`, `Delete`) và 2 model mới:
    1. `SettingsOffDate` (`@@map("settings_off_dates")`) — đúng **6 cột**: `id`, `name`, `from_date`, `to_date`, `created_by`, `created_at`.
    2. `OffRequest` (`@@map("off_requests")`) — đúng **13 cột**: `off_id`, `user_id`, `dept_id`, `off_from_datetime`, `off_to_datetime`, `off_datetime`, `off_type`, `reason`, `created_by`, `created_at`, `status`, `approved_by`, `approved_at`.
- **Backend (`backend/src/modules/offRequests/` & `dashboard.service.js`):**
  - Module mới mount tại `/api/v1/off-requests` (bảo vệ bởi `authenticate` + `requireActiveUser`), cung cấp:
    - CRUD yêu cầu nghỉ phép (`GET /`, `POST /`, `POST /:id/approve`, `POST /:id/reject`, `POST /:id/cancel`).
    - Quản lý lịch nghỉ lễ `Settings_Off_Dates` (`GET /holidays`, `POST /holidays` [chỉ `BoD`], `DELETE /holidays/:id` [chỉ `BoD`]).
  - Hàm thuần tính số ngày nghỉ thực tế (`calculateEffectiveOffDays`): `Morning`/`Afternoon` = `0.5` ngày, `Full` = `1` ngày, `Multi` = tổng số ngày trong `[fromDate, toDate]` sau khi **trừ Thứ 7, Chủ nhật và mọi ngày nằm trong `Settings_Off_Dates`**.
  - Đồng bộ `getDashboardSummary` và `getUserNotifications` trong `dashboard.service.js` để thẻ `PHÉP NĂM CỦA TÔI` trên Dashboard và Chuông thông báo hiển thị số liệu nghỉ phép thật.
- **Frontend (`frontend/src/features/offRequests/`):**
  - Trang `/off-requests` (`OffRequestsPage.jsx`) khớp giao diện ảnh 3 & 4: Header + nút `+ Tạo yêu cầu` + nút `Cấu hình nghỉ lễ` (cho `BoD`) + nút `Làm mới`; thẻ `Phép năm của tôi` (`<usedThisYear> / <maxOffDays> ngày`, `Đã nghỉ trong tháng: <usedThisMonth> ngày`); bộ lọc `Trạng thái duyệt` (`Tất cả trạng thái`, `Waiting (Chờ duyệt)`, `Approved (Đã duyệt)`, `Reject (Từ chối)`, `Delete (Đã Huỷ)`); bảng `Danh sách yêu cầu` 6 cột (`STT`, `NGÀY TẠO`, `NGƯỜI YÊU CẦU`, `NGÀY NGHỈ`, `TRẠNG THÁI`, `TÁC VỤ`).
  - Modal `Tạo yêu cầu mới` (`CreateOffRequestModal.jsx`) khớp ảnh 5: banner `Quỹ phép của bạn: Bạn đã nghỉ X / 12 ngày.`, chọn `Loại thời gian` (`Cả ngày`, `Sáng`, `Chiều`, `Nhiều ngày`), ô chọn ngày `DateInputVN` (`dd/mm/yyyy` — 1 ô `Chọn ngày *` hoặc 2 ô `Từ ngày *` / `Đến ngày *` khi chọn `Nhiều ngày` kèm hiển thị tự động số ngày phép thực tế sau khi trừ T7/CN/Lễ), dropdown `Lý do nghỉ *` (`Ốm đau`, `Việc cá nhân/gia đình`, `Khám chữa bệnh`, `Du lịch`, `Khác` — nếu chọn `Khác` hiện thêm ô nhập lý do cụ thể).
  - Modal `Cấu hình ngày nghỉ lễ` (`HolidaySettingsModal.jsx` dành cho `BoD`) để xem/thêm/xóa các kỳ nghỉ trong `Settings_Off_Dates`.

**Tech Stack:** Node.js + ExpressJS, Prisma 6 (PostgreSQL 16), Zod, React 18 + Vite 6, Tailwind CSS v3.4.17, Lucide React, Sonner (`1s` success / `2s` error), Vitest, Supertest, React Testing Library.

**Target Git Branch:** `feat/off-requests` (tạo mới từ `master`).

---

## Global Constraints

1. **Strict Schema Integrity (Bảo toàn tuyệt đối số cột):**
   - 4 bảng hiện có giữ nguyên 100%: `users` (**12 cột**), `task_types` (**4 cột**), `tasks` (**24 cột**), `issues` (**14 cột**).
   - Bảng `settings_off_dates` (`Settings_Off_Dates`) có đúng **6 cột** khớp ảnh 1:
     1. `id` (`VARCHAR(50)` PK — định dạng `OFF<YYYYMMDDHHmmss><3 ký tự [A-Z0-9]>` theo UTC+7)
     2. `name` (`VARCHAR(255)` NOT NULL)
     3. `from_date` (`DATE` NOT NULL)
     4. `to_date` (`DATE` NOT NULL)
     5. `created_by` (`VARCHAR(20)` NULLABLE, FK -> `users."ID"` `ON DELETE SET NULL`)
     6. `created_at` (`TIMESTAMPTZ(6)` NOT NULL DEFAULT `now()`)
   - Bảng `off_requests` (`Off_Requests`) có đúng **13 cột** khớp ảnh 2:
     1. `off_id` (`VARCHAR(50)` PK — định dạng `<YYYYMMDDHHmmss><3 ký tự [0-9A-Z]>` theo UTC+7, khớp mẫu `2026022300305...` trong ảnh 2)
     2. `user_id` (`VARCHAR(20)` NOT NULL, FK -> `users."ID"` `ON DELETE RESTRICT`)
     3. `dept_id` (`"Dept"` enum NOT NULL — lấy tự động từ `actor.dept` tại thời điểm tạo đơn)
     4. `off_from_datetime` (`TIMESTAMPTZ(6)` NOT NULL)
     5. `off_to_datetime` (`TIMESTAMPTZ(6)` NOT NULL)
     6. `off_datetime` (`"OffDatetimeType"` enum NOT NULL: `'Full'`, `'Morning'`, `'Afternoon'`, `'Multi'`)
     7. `off_type` (`VARCHAR(100)` NOT NULL DEFAULT `'Nghỉ phép'`)
     8. `reason` (`TEXT` NOT NULL)
     9. `created_by` (`VARCHAR(20)` NULLABLE, FK -> `users."ID"` `ON DELETE SET NULL`)
     10. `created_at` (`TIMESTAMPTZ(6)` NOT NULL DEFAULT `now()`)
     11. `status` (`"OffRequestStatus"` enum NOT NULL DEFAULT `'Waiting'`: `'Waiting'`, `'Approved'`, `'Reject'`, `'Delete'`)
     12. `approved_by` (`VARCHAR(20)` NULLABLE, FK -> `users."ID"` `ON DELETE SET NULL`)
     13. `approved_at` (`TIMESTAMPTZ(6)` NULLABLE)
2. **Cách tính số ngày nghỉ (`calculateEffectiveOffDays`):**
   - `Sáng` (`Morning`) = **`0.5` ngày** (nếu ngày chọn không phải Thứ 7, Chủ nhật hoặc ngày lễ trong `Settings_Off_Dates`; nếu chọn trúng T7/CN/ngày lễ thì báo lỗi `400 VALIDATION_ERROR`).
   - `Chiều` (`Afternoon`) = **`0.5` ngày** (tương tự, phải là ngày làm việc).
   - `Cả ngày` (`Full`) = **`1` ngày** (tương tự, phải là ngày làm việc).
   - `Nhiều ngày` (`Multi`) = tổng số ngày lịch từ `fromDate` đến `toDate` (định dạng `YYYY-MM-DD`, `toDate >= fromDate`) **đã loại trừ Thứ 7, Chủ nhật và tất cả các ngày nằm trong bất kỳ khoảng `[from_date, to_date]` nào của bảng `Settings_Off_Dates`**. Nếu sau khi trừ mà số ngày làm việc `<= 0` → báo lỗi `400 VALIDATION_ERROR`.
   - Kiểm tra quỹ phép năm: tổng số ngày đã `Approved` + đang `Waiting` trong năm hiện tại (`UTC+7`) cộng với số ngày của đơn mới không được vượt quá `user.maxOffDays` (`400 LEAVE_QUOTA_EXCEEDED`).
3. **Phạm vi hiển thị danh sách (`Visibility`):**
   - `BoD`: nhìn thấy **tất cả yêu cầu** của toàn công ty.
   - `Manager`: nhìn thấy **tất cả yêu cầu thuộc bộ phận của mình (`dept_id === actor.dept`)**.
   - Nhân viên các role khác (`Dev`, `Sale`, `IT_Support`, `Staff`, `Finance`, `Marketing`): **chỉ nhìn thấy yêu cầu của chính mình (`user_id === actor.id`)**.
4. **Quy tắc Phê duyệt / Từ chối / Huỷ đơn (`RBAC & Atomic Transitions`):**
   - Chỉ đơn đang ở trạng thái **`Waiting`** mới được Duyệt (`Approved`), Từ chối (`Reject`), hoặc Huỷ (`Delete`). Mọi thao tác trên đơn đã `Approved` / `Reject` / `Delete` đều trả `409 OFF_REQUEST_FINALIZED`.
   - **Quyền Duyệt (`Approved`) & Từ chối (`Reject`):**
     - Khi số ngày nghỉ thực tế **`>= 2` ngày**: **CHỈ `BoD`** mới có quyền Duyệt hoặc Từ chối (`Manager` gọi API nhận `403 FORBIDDEN`; trên UI `Manager` thấy nhãn tĩnh `Chờ BoD duyệt`).
     - Khi số ngày nghỉ thực tế **`<= 1` ngày (`0.5` hoặc `1` ngày)**: **`BoD`** HOẶC **`Manager` cùng bộ phận (`actor.role === 'Manager' && actor.dept === request.deptId && actor.id !== request.userId`)** được quyền Duyệt hoặc Từ chối (`Manager` không tự duyệt đơn của chính mình; đơn của `Manager` sẽ do `BoD` duyệt).
     - Khi Duyệt / Từ chối: cập nhật nguyên tử bằng `updateMany({ where: { offId, status: 'Waiting' }, data: { status: nextStatus, approvedBy: actor.id, approvedAt: new Date() } })`.
   - **Quyền Huỷ đơn (`Delete`):**
     - Chỉ **người tạo đơn (`request.userId === actor.id` hoặc `request.createdBy === actor.id`)** mới được bấm **`Huỷ`** khi đơn đang ở trạng thái **`Waiting`**, cập nhật nguyên tử `status = 'Delete'`.
5. **Đồng bộ Dashboard & Chuông thông báo:**
   - Thẻ **`PHÉP NĂM CỦA TÔI`** trên Dashboard (`/`) và trên trang `/off-requests` dùng chung hàm `computeUserLeaveSummary(userId, maxOffDays, now)` tính chính xác số ngày đã nghỉ (`status = 'Approved'`) trong năm hiện tại và trong tháng hiện tại (`UTC+7`, hỗ trợ số lẻ `0.5`, `1.5`, ...).
   - Chuông thông báo (`GET /api/v1/dashboard/notifications`): bổ sung các đơn nghỉ phép đang `Waiting` mà `actor` có quyền duyệt (`BoD` hoặc `Manager` bộ phận với đơn `<= 1` ngày), bấm vào nhảy thẳng tới `/off-requests?status=Waiting`.
6. **Toast & UI Standards:**
   - Giữ chuẩn Sonner toast (`1s` cho thành công, `2s` cho thất bại, nền đậm chữ trắng), Tailwind v3.4.17, Lucide icons, `DateInputVN` (`dd/mm/yyyy`).
   - Không tự động `git commit` hay `git merge` khi chưa có yêu cầu của người dùng.

---

## API Contracts (Locked Before Implementation)

### 1. `GET /api/v1/off-requests`
- **Query Params:** `status` (`'all' | 'Waiting' | 'Approved' | 'Reject' | 'Delete'`, default `'all'`), `search` (optional, tìm theo tên nhân viên, mã nhân viên, lý do), `page` (default `1`), `limit` (default `10`).
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "offId": "20261125093012ABC",
        "userId": "BLC-002",
        "deptId": "IT",
        "offFromDatetime": "2026-11-26T00:00:00.000Z",
        "offToDatetime": "2026-11-26T00:00:00.000Z",
        "offDatetime": "Full",
        "offType": "Nghỉ phép",
        "reason": "Việc cá nhân/gia đình",
        "createdBy": "BLC-002",
        "createdAt": "2026-11-25T02:30:12.000Z",
        "status": "Waiting",
        "approvedBy": null,
        "approvedAt": null,
        "effectiveDays": 1,
        "requiresBoDApproval": false,
        "canApprove": true,
        "canCancel": false,
        "requesterUser": {
          "id": "BLC-002",
          "name": "Nguyễn Hoàng Hiệp",
          "firstName": "Hiệp",
          "dept": "IT",
          "role": "Dev"
        },
        "approverUser": null
      }
    ],
    "leaveSummary": {
      "usedThisYear": 1.5,
      "maxOffDays": 12,
      "usedThisMonth": 0.5,
      "pendingThisYear": 1
    },
    "holidays": [
      {
        "id": "OFF202602221309ABC",
        "name": "Nghỉ Tết nguyên đán",
        "fromDate": "2026-02-14",
        "toDate": "2026-02-22",
        "createdBy": "BLC-001",
        "createdAt": "2026-02-22T06:09:00.000Z"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

### 2. `POST /api/v1/off-requests`
- **Request Body:**
```json
{
  "offDatetime": "Full",
  "fromDate": "2026-11-26",
  "toDate": "2026-11-26",
  "reasonCategory": "Việc cá nhân/gia đình",
  "customReason": ""
}
```
*(Nếu `offDatetime` là `'Full'`, `'Morning'`, hoặc `'Afternoon'` thì `toDate` tự động bằng `fromDate`; nếu `reasonCategory === 'Khác'` và có `customReason` thì lưu `reason = 'Khác: <customReason>'`, ngược lại lưu `reasonCategory`).*
- **Response `201 Created`:** `{ "success": true, "data": { "request": { ... }, "leaveSummary": { ... } }, "meta": {} }`

### 3. `POST /api/v1/off-requests/:id/approve` & `POST /api/v1/off-requests/:id/reject`
- **RBAC:**
  - Nếu `effectiveDays >= 2`: chỉ `actor.role === 'BoD'`.
  - Nếu `effectiveDays < 2`: `actor.role === 'BoD'` hoặc `(actor.role === 'Manager' && actor.dept === request.deptId && actor.id !== request.userId)`.
- **Response `200 OK`:** `{ "success": true, "data": { "request": { ... }, "leaveSummary": { ... } }, "meta": {} }`

### 4. `POST /api/v1/off-requests/:id/cancel`
- **RBAC:** Chỉ `request.userId === actor.id` hoặc `request.createdBy === actor.id` khi `status === 'Waiting'`. Chuyển `status` sang `'Delete'`.
- **Response `200 OK`:** `{ "success": true, "data": { "request": { ... }, "leaveSummary": { ... } }, "meta": {} }`

### 5. `GET /api/v1/off-requests/holidays`, `POST /api/v1/off-requests/holidays`, `DELETE /api/v1/off-requests/holidays/:id`
- `GET`: mọi user Active đều đọc được để Frontend tính preview số ngày nghỉ thực tế ngay khi chọn ngày trên form.
- `POST` (`{ name, fromDate, toDate }`) & `DELETE`: **chỉ `BoD`** (`403 FORBIDDEN` cho các role khác).

---

## Review Focus (5 Failure Modes Pinned by Tests)

1. **Bảo toàn tuyệt đối số cột DB (`Strict Schema Integrity`):** `settings_off_dates` có đúng **6 cột**, `off_requests` có đúng **13 cột**, và 4 bảng cũ (`users` 12, `task_types` 4, `tasks` 24, `issues` 14) không thay đổi bất kỳ cột nào -> *Pinned in Task 1 & Task 4*.
2. **Tính số ngày nghỉ `Multi` trừ Thứ 7, Chủ nhật & Ngày lễ chồng lấn (`Settings_Off_Dates`):** Khi khoảng nghỉ phép nhiều ngày đi qua Thứ 7, Chủ nhật và 1 hoặc nhiều kỳ nghỉ lễ trong `Settings_Off_Dates` (kể cả2 kỳ lễ giao nhau), một ngày vừa là cuối tuần vừa là ngày lễ chỉ bị trừ **1 lần** (không bao giờ trừ kép làm âm ngày!); nếu toàn bộ khoảng chọn đều là ngày nghỉ (`effectiveDays === 0`) phải chặn `400 VALIDATION_ERROR` -> *Pinned in Task 2 (`offRequests.test.js`)*.
3. **Phân quyền duyệt theo ngưỡng `>= 2 ngày` vs `<= 1 ngày` & chặn `Manager` tự duyệt đơn của mình:** `Manager` bấm duyệt đơn `>= 2 ngày` của nhân viên cùng phòng hoặc tự duyệt đơn `<= 1 ngày` của chính mình phải bị chặn `403 FORBIDDEN`; `BoD` duyệt được mọi đơn -> *Pinned in Task 2 (`offRequests.test.js`) & Task 3 (`OffRequestsPage.test.jsx`)*.
4. **Cô lập danh sách đơn theo Role & Phòng ban:** `Dev` không thấy đơn của đồng nghiệp khác; `Manager` phòng `IT` chỉ thấy đơn của phòng `IT`, không thấy đơn phòng `Sale`; `BoD` thấy tất cả -> *Pinned in Task 2 (`offRequests.test.js`)*.
5. **Chống duyệt/huỷ trùng (`Race Condition`):** Khi đơn đã được `Approved`, `Reject`, hoặc người tạo vừa bấm `Huỷ` (`Delete`), lượt bấm tiếp theo thông qua `updateMany({ where: { offId, status: 'Waiting' } })` phải nhận `409 OFF_REQUEST_FINALIZED` -> *Pinned in Task 2 (`offRequests.test.js`)*.

---

## File Structure Map

### Database & Backend
- Modify: `backend/prisma/schema.prisma` — Thêm `OffDatetimeType`, `OffRequestStatus`, `model SettingsOffDate` (6 cột), `model OffRequest` (13 cột) và relation fields trên `User`.
- Create: `backend/src/modules/offRequests/offRequests.validator.js` — Zod schemas cho list query, create off request, create holiday, `:id` param.
- Create: `backend/src/modules/offRequests/offRequests.service.js` — Pure helpers (`generateOffRequestId`, `generateHolidayId`, `calculateEffectiveOffDays`, `canApproveOffRequest`, `canCancelOffRequest`, `computeUserLeaveSummary`) + handlers (`listOffRequests`, `createOffRequest`, `approveOffRequest`, `rejectOffRequest`, `cancelOffRequest`, `listHolidays`, `createHoliday`, `deleteHoliday`).
- Create: `backend/src/modules/offRequests/offRequests.controller.js` — Express controllers.
- Create: `backend/src/modules/offRequests/offRequests.routes.js` — Express routes gắn `authenticate, requireActiveUser`.
- Modify: `backend/src/app.js` — Mount `app.use('/api/v1/off-requests', offRequestsRoutes)`.
- Modify: `backend/src/modules/dashboard/dashboard.service.js` — Nối `computeUserLeaveSummary` vào `getDashboardSummary` và bổ sung thông báo đơn xin nghỉ chờ duyệt (`off_pending_approval`) vào `getUserNotifications`.
- Create: `backend/tests/unit/offRequests.test.js` — Unit & Supertest integration tests.
- Modify: `backend/tests/unit/dashboard.test.js` — Cập nhật mock/test cho `leaveSummary` và thông báo nghỉ phép.

### Frontend
- Create: `frontend/src/features/offRequests/constants/offRequestOptions.js` — Danh sách `OFF_DATETIME_OPTIONS` (`Cả ngày`, `Sáng`, `Chiều`, `Nhiều ngày`), `OFF_REASON_OPTIONS` (`Ốm đau`, `Việc cá nhân/gia đình`, `Khám chữa bệnh`, `Du lịch`, `Khác`), `OFF_STATUS_FILTER_OPTIONS` (`Tất cả trạng thái`, `Waiting (Chờ duyệt)`, `Approved (Đã duyệt)`, `Reject (Từ chối)`, `Delete (Đã Huỷ)`), hàm tính preview số ngày nghỉ trên client (`calculateClientEffectiveOffDays`), format ngày nghỉ (`formatOffDateRangeLabel`, `formatOffDaysCount`).
- Create: `frontend/src/features/offRequests/api/offRequestsApi.js` — `getOffRequestsApi`, `createOffRequestApi`, `approveOffRequestApi`, `rejectOffRequestApi`, `cancelOffRequestApi`, `getHolidaysApi`, `createHolidayApi`, `deleteHolidayApi`.
- Create: `frontend/src/features/offRequests/components/OffRequestsTable.jsx` — Bảng 6 cột (`STT`, `NGÀY TẠO`, `NGƯỜI YÊU CẦU`, `NGÀY NGHỈ`, `TRẠNG THÁI`, `TÁC VỤ`) với nút `Duyệt` (xanh lá), `Từ chối` (đỏ), `Huỷ` (xám/cam cho người tạo khi `Waiting`) theo đúng quyền `canApprove` & `canCancel`.
- Create: `frontend/src/features/offRequests/components/CreateOffRequestModal.jsx` — Modal `Tạo yêu cầu mới` khớp ảnh 5 (banner quỹ phép, `Loại thời gian`, `Chọn ngày *` hoặc `Từ ngày *` / `Đến ngày *` dùng `DateInputVN`, preview số ngày nghỉ sau khi trừ T7/CN/Lễ và người sẽ duyệt `Manager` vs `BoD`, dropdown `Lý do nghỉ *` + ô nhập chi tiết khi chọn `Khác`).
- Create: `frontend/src/features/offRequests/components/HolidaySettingsModal.jsx` — Modal quản lý lịch nghỉ lễ `Settings_Off_Dates` dành cho `BoD`.
- Create: `frontend/src/features/offRequests/pages/OffRequestsPage.jsx` — Trang `Yêu cầu - Đề nghị` (`/off-requests`) khớp ảnh 3 & 4, đồng bộ `?status=` qua `useSearchParams()`.
- Modify: `frontend/src/features/dashboard/components/LeaveStatsSection.jsx` — Bọc thẻ `PHÉP NĂM CỦA TÔI` bằng `<Link to="/off-requests">` và format số ngày lẻ (`0.5`, `1.5`, ...).
- Modify: `frontend/src/layouts/MainLayout.jsx` & `frontend/src/app/App.jsx` — Thêm mục Sidebar **`Yêu cầu - Đề nghị`** (`/off-requests`, hiển thị cho mọi nhân viên) và route `/off-requests`.
- Create: `frontend/src/features/offRequests/pages/OffRequestsPage.test.jsx` — Bộ test TDD toàn diện cho trang `Yêu cầu - Đề nghị`.

---

## Execution Strategy (Parallel Subagents per `AGENTS.md`)

- **Task 1:** Tạo nhánh `feat/off-requests`, cập nhật `backend/prisma/schema.prisma` và chạy `npx prisma validate` + `npx prisma generate`.
- **Wave 1 (Song song sau Task 1):**
  - **Subagent A (Backend Implementer):** Thực hiện **Task 2** (`offRequests` module + tích hợp `dashboard.service.js` + `offRequests.test.js` & `dashboard.test.js`).
  - **Subagent B (Frontend Implementer):** Thực hiện **Task 3** (`features/offRequests/*` + `LeaveStatsSection.jsx` + `MainLayout.jsx` + `App.jsx` + `OffRequestsPage.test.jsx`).
- **Wave 2 (Song song sau Wave 1):**
  - **Subagent C (Security & Schema Integrity Reviewer — `research`):** Kiểm tra độc lập số cột DB (`6` và `13` cột), RBAC phê duyệt `< 2 ngày` vs `>= 2 ngày`, cô lập danh sách theo phòng ban, và tính toán trừ T7/CN/ngày lễ.
  - **Subagent D (Docker Rebuild & Live E2E Verifier):** Rebuild Docker stack (`npx prisma db push` tự động tạo 2 bảng trong PostgreSQL), kiểm thử E2E toàn bộ luồng tạo kỳ nghỉ lễ, tạo đơn `0.5` ngày / `1` ngày / `Nhiều ngày` (có đi qua T7, CN, ngày lễ), phân quyền duyệt `Manager` vs `BoD`, huỷ đơn, và dọn sạch dữ liệu test.
