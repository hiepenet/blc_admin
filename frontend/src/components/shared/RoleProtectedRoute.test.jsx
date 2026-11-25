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
  allowedUserIds = []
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
              allowedUserIds={allowedUserIds}
            />
          }
        >
          <Route path="/users" element={<div>Users Management Secret Content</div>} />
          <Route path="/productivity" element={<div>Productivity Leaderboard Content</div>} />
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
});
