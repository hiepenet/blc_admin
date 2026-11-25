import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RoleProtectedRoute } from './RoleProtectedRoute.jsx';
import { useAuth } from '../../app/AuthContext.jsx';

vi.mock('../../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

function renderWithRouter(
  initialEntry = '/users',
  allowedRoles = ['BoD'],
  allowedUserIds = [],
  allowedDepts = [],
  requireAllConditions = false
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/" element={<div>Dashboard Home</div>} />
        <Route
          element={
            <RoleProtectedRoute
              allowedRoles={allowedRoles}
              allowedDepts={allowedDepts}
              allowedUserIds={allowedUserIds}
              requireAllConditions={requireAllConditions}
            />
          }
        >
          <Route path="/users" element={<div>Users Management Secret Content</div>} />
          <Route path="/productivity" element={<div>Productivity Leaderboard Content</div>} />
          <Route path="/customers" element={<div>Customers Management Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('RoleProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state when auth is loading', () => {
    useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: true,
    });

    renderWithRouter();

    expect(screen.getByRole('status', { name: /Đang kiểm tra quyền truy cập/i })).toBeInTheDocument();
    expect(screen.queryByText('Users Management Secret Content')).not.toBeInTheDocument();
  });

  it('redirects to /login when user is not authenticated', () => {
    useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });

    renderWithRouter();

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Users Management Secret Content')).not.toBeInTheDocument();
  });

  it('renders 403 Forbidden card with back link when user role is not allowed', () => {
    useAuth.mockReturnValue({
      user: { id: 'BLC-002', name: 'Duc Dev', role: 'Dev' },
      isAuthenticated: true,
      isLoading: false,
    });

    renderWithRouter();

    expect(screen.queryByText('Users Management Secret Content')).not.toBeInTheDocument();
    expect(screen.getByText(/403/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Không có quyền truy cập/i })).toBeInTheDocument();
    const backLink = screen.getByRole('link', { name: /Quay về Dashboard/i });
    expect(backLink).toHaveAttribute('href', '/');
  });

  it('renders child route Outlet when user role is allowed', () => {
    useAuth.mockReturnValue({
      user: { id: 'BLC-001', name: 'Thinh BoD', role: 'BoD' },
      isAuthenticated: true,
      isLoading: false,
    });

    renderWithRouter();

    expect(screen.getByText('Users Management Secret Content')).toBeInTheDocument();
    expect(screen.queryByText(/Không có quyền truy cập/i)).not.toBeInTheDocument();
  });

  it('permits user when both allowedRoles and allowedUserIds match (BLC-001 BoD)', () => {
    useAuth.mockReturnValue({
      user: { id: 'BLC-001', name: 'Thinh BoD', role: 'BoD' },
      isAuthenticated: true,
      isLoading: false,
    });

    renderWithRouter('/productivity', ['BoD'], ['BLC-001']);

    expect(screen.getByText('Productivity Leaderboard Content')).toBeInTheDocument();
    expect(screen.queryByText(/Không có quyền truy cập/i)).not.toBeInTheDocument();
  });

  it('blocks other BoD accounts (BLC-009 and BLC_001) and Dev accounts when allowedUserIds is restricted to BLC-001', () => {
    const blockedUsers = [
      { id: 'BLC-009', name: 'Other BoD', role: 'BoD' },
      { id: 'BLC_001', name: 'Spoofed ID BoD', role: 'BoD' },
      { id: 'BLC-001', name: 'Role Mismatch Dev', role: 'Dev' },
    ];

    for (const candidate of blockedUsers) {
      useAuth.mockReturnValue({
        user: candidate,
        isAuthenticated: true,
        isLoading: false,
      });

      const { unmount } = renderWithRouter('/productivity', ['BoD'], ['BLC-001']);

      expect(screen.queryByText('Productivity Leaderboard Content')).not.toBeInTheDocument();
      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Không có quyền truy cập/i })).toBeInTheDocument();
      unmount();
    }
  });

  it('permits BoD, Finance (Kế toán), role Sale, and dept Sale/Finance when allowedRoles=["BoD","Sale","Finance"] and allowedDepts=["Sale","Finance"], while blocking Dev in IT', () => {
    const allowedUsers = [
      { id: 'BLC-001', name: 'Thinh BoD', role: 'BoD', dept: 'BoD' },
      { id: 'BLC-006', name: 'Mai Finance', role: 'Finance', dept: 'Finance' },
      { id: 'BLC-007', name: 'Staff In Finance Dept', role: 'Staff', dept: 'Finance' },
      { id: 'BLC-003', name: 'Linh Sale', role: 'Sale', dept: 'Sale' },
      { id: 'BLC-010', name: 'Staff In Sale Dept', role: 'Staff', dept: 'Sale' },
    ];

    for (const candidate of allowedUsers) {
      useAuth.mockReturnValue({
        user: candidate,
        isAuthenticated: true,
        isLoading: false,
      });

      const { unmount } = renderWithRouter(
        '/customers',
        ['BoD', 'Sale', 'Finance'],
        [],
        ['Sale', 'Finance']
      );
      expect(screen.getByText('Customers Management Content')).toBeInTheDocument();
      expect(screen.queryByText(/Không có quyền truy cập/i)).not.toBeInTheDocument();
      unmount();
    }

    useAuth.mockReturnValue({
      user: { id: 'BLC-002', name: 'Duc Dev', role: 'Dev', dept: 'IT' },
      isAuthenticated: true,
      isLoading: false,
    });

    renderWithRouter('/customers', ['BoD', 'Sale', 'Finance'], [], ['Sale', 'Finance']);
    expect(screen.queryByText('Customers Management Content')).not.toBeInTheDocument();
    expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
  });

  describe('requireAllConditions=true (AND mode — dùng cho /productivity)', () => {
    it('cho phép khi role=BoD VÀ id=BLC-001', () => {
      useAuth.mockReturnValue({
        user: { id: 'BLC-001', name: 'Thinh BoD', role: 'BoD' },
        isAuthenticated: true,
        isLoading: false,
      });

      renderWithRouter('/productivity', ['BoD'], ['BLC-001'], [], true);

      expect(screen.getByText('Productivity Leaderboard Content')).toBeInTheDocument();
      expect(screen.queryByText(/Không có quyền truy cập/i)).not.toBeInTheDocument();
    });

    it('chặn khi role=BoD nhưng id khác BLC-001', () => {
      useAuth.mockReturnValue({
        user: { id: 'BLC-002', name: 'Other BoD', role: 'BoD' },
        isAuthenticated: true,
        isLoading: false,
      });

      renderWithRouter('/productivity', ['BoD'], ['BLC-001'], [], true);

      expect(screen.queryByText('Productivity Leaderboard Content')).not.toBeInTheDocument();
      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
    });

    it('chặn khi id=BLC-001 nhưng role không phải BoD', () => {
      useAuth.mockReturnValue({
        user: { id: 'BLC-001', name: 'Role Mismatch', role: 'Dev' },
        isAuthenticated: true,
        isLoading: false,
      });

      renderWithRouter('/productivity', ['BoD'], ['BLC-001'], [], true);

      expect(screen.queryByText('Productivity Leaderboard Content')).not.toBeInTheDocument();
      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
    });

    it('chặn khi id giả mạo có dạng tương tự (BLC_001, blc-001)', () => {
      const spoofedUsers = [
        { id: 'BLC_001', role: 'BoD' },   // underscore thay dấu gạch ngang
        { id: 'blc-001', role: 'BoD' },   // chữ thường
        { id: 'BLC-0001', role: 'BoD' },  // thêm số 0
        { id: 'BLC-01', role: 'BoD' },    // thiếu số 0
      ];

      for (const candidate of spoofedUsers) {
        useAuth.mockReturnValue({ user: candidate, isAuthenticated: true, isLoading: false });
        const { unmount } = renderWithRouter('/productivity', ['BoD'], ['BLC-001'], [], true);
        expect(screen.queryByText('Productivity Leaderboard Content')).not.toBeInTheDocument();
        expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
        unmount();
      }
    });
  });
});
