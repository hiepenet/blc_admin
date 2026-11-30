import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import React, { Suspense, lazy } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { MainLayout } from './MainLayout.jsx';
import { useAuth } from '../app/AuthContext.jsx';
import {
  preloadRouteByPath,
  preloadPermittedRoutes,
  routeImporters,
} from '../app/routePages.js';

vi.mock('../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../features/dashboard/api/dashboardApi.js', () => ({
  getDashboardNotificationsApi: vi.fn(() => Promise.resolve({ items: [], total: 0 })),
}));

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMockImporters() {
  return {
    dashboard: vi.fn(() => Promise.resolve({ default: () => null })),
    tasks: vi.fn(() => Promise.resolve({ default: () => null })),
    issues: vi.fn(() => Promise.resolve({ default: () => null })),
    offRequests: vi.fn(() => Promise.resolve({ default: () => null })),
    users: vi.fn(() => Promise.resolve({ default: () => null })),
    productivity: vi.fn(() => Promise.resolve({ default: () => null })),
    settings: vi.fn(() => Promise.resolve({ default: () => null })),
  };
}

describe('MainLayout route suspense boundary & preloading', () => {
  const defaultBodUser = {
    id: 'BLC-001',
    name: 'Thinh Nguyen',
    firstName: 'Thinh',
    role: 'BoD',
    dept: 'BoD',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: defaultBodUser,
      logout: vi.fn(),
      isAuthenticated: true,
      isLoading: false,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps sidebar and header mounted with an in-content <main> loader on initial lazy route load, and avoids shell teardown or spinner flash during startTransition navigation', async () => {
    // 1. Direct deep-link mount to a pending lazy route shows shell immediately + in-content loader inside <main>
    const deepLinkTasks = createDeferred();
    const DeepLinkLazyTasks = lazy(() => deepLinkTasks.promise);

    const deepLinkRender = render(
      <MemoryRouter
        initialEntries={['/tasks']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Suspense fallback={<div>OUTER_APP_FALLBACK</div>}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/tasks" element={<DeepLinkLazyTasks />} />
            </Route>
          </Routes>
        </Suspense>
      </MemoryRouter>
    );

    expect(screen.queryByText('OUTER_APP_FALLBACK')).not.toBeInTheDocument();
    expect(screen.getByText('BLC Admin')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống BLC')).toBeInTheDocument();

    const deepLinkAside = deepLinkRender.container.querySelector('aside');
    const deepLinkHeader = deepLinkRender.container.querySelector('header');
    const deepLinkMain = deepLinkRender.container.querySelector('main');
    expect(within(deepLinkMain).getByRole('status')).toHaveTextContent('Đang tải trang...');

    await act(async () => {
      deepLinkTasks.resolve({
        default: function DeepLinkTasksLoaded() {
          return <div>Deep Link Tasks Content</div>;
        },
      });
      await deepLinkTasks.promise;
    });

    expect(await within(deepLinkMain).findByText('Deep Link Tasks Content')).toBeInTheDocument();
    expect(within(deepLinkMain).queryByText('Đang tải trang...')).not.toBeInTheDocument();
    expect(deepLinkRender.container.querySelector('aside')).toBe(deepLinkAside);
    expect(deepLinkRender.container.querySelector('header')).toBe(deepLinkHeader);
    deepLinkRender.unmount();

    // 2. Navigating from an active route to a pending lazy route under v7_startTransition keeps shell & prevents flicker
    const deferredTasks = createDeferred();
    const LazyTasksPage = lazy(() => deferredTasks.promise);

    let mountCount = 0;
    function ShellSentinel() {
      React.useEffect(() => {
        mountCount += 1;
      }, []);
      return <span data-testid="shell-sentinel" />;
    }

    const { container } = render(
      <MemoryRouter
        initialEntries={['/']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Suspense fallback={<div>OUTER_APP_FALLBACK</div>}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route
                path="/"
                element={
                  <div>
                    <ShellSentinel />
                    <span>Dashboard Active Content</span>
                  </div>
                }
              />
              <Route path="/tasks" element={<LazyTasksPage />} />
            </Route>
          </Routes>
        </Suspense>
      </MemoryRouter>
    );

    expect(screen.getByText('Dashboard Active Content')).toBeInTheDocument();
    expect(screen.getByText('BLC Admin')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống BLC')).toBeInTheDocument();
    expect(mountCount).toBe(1);

    const asideBefore = container.querySelector('aside');
    const headerBefore = container.querySelector('header');
    expect(asideBefore).not.toBeNull();
    expect(headerBefore).not.toBeNull();

    // Navigate to /tasks whose lazy chunk is still pending
    fireEvent.click(screen.getByRole('link', { name: /Danh sách công việc/i }));

    // Outer app fallback must NOT replace the layout shell, and startTransition keeps previous content steady without spinner flash
    expect(screen.queryByText('OUTER_APP_FALLBACK')).not.toBeInTheDocument();
    expect(screen.queryByText('Đang tải trang...')).not.toBeInTheDocument();

    // Sidebar and header must remain mounted continuously with identical DOM nodes
    expect(screen.getByText('BLC Admin')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống BLC')).toBeInTheDocument();
    expect(container.querySelector('aside')).toBe(asideBefore);
    expect(container.querySelector('header')).toBe(headerBefore);

    // Resolve the lazy chunk and verify route content renders inside the same shell
    await act(async () => {
      deferredTasks.resolve({
        default: function TasksLoaded() {
          return <div>Tasks Loaded Content</div>;
        },
      });
      await deferredTasks.promise;
    });

    const mainAfter = container.querySelector('main');
    expect(await within(mainAfter).findByText('Tasks Loaded Content')).toBeInTheDocument();
    expect(within(mainAfter).queryByText('Đang tải trang...')).not.toBeInTheDocument();
    expect(container.querySelector('aside')).toBe(asideBefore);
    expect(container.querySelector('header')).toBe(headerBefore);
    expect(mountCount).toBe(1);
  });

  it('preloads only permitted routes by role/userId, deduplicates repeated preloads, and preloads on sidebar NavLink hover/focus', async () => {
    // 1. Dev user must NOT preload /users or /productivity (even if id happens to be BLC-001)
    const devImporters = createMockImporters();
    await preloadPermittedRoutes({ id: 'BLC-002', role: 'Dev' }, devImporters);
    expect(devImporters.dashboard).toHaveBeenCalledTimes(1);
    expect(devImporters.tasks).toHaveBeenCalledTimes(1);
    expect(devImporters.issues).toHaveBeenCalledTimes(1);
    expect(devImporters.offRequests).toHaveBeenCalledTimes(1);
    expect(devImporters.settings).toHaveBeenCalledTimes(1);
    expect(devImporters.users).not.toHaveBeenCalled();
    expect(devImporters.productivity).not.toHaveBeenCalled();

    const spoofedDevImporters = createMockImporters();
    await preloadPermittedRoutes({ id: 'BLC-001', role: 'Dev' }, spoofedDevImporters);
    expect(spoofedDevImporters.users).not.toHaveBeenCalled();
    expect(spoofedDevImporters.productivity).not.toHaveBeenCalled();

    // 2. Non-BLC-001 BoD (BLC-002) preloads /users but NOT /productivity
    const otherBodImporters = createMockImporters();
    await preloadPermittedRoutes({ id: 'BLC-002', role: 'BoD' }, otherBodImporters);
    expect(otherBodImporters.dashboard).toHaveBeenCalledTimes(1);
    expect(otherBodImporters.tasks).toHaveBeenCalledTimes(1);
    expect(otherBodImporters.issues).toHaveBeenCalledTimes(1);
    expect(otherBodImporters.offRequests).toHaveBeenCalledTimes(1);
    expect(otherBodImporters.settings).toHaveBeenCalledTimes(1);
    expect(otherBodImporters.users).toHaveBeenCalledTimes(1);
    expect(otherBodImporters.productivity).not.toHaveBeenCalled();

    // 3. Top workload BoD (BLC-001) preloads ALL permitted pages including /users and /productivity
    const topBodImporters = createMockImporters();
    await preloadPermittedRoutes({ id: 'BLC-001', role: 'BoD' }, topBodImporters);
    expect(topBodImporters.dashboard).toHaveBeenCalledTimes(1);
    expect(topBodImporters.tasks).toHaveBeenCalledTimes(1);
    expect(topBodImporters.issues).toHaveBeenCalledTimes(1);
    expect(topBodImporters.offRequests).toHaveBeenCalledTimes(1);
    expect(topBodImporters.settings).toHaveBeenCalledTimes(1);
    expect(topBodImporters.users).toHaveBeenCalledTimes(1);
    expect(topBodImporters.productivity).toHaveBeenCalledTimes(1);

    // 4. Repeated preloads via preloadRouteByPath & preloadPermittedRoutes are deduplicated
    await preloadRouteByPath('/tasks', topBodImporters);
    await preloadRouteByPath('/tasks?tab=pending', topBodImporters);
    await preloadPermittedRoutes({ id: 'BLC-001', role: 'BoD' }, topBodImporters);
    expect(topBodImporters.tasks).toHaveBeenCalledTimes(1);
    expect(topBodImporters.users).toHaveBeenCalledTimes(1);
    expect(topBodImporters.productivity).toHaveBeenCalledTimes(1);

    // 5. Rejected preload promises are swallowed safely without throwing
    const failingImporters = createMockImporters();
    failingImporters.issues = vi.fn(() => Promise.reject(new Error('Chunk fetch failed')));
    await expect(preloadRouteByPath('/issues', failingImporters)).resolves.toBeUndefined();
    expect(failingImporters.issues).toHaveBeenCalledTimes(1);

    // 6. Sidebar NavLink onMouseEnter / onFocus triggers preloadRouteByPath for that route
    const spies = {
      dashboard: vi.spyOn(routeImporters, 'dashboard').mockResolvedValue({}),
      tasks: vi.spyOn(routeImporters, 'tasks').mockResolvedValue({}),
      issues: vi.spyOn(routeImporters, 'issues').mockResolvedValue({}),
      offRequests: vi.spyOn(routeImporters, 'offRequests').mockResolvedValue({}),
      users: vi.spyOn(routeImporters, 'users').mockResolvedValue({}),
      productivity: vi.spyOn(routeImporters, 'productivity').mockResolvedValue({}),
      settings: vi.spyOn(routeImporters, 'settings').mockResolvedValue({}),
    };

    render(
      <MemoryRouter
        initialEntries={['/']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<div>Home</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const nav = screen.getByRole('navigation', { name: /Điều hướng chính/i });
    fireEvent.mouseEnter(within(nav).getByRole('link', { name: /^Dashboard$/i }));
    fireEvent.mouseEnter(within(nav).getByRole('link', { name: /Danh sách công việc/i }));
    fireEvent.mouseEnter(within(nav).getByRole('link', { name: /Danh sách công việc/i }));
    fireEvent.mouseEnter(within(nav).getByRole('link', { name: /^Nhân viên$/i }));

    fireEvent.focus(within(nav).getByRole('link', { name: /Báo cáo lỗi & Sự cố/i }));
    fireEvent.focus(within(nav).getByRole('link', { name: /^Năng suất$/i }));
    fireEvent.focus(within(nav).getByRole('link', { name: /Yêu cầu - Đề nghị/i }));
    fireEvent.focus(within(nav).getByRole('link', { name: /^Cài đặt$/i }));

    expect(spies.dashboard).toHaveBeenCalledTimes(1);
    expect(spies.tasks).toHaveBeenCalledTimes(1);
    expect(spies.users).toHaveBeenCalledTimes(1);
    expect(spies.issues).toHaveBeenCalledTimes(1);
    expect(spies.productivity).toHaveBeenCalledTimes(1);
    expect(spies.offRequests).toHaveBeenCalledTimes(1);
    expect(spies.settings).toHaveBeenCalledTimes(1);
  });

  it('keeps explicit desktop stacking order with sidebar (md:z-10) below header (z-20)', () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={['/']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<div>Home</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const aside = container.querySelector('aside');
    const header = container.querySelector('header');
    expect(aside.className).toContain('md:z-10');
    expect(header.className).toContain('z-20');
  });
});
