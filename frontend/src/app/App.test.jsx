import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import App from './App';

describe('App Routing & Authentication Gate', () => {
  it('redirects unauthenticated users to the LoginPage by default', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /BLC Admin Portal/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email tài khoản/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Nhập mật khẩu/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đăng nhập/i })).toBeInTheDocument();
  });
});
