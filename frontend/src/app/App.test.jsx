import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import App from './App';

describe('App Routing & Authentication Gate', () => {
  it('redirects unauthenticated users to the LoginPage without React Router future-flag warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<App />);
      expect(screen.getByRole('heading', { name: /BLC Admin Portal/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Email tài khoản/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Nhập mật khẩu/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Đăng nhập/i })).toBeInTheDocument();

      const routerWarnings = warnSpy.mock.calls
        .flat()
        .filter((msg) => typeof msg === 'string' && msg.includes('React Router Future Flag Warning'));
      expect(routerWarnings).toHaveLength(0);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
