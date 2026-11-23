import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import React from 'react';
import { RichTextEditor } from './RichTextEditor.jsx';

describe('RichTextEditor', () => {
  it('renders toolbar actions, legacy plain text description, and rich HTML safely', async () => {
    const { rerender } = render(
      <RichTextEditor
        id="task-description"
        value={'Dòng 1\nDòng 2'}
        onChange={vi.fn()}
        ariaLabel="Mô tả công việc"
      />
    );

    const textbox = screen.getByRole('textbox', { name: /Mô tả công việc/i });
    expect(textbox).toBeInTheDocument();
    expect(textbox).toHaveAttribute('id', 'task-description');
    expect(textbox.textContent).toContain('Dòng 1');
    expect(textbox.textContent).toContain('Dòng 2');

    // Verify essential formatting toolbar buttons exist
    expect(screen.getByRole('button', { name: /Tiêu đề lớn/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In đậm/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In nghiêng/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gạch chân/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Danh sách chấm tròn/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Danh sách đánh số/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Phóng to/i })).toBeInTheDocument();

    // Update external value with dirty Word/XSS HTML -> sanitized cleanly
    rerender(
      <RichTextEditor
        id="task-description"
        value={'<p class="MsoNormal"><strong>Báo cáo</strong><script>alert(1)</script></p>'}
        onChange={vi.fn()}
        ariaLabel="Mô tả công việc"
      />
    );

    await waitFor(() => {
      expect(textbox.innerHTML).toContain('<strong>Báo cáo</strong>');
      expect(textbox.innerHTML).not.toContain('<script');
      expect(textbox.innerHTML).not.toContain('MsoNormal');
    });
  });

  it('toggles fullscreen expand/collapse and handles Escape without propagating to parent modal', async () => {
    const parentEscapeSpy = vi.fn();
    document.addEventListener('keydown', parentEscapeSpy);

    try {
      render(
        <RichTextEditor
          id="task-description"
          value="<p>Nội dung dài</p>"
          onChange={vi.fn()}
        />
      );

      const expandBtn = screen.getByRole('button', { name: /Phóng to/i });
      fireEvent.click(expandBtn);

      const collapseBtn = screen.getByRole('button', { name: /Thu nhỏ/i });
      expect(collapseBtn).toBeInTheDocument();

      const wrapper = screen.getByTestId('rich-text-editor-container');
      expect(wrapper.className).toContain('fixed');
      expect(wrapper.className).toContain('inset-4');

      // Press Escape while expanded -> collapses editor and prevents default for parent modal
      const escEvent = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.dispatchEvent(escEvent);
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Phóng to/i })).toBeInTheDocument();
      });
      expect(escEvent.defaultPrevented).toBe(true);
      expect(parentEscapeSpy).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener('keydown', parentEscapeSpy);
    }
  });

  it('rejects javascript: URLs in the link bar and accepts https:// URLs', async () => {
    const onChange = vi.fn();
    render(
      <RichTextEditor
        id="task-description"
        value="<p>Xem tài liệu</p>"
        onChange={onChange}
        ariaLabel="Mô tả công việc"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Chèn hoặc sửa liên kết/i }));

    const urlInput = screen.getByLabelText(/Địa chỉ liên kết/i);
    fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng liên kết/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/URL không hợp lệ/i);
    const textbox = screen.getByRole('textbox', { name: /Mô tả công việc/i });
    expect(textbox.innerHTML).not.toContain('javascript:');

    // Valid https:// URL is accepted and emits safe anchor attributes
    fireEvent.change(urlInput, { target: { value: 'https://blc.vn/guide' } });
    fireEvent.click(screen.getByRole('button', { name: /Áp dụng liên kết/i }));

    await waitFor(() => {
      expect(textbox.innerHTML).toContain('href="https://blc.vn/guide"');
      expect(textbox.innerHTML).toContain('rel="noopener noreferrer"');
    });
  });
});
