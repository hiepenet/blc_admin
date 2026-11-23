# Frontend Rules — ReactJS

## 1. Stack and boundaries
- Use the React version and build tool already installed; default for a new app is React + Vite.
- Use JavaScript or TypeScript consistently with the existing project. Prefer TypeScript for a new production-oriented project.
- Use React Router for routing unless the repository already uses another router.
- Use Axios or the existing API client abstraction. Do not scatter raw `fetch`/Axios calls through UI components.
- Styling: follow the existing design system. For a new project, Tailwind CSS + a consistent component library is acceptable.
- Do not introduce a second state-management library without a demonstrated need.

## 2. Suggested structure
```text
frontend/src/
  app/                 # app bootstrap, providers
  assets/
  components/
    ui/                # generic reusable UI primitives
    shared/            # app-wide composed components
  features/
    auth/
      api/
      components/
      hooks/
      pages/
      schemas/
      types/
    users/
      api/
      components/
      hooks/
      pages/
      schemas/
      types/
  layouts/
  pages/               # route-level pages only if not feature-owned
  routes/
  services/            # API client, interceptors
  stores/
  hooks/               # genuinely cross-feature hooks
  utils/
  styles/
```
Adapt to the current repository; do not move everything just to match this example.

## 3. Component design
- Components should have one clear UI responsibility.
- Keep components small and compose them from smaller components.
- Separate page composition from reusable UI primitives.
- Keep business logic out of presentational components where practical.
- Avoid prop drilling across many levels; use context or a store only when justified.
- Do not create generic components with dozens of boolean props.
- Use stable keys when rendering lists.
- Avoid unnecessary effects. Derive values during render when possible; use effects for synchronization with external systems.
- Clean up subscriptions, listeners, and asynchronous work where appropriate.

## 4. State and data fetching
- Distinguish server state from local UI state.
- Keep API access in feature API modules or a shared API client.
- Handle loading, empty, success, and error states.
- Prevent stale requests and race conditions where relevant.
- Do not duplicate server data in multiple stores without a clear reason.
- Never store secrets in frontend code or browser storage.
- If tokens are used, follow the agreed authentication design in `docs/SECURITY.md`; do not invent token storage behavior.

## 5. Forms and validation
- Validate on the client for user experience, and always validate again on the server.
- Reuse schemas where the project has a safe shared-contract mechanism.
- Show field-level errors and preserve user input after recoverable errors.
- Disable duplicate submission while a request is pending.
- Do not rely on disabled buttons as an authorization mechanism.

## 6. UX and accessibility
- Support keyboard navigation, visible focus, semantic HTML, and accessible labels.
- Provide responsive layouts for agreed breakpoints.
- Include loading, empty, error, and success feedback.
- **Toast notifications (`sonner`)**: All action feedback notifications (create/update/delete success, API/network errors, warnings, info) MUST use `sonner` (`toast.success`, `toast.error`, `toast.warning`, `toast.info`) with a single global `<Toaster position="top-right" closeButton toastOptions={...} />` mounted at `frontend/src/app/App.jsx` enforcing the mandatory vivid solid palette with white text (`#FFFFFF`) and high-contrast close button (do NOT rely on pale default `richColors`): Success `#16A34A` (`bg-green-600`), Error `#DC2626` (`bg-red-600`), Warning `#D97706` (`bg-amber-600`), Info `#2563EB` (`bg-blue-600`). Do NOT build ad-hoc dismissible page-level alert banners for transient success/error feedback; keep inline field-level validation errors inside forms and persistent blocking/retry states (e.g., failed initial data load with a Retry button) where helpful.
- Confirm destructive actions and make destructive controls visually clear.
- Use consistent spacing, typography, colors, and interaction patterns.
- Do not use emoji as a replacement for interface icons.
- Avoid arbitrary inline styles when project tokens or shared components exist.

## 7. Performance
- Avoid unnecessary re-renders and expensive work in render paths.
- Lazy-load route-level pages when it provides a meaningful benefit.
- Paginate or virtualize large collections when appropriate.
- Optimize images and avoid loading large assets unnecessarily.
- Do not add memoization (`memo`, `useMemo`, `useCallback`) everywhere; use it when justified.

## 8. Frontend testing
- Test user-visible behavior and important state transitions.
- Prefer React Testing Library for component behavior.
- Test validation, loading, empty, error, and permission states where relevant.
- Do not test implementation details that make refactoring unnecessarily difficult.
