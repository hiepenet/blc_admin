import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import App from './App';

describe('App Component', () => {
  it('renders the BLC Admin Dashboard heading', () => {
    render(<App />);
    const heading = screen.getByRole('heading', { level: 1, name: /BLC Admin Dashboard/i });
    expect(heading).toBeInTheDocument();
  });

  it('renders navigation links and operational status', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: /Dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Users/i })).toBeInTheDocument();
    expect(screen.getByText('Operational')).toBeInTheDocument();
    expect(screen.getByText('Platform Environment')).toBeInTheDocument();
  });
});
