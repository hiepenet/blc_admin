# AGENTS.md — Project-wide AI Agent Rules

## 1. Mission
Build and maintain a production-minded web application using:
- Frontend: ReactJS + Vite
- Backend: Node.js + ExpressJS
- Database: PostgreSQL
- ORM: Prisma
- API style: REST + JSON

These are the default decisions. Do not replace frameworks, add major infrastructure, or introduce a new architectural style without explicit approval.

## 2. Mandatory first steps
> [!IMPORTANT]
> **QUY TẮC BẮT BUỘC TRƯỚC KHI BẮT ĐẦU:**
> Trước khi Agent bắt đầu làm bất kỳ việc gì (kể cả phân tích, lập kế hoạch hay thay đổi code), Agent **PHẢI ĐỌC TẤT CẢ CÁC FILE QUY TẮC TRƯỚC** (bao gồm file `AGENTS.md` này, toàn bộ các file trong thư mục `rules/` và `docs/`). Tuyệt đối không được bỏ qua bước đọc quy tắc này.
>
> **LƯU Ý THỰC THI KẾ HOẠCH:**
> Khi thực thi kế hoạch triển khai (implementation plan), Agent **nên chạy nhiều subagent song song** (chia theo các task/vai trò độc lập như triển khai, kiểm thử, review, build/E2E) để tăng tốc độ và đảm bảo chất lượng kiểm tra độc lập.

Before changing code:
1. Đọc TẤT CẢ các file quy tắc: `AGENTS.md`, `rules/FRONTEND.md`, `rules/BACKEND.md`, `rules/DATABASE.md`, và toàn bộ tài liệu trong `docs/`.
2. Inspect the existing repository structure, package scripts, dependencies, and current implementation.
3. Identify the affected frontend, backend, database, and test areas.
4. State a concise implementation plan for non-trivial tasks.
5. Preserve existing conventions unless they conflict with an explicit project rule.

Do not assume a file, module, API, schema, or dependency exists. Verify it.

## 3. Repository boundaries
- `frontend/` contains browser-facing React code only.
- `backend/` contains server-side code only.
- Shared contracts belong in `contracts/` only when the project actually needs a shared package.
- Never import backend implementation modules into frontend code.
- Never expose secrets, database credentials, private environment variables, or server-only configuration to the browser.
- Keep frontend and backend environment files separate.

## 4. Architecture and code quality
- Prefer small, cohesive modules with one clear responsibility.
- Separate UI, state, API communication, business logic, persistence, and infrastructure concerns.
- Avoid giant components, controllers, route files, service files, and utility files.
- Reuse existing abstractions before creating new ones.
- Avoid premature abstraction and unnecessary dependencies.
- Use descriptive names; avoid unexplained abbreviations and magic values.
- Do not duplicate business rules across routes, controllers, and services.
- Do not silently swallow errors or use empty catch blocks.
- Avoid `any`-style escape hatches where stronger types or validation are practical. If JavaScript is used, validate external data at boundaries.
- Frontend action notifications MUST use `sonner` (mount a single global `<Toaster position="top-right" closeButton ... />` in `frontend/src/app/App.jsx` with the mandatory vivid solid color standard and white text — Success `#16A34A`, Error `#DC2626`, Warning `#D97706`, Info `#2563EB`, do NOT rely on pale default `richColors` — and call `toast.success`, `toast.error`, `toast.warning`, `toast.info`); do not build ad-hoc transient page-level alert banners, while keeping inline field-level form validation and persistent blocking/retry states where helpful.

## 5. API and data contracts
- Keep API responses consistent. Follow `docs/API_CONVENTIONS.md`.
- Validate request params, query strings, and bodies on the server.
- Do not trust client-side validation for security or business rules.
- Use appropriate HTTP status codes.
- Do not return database internals, stack traces, secrets, or raw ORM errors to clients.
- Document breaking API or schema changes.

## 6. Security baseline
- Follow `docs/SECURITY.md`.
- Use parameterized queries / ORM-safe query APIs; never concatenate untrusted input into SQL.
- Enforce authorization on the backend for every protected operation.
- Hash passwords with a suitable password-hashing algorithm; never store plaintext passwords.
- Keep secrets in environment variables and provide safe `.env.example` files.
- Apply least privilege, input validation, output minimization, and safe error handling.
- Do not add permissive CORS, disable security middleware, or weaken authentication to make a test pass.

## 7. Database changes
> [!WARNING]
> **QUY TẮC BẢO TOÀN TRƯỜNG DỮ LIỆU (STRICT SCHEMA INTEGRITY):**
> **TUYỆT ĐỐI KHÔNG ĐƯỢC TỰ ĐỘNG THÊM BẤT KỲ TRƯỜNG DỮ LIỆU NÀO KHÁC VÀO DATABASE.**
> - Chỉ tạo ĐÚNG và ĐỦ các trường dữ liệu được người dùng chỉ định rõ ràng hoặc được mô tả trong hình ảnh/tài liệu yêu cầu.
> - **Nghiêm cấm tự tiện thêm** các trường dữ liệu ngầm định như `createdAt`, `updatedAt`, `deletedAt`, hoặc bất kỳ trường metadata nào khác nếu người dùng không yêu cầu cụ thể.
> - Mọi trường dữ liệu mới chỉ được phép thêm khi có sự chỉ định trực tiếp từ người dùng.

- Follow `rules/DATABASE.md`.
- Use migrations for schema changes. Do not edit production data or run destructive commands without explicit approval.
- Preserve referential integrity and define appropriate unique constraints and indexes.
- Avoid N+1 queries and unbounded list endpoints.
- Use transactions when a business operation must be atomic.
- Never commit real credentials or production database dumps.

## 8. Testing and verification
- Follow `docs/TESTING.md`.
- Add or update tests for changed behavior.
- Run the most relevant lint, type-check, test, and build commands available in the repository.
- If a command cannot be run, state why and what remains unverified.
- Never claim tests passed unless they were actually executed successfully.
- Do not delete or weaken tests merely to obtain a green result.

## 9. Change management
- Make the smallest coherent change that solves the task.
- Do not reformat or rewrite unrelated files.
- Do not modify lockfiles manually.
- Do not install a dependency unless it is needed; explain meaningful additions.
- Do not change public API contracts or database schema without calling out the impact.
- Do not create fake data in production paths.
- Do not overwrite user work. Inspect `git status` and relevant diffs before broad edits.

## 10. Completion report
At the end of each task, report:
1. What changed.
2. Important files/modules affected.
3. Commands and tests executed, with actual outcomes.
4. Migrations or environment variables required.
5. Known limitations or follow-up work.

## 11. Task-specific rule loading
Read the applicable rules before implementation:
- Frontend task: `rules/FRONTEND.md`
- Backend/API task: `rules/BACKEND.md`
- Database/schema task: `rules/DATABASE.md`
- Security/auth task: `docs/SECURITY.md`
- Test task: `docs/TESTING.md`
- UI/UX task: `docs/UI_UX.md`
- Git/branch/release task: `docs/WORKFLOW.md`

If rules conflict, use this priority:
1. Explicit user instruction for the current task
2. This `AGENTS.md`
3. Relevant files under `rules/` and `docs/`
4. Existing repository conventions
5. General best practices

If a conflict creates a security, data-loss, or correctness risk, stop and ask rather than guessing.
