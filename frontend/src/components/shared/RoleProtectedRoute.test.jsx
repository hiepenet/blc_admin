import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RoleProtectedRoute } from './RoleProtectedRoute.jsx';
import { useAuth } from '../../app/AuthContext.jsx';

vi.mock('../../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

function renderWithRouter(initialEntry = '/users', allowedRoles = ['BoD']) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/" element={<div>Dashboard Home</div>} />
        <Route element={<RoleProtectedRoute allowedRoles={allowedRoles} />}>
          <Route path="/users" element={<div>Users Management Secret Content</div>} />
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
});
