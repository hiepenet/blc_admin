import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { WeeklyTaskChart } from './WeeklyTaskChart.jsx';

const MOCK_WEEKS = [
  { weekStart: '2026-10-19', weekEnd: '2026-10-25', label: '19/10 - 25/10', created: 30, completed: 16 },
  { weekStart: '2026-10-26', weekEnd: '2026-11-01', label: '26/10 - 01/11', created: 25, completed: 15 },
  { weekStart: '2026-11-02', weekEnd: '2026-11-08', label: '02/11 - 08/11', created: 24, completed: 20 },
  { weekStart: '2026-11-09', weekEnd: '2026-11-15', label: '09/11 - 15/11', created: 22, completed: 24 },
  { weekStart: '2026-11-16', weekEnd: '2026-11-22', label: '16/11 - 22/11', created: 17, completed: 24 },
];

describe('WeeklyTaskChart', () => {
  it('renders title, subtitle, legend, 5 week labels, and numeric bar labels', () => {
    render(<WeeklyTaskChart weeks={MOCK_WEEKS} />);

    expect(screen.getByRole('heading', { name: /Trạng thái công việc/i })).toBeInTheDocument();
    expect(screen.getByText(/Thống kê 5 tuần gần nhất/i)).toBeInTheDocument();
    expect(screen.getByText('Được tạo')).toBeInTheDocument();
    expect(screen.getByText('Hoàn thành')).toBeInTheDocument();

    for (const w of MOCK_WEEKS) {
      expect(screen.getByText(w.label)).toBeInTheDocument();
    }

    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getAllByText('16').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('25')).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
  });

  it('safely renders all-zero weeks without NaN attributes in SVG (Review Focus #5)', () => {
    const zeroWeeks = MOCK_WEEKS.map((w) => ({ ...w, created: 0, completed: 0 }));
    const { container } = render(<WeeklyTaskChart weeks={zeroWeeks} />);

    const svgHtml = container.innerHTML;
    expect(svgHtml).not.toContain('NaN');
    expect(svgHtml).not.toContain('Infinity');

    const rects = container.querySelectorAll('rect');
    expect(rects.length).toBeGreaterThan(0);
    rects.forEach((rect) => {
      const y = rect.getAttribute('y');
      const height = rect.getAttribute('height');
      if (y !== null) expect(Number.isNaN(Number(y))).toBe(false);
      if (height !== null) expect(Number.isNaN(Number(height))).toBe(false);
    });
  });

  it('shows accessible tooltip details on week group hover or focus', () => {
    render(<WeeklyTaskChart weeks={MOCK_WEEKS} />);

    const firstWeekGroup = screen.getByRole('group', { name: /Tuần 19\/10 - 25\/10/i });
    fireEvent.mouseEnter(firstWeekGroup);

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('19/10 - 25/10');
    expect(tooltip).toHaveTextContent('30');
    expect(tooltip).toHaveTextContent('16');

    fireEvent.mouseLeave(firstWeekGroup);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.focus(firstWeekGroup);
    expect(screen.getByRole('tooltip')).toHaveTextContent('19/10 - 25/10');
  });
});
