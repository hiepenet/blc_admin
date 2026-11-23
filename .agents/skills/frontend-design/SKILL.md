---
name: frontend-design
description: Guidelines for frontend UI composition, responsive design, visual hierarchy, consistent design tokens, interaction states (loading, empty, error, success), and accessibility in React + Vite + Tailwind CSS.
---

# Frontend Design & UI Engineering

## 1. Overview & Core Principles

This skill establishes standards for building product-grade, accessible, and maintainable user interfaces using React, Vite, Tailwind CSS, and Lucide React. 

### Core Principles
- **Clarity over cleverness**: Visual hierarchy guides user attention to primary actions first.
- **Predictable states**: Every async view must explicitly handle loading, empty, error, and success states.
- **Design token discipline**: Leverage Tailwind's utility scale for color, spacing, typography, and elevation. Never use ad-hoc inline styles or arbitrary magic numbers.
- **Semantic and accessible**: UI elements must be navigable via keyboard, screen-reader friendly, and use semantic HTML.
- **Component modularity**: Decompose screens into single-responsibility components categorized into primitives, shared composites, and feature-specific components.

---

## 2. Component Composition & Architecture

Maintain a clean separation of concerns in `frontend/src/`:

```text
frontend/src/
  components/
    ui/          # Reusable, design-system primitives (Button, Input, Modal, Badge, Dropdown)
    shared/      # Composite UI components used across multiple domains (Header, Sidebar, DataTable)
  features/
    <feature>/   # Feature-scoped modules (e.g., auth, users, products)
      api/       # API query hooks (TanStack Query) & Axios endpoints
      components/# Feature-specific UI components (e.g., UserProfileCard, OrderSummaryTable)
      hooks/     # Feature-specific state/lifecycle logic
      pages/     # Route-level screens (Page components)
      schemas/   # Zod validation schemas
```

### Component Rules
1. **Single Responsibility**: A presentational component should format and render UI; business logic and data-fetching should reside in hooks or feature services.
2. **Prop Interface Simplicity**: Prefer composition (`children` or render slots) over giant components with dozens of boolean configuration flags.
3. **Co-location**: Keep styles, helper utilities, and sub-components close to where they are used.

---

## 3. Design Tokens & Styling Discipline (Tailwind CSS)

### 3.1 Color Palette & Semantics
Use semantic color abstractions rather than random color shades:
- **Primary / Brand**: Blue or Indigo scale (`bg-primary-600`, `text-primary-700`, `hover:bg-primary-700`)
- **Neutral / Surface**: Slate or Gray scale (`bg-slate-50`, `bg-white`, `border-slate-200`, `text-slate-900`, `text-slate-600`)
- **Feedback & Status**:
  - Success: Emerald / Green (`bg-emerald-50`, `text-emerald-700`, `border-emerald-200`)
  - Warning: Amber / Yellow (`bg-amber-50`, `text-amber-700`, `border-amber-200`)
  - Danger / Error: Rose / Red (`bg-rose-50`, `text-rose-700`, `border-rose-200`)
  - Info: Sky / Blue (`bg-sky-50`, `text-sky-700`, `border-sky-200`)

### 3.2 Spacing & Typography Scale
- Rely on Tailwind's 4px spacing scale: `gap-2` (8px), `gap-4` (16px), `gap-6` (24px), `p-4`, `p-6`.
- Typography scale:
  - Page titles: `text-2xl font-bold tracking-tight text-slate-900`
  - Section headers: `text-lg font-semibold text-slate-800`
  - Body text: `text-sm text-slate-600 leading-normal`
  - Metadata / Captions: `text-xs font-medium text-slate-500`

### 3.3 Dynamic Class Merging
Use `clsx` and `tailwind-merge` (often combined into a helper `cn(...)`) to handle conditional classes safely without Tailwind specificity conflicts:

```jsx
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
```

---

## 4. Visual Hierarchy & Responsive Design

### 4.1 Visual Hierarchy
- **Primary Actions**: Highest visual weight (e.g., solid filled button `bg-primary-600 text-white shadow-sm hover:bg-primary-700`).
- **Secondary Actions**: Neutral outline or subtle fill (e.g., `border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`).
- **Tertiary / Ghost Actions**: Low contrast, no border until hover (e.g., `text-slate-600 hover:text-slate-900 hover:bg-slate-100`).
- **Destructive Actions**: Distinct danger indicators (e.g., `bg-rose-600 text-white hover:bg-rose-700` or `text-rose-600 hover:bg-rose-50`), always paired with confirmation dialogs.

### 4.2 Responsive Layout Guidelines
- **Mobile First**: Develop base styles for small screens (`< 640px`), then add responsive prefixes: `sm:` (640px), `md:` (768px), `lg:` (1024px), `xl:` (1280px).
- **Navigation**: Collapsible sidebars or hamburger drawer menus on mobile, persistent navigation rail or sidebar on desktop (`hidden md:flex`).
- **Tables & Lists**:
  - Desktop: Multi-column tabular view with sortable headers.
  - Mobile: Stacked card view or horizontal scroll container with clear affordances.
- **Form Layouts**: Single-column layout on mobile (`grid grid-cols-1`), expanding to two-column on desktop (`md:grid-cols-2 gap-6`).

---

## 5. The Four Essential UI States

Every asynchronous view, table, or data container MUST handle all four fundamental UI states:

```
[Fetch Triggered] ──> Loading State
                           │
             ┌─────────────┴─────────────┐
             ▼                           ▼
        [Failure]                    [Success]
             │                           │
        Error State              ┌───────┴───────┐
                                 ▼               ▼
                            Empty State    Content State
```

### 5.1 Loading State
- **Rule**: Avoid full-page blocking spinners where skeleton loaders can represent the incoming layout.
- Use animated pulse skeletons (`animate-pulse bg-slate-200 rounded`) that mirror the shape of headers, text lines, avatars, and tables.
- For buttons triggering actions, show an inline spinner alongside text (`Submitting...`) and disable the button to prevent duplicate clicks.

```jsx
export function TableSkeleton({ rows = 5, columns = 4 }) {
  return (
    <div className="w-full animate-pulse space-y-3">
      <div className="h-10 bg-slate-200 rounded-md" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 bg-slate-100 rounded-md" />
      ))}
    </div>
  );
}
```

### 5.2 Empty State
- **Rule**: Never leave a blank empty screen or empty table body without explanation.
- An effective empty state includes:
  1. Contextual icon (Lucide icon, e.g., `Inbox`, `FileText`, `Users`).
  2. Clear heading (e.g., "No orders found").
  3. Actionable explanation (e.g., "Get started by placing your first order or clear your search filters.").
  4. Primary Call to Action (CTA button).

```jsx
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center rounded-lg border border-dashed border-slate-300 bg-slate-50">
      <div className="p-3 bg-white rounded-full shadow-sm text-slate-400 mb-3">
        <Icon className="w-8 h-8" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
```

### 5.3 Error State
- Provide human-readable, non-technical error messages.
- Keep persistent blocking/retry states inline when initial data loading fails (always provide a way to recover, e.g., a "Retry" button that re-executes the query).
- For transient action/mutation/API errors (create, update, delete failures), display a `sonner` `toast.error(...)` instead of an ad-hoc dismissible page-level alert banner.
- Preserve user input during form errors; keep inline field-level validation errors inside forms and never wipe input fields upon a failed submission.

```jsx
export function ErrorState({ message = "Unable to load data.", onRetry }) {
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
        <div className="flex-1 text-sm">{message}</div>
        {onRetry && (
          <button
            onClick={onRetry}
            className="text-sm font-semibold underline hover:text-rose-900"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
```

### 5.4 Success State
- For asynchronous mutations (save, create, update, delete, submit), provide immediate and subtle confirmation using `sonner` (`toast.success(...)`).
- Reconcile local state/cache immediately with updated server data (e.g., `meta.counts` or TanStack Query invalidation).

### 5.5 Toast Notifications (Sonner)
- **Mandatory library**: All action feedback notifications (create/update/delete success, API/network errors, warnings, info) MUST use `sonner` (`toast.success`, `toast.error`, `toast.warning`, `toast.info`).
- **Single global host**: Mount exactly one global `<Toaster position="top-right" closeButton toastOptions={...} />` at `frontend/src/app/App.jsx`. Never mount duplicate `<Toaster />` instances inside individual pages or modals.
- **Mandatory vivid solid color palette (white text, high-contrast close button)**: Do NOT rely on pale default `richColors`. All toast variants MUST use saturated solid backgrounds with `#FFFFFF` text and a high-contrast close button:
  - **Success**: `#16A34A` (`bg-green-600`, border `border-green-700`, text `#FFFFFF`)
  - **Error**: `#DC2626` (`bg-red-600`, border `border-red-700`, text `#FFFFFF`)
  - **Warning**: `#D97706` (`bg-amber-600`, border `border-amber-700`, text `#FFFFFF`)
  - **Info**: `#2563EB` (`bg-blue-600`, border `border-blue-700`, text `#FFFFFF`)
- **No ad-hoc transient banners**: Do NOT build ad-hoc dismissible page-level alert banners for transient success/error feedback.
- **Keep inline errors where helpful**: Retain inline field-level validation errors inside forms and persistent blocking/retry error states (e.g., failed initial data load with a Retry button) where contextual recovery is required.

```jsx
// frontend/src/app/App.jsx
import { Toaster } from 'sonner';

// Inside root App component:
<Toaster
  position="top-right"
  closeButton
  toastOptions={{
    classNames: {
      toast: 'shadow-lg font-medium',
      title: '!text-white font-semibold',
      description: '!text-white/90',
      success: '!bg-green-600 !text-white !border-green-700',
      error: '!bg-red-600 !text-white !border-red-700',
      warning: '!bg-amber-600 !text-white !border-amber-700',
      info: '!bg-blue-600 !text-white !border-blue-700',
      closeButton: '!bg-white/20 !text-white !border-white/30 hover:!bg-white/30',
    },
  }}
/>

// Inside feature components / handlers:
import { toast } from 'sonner';

toast.success('Đã tạo công việc thành công');
toast.error(err?.message || 'Không thể lưu thay đổi');
```

---

## 6. Accessibility (a11y) & Interaction

### 6.1 Semantic Elements & Landmarks
- Use native HTML elements: `<main>`, `<nav>`, `<header>`, `<footer>`, `<aside>`, `<button>`, `<fieldset>`.
- Never use a clickable `<div>` or `<span>` when a `<button>` or `<a>` is appropriate.

### 6.2 Forms & Input Labeling
- Every input must have an associated `<label>` using `htmlFor="inputId"`.
- Error messages must link to the input via `aria-describedby="error-id"`, with `aria-invalid={true}` on the input.
- Keep submit buttons disabled during active requests, but visually indicate loading.

### 6.3 Focus States & Keyboard Navigation
- Never remove focus rings completely without an alternative. Use Tailwind's `focus-visible` styles:
  ```html
  focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2
  ```
- Modal dialogs must trap focus inside the modal and allow closing via the `Escape` key.

### 6.4 Icon Usage
- Use **Lucide React** icons consistently.
- **NEVER use emoji characters as UI icons** (emojis look unprofessional and render unpredictably across OS platforms).
- When an icon is purely decorative, add `aria-hidden="true"`.
- When a button has only an icon (e.g., close button or edit icon), add an accessible label:
  ```jsx
  <button aria-label="Close dialog" className="...">
    <X className="w-4 h-4" aria-hidden="true" />
  </button>
  ```

---

## 7. Anti-patterns to Avoid

| Anti-pattern | Why It Fails | Recommended Practice |
|--------------|--------------|----------------------|
| **Emoji icons** (`🚨`, `🗑️`, `✏️`) | Platform fragmentation, screen-reader noise, amateur aesthetic | Use vector icons from `lucide-react` |
| **Arbitrary pixel values** (`p-[17px]`, `w-[342px]`) | Breaks design rhythm and responsiveness | Stick to standard Tailwind scale (`p-4`, `w-80`) |
| **Missing empty states** (Empty blank table) | Confuses users whether data failed to load or is actually empty | Render dedicated empty state with call to action |
| **Silent fetch errors** | User is stuck without knowing an error occurred | Display non-blocking error banner with retry option |
| **Disabled button without feedback** | User doesn't know why button cannot be clicked | Provide validation error messages or tooltip explanation |
| **Clickable `div` elements** | Breaks keyboard tab navigation, enter/space trigger | Use `<button onClick={...}>` |
