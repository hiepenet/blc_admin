import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { toast } from 'sonner';
import { IssueImageUploader } from './IssueImageUploader.jsx';
import { uploadIssueImagesApi } from '../api/issuesApi.js';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('../api/issuesApi.js', () => ({
  uploadIssueImagesApi: vi.fn(),
}));

function createMockFile(name, size, type) {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size, configurable: true });
  return file;
}

describe('IssueImageUploader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects files larger than 10MB with toast.error without calling uploadIssueImagesApi', async () => {
    const onChange = vi.fn();
    render(<IssueImageUploader value={[]} onChange={onChange} />);

    const input = screen.getByLabelText(/Tải ảnh minh chứng lên/i);
    const hugeFile = createMockFile('huge.png', 11 * 1024 * 1024, 'image/png');

    fireEvent.change(input, { target: { files: [hugeFile] } });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/vượt quá dung lượng tối đa 10MB/i));
    expect(uploadIssueImagesApi).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('rejects invalid MIME types (e.g. SVG / PDF) with toast.error without calling uploadIssueImagesApi', async () => {
    const onChange = vi.fn();
    render(<IssueImageUploader value={[]} onChange={onChange} />);

    const input = screen.getByLabelText(/Tải ảnh minh chứng lên/i);
    const svgFile = createMockFile('evil.svg', 1024, 'image/svg+xml');
    const pdfFile = createMockFile('doc.pdf', 1024, 'application/pdf');

    fireEvent.change(input, { target: { files: [svgFile, pdfFile] } });

    expect(toast.error).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/không hợp lệ/i));
    expect(uploadIssueImagesApi).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('rejects exceeding maximum 3 images slot limit with toast.error', async () => {
    const onChange = vi.fn();
    render(
      <IssueImageUploader
        value={['/api/v1/issues/uploads/a.png', '/api/v1/issues/uploads/b.png']}
        onChange={onChange}
      />
    );

    const input = screen.getByLabelText(/Tải ảnh minh chứng lên/i);
    const file1 = createMockFile('c.png', 1024, 'image/png');
    const file2 = createMockFile('d.png', 1024, 'image/png');

    fireEvent.change(input, { target: { files: [file1, file2] } });

    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/tối đa 1 ảnh/i));
    expect(uploadIssueImagesApi).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uploads valid image, appends URL via onChange, previews in Lightbox (ESC capture), and removes cleanly', async () => {
    uploadIssueImagesApi.mockResolvedValue(['/api/v1/issues/uploads/shot-1.png']);

    function ControlledUploader() {
      const [urls, setUrls] = React.useState([]);
      return <IssueImageUploader value={urls} onChange={setUrls} />;
    }

    render(<ControlledUploader />);

    expect(screen.getByText('0/3')).toBeInTheDocument();

    const input = screen.getByLabelText(/Tải ảnh minh chứng lên/i);
    const validPng = createMockFile('bug.png', 2048, 'image/png');
    fireEvent.change(input, { target: { files: [validPng] } });

    await waitFor(() => {
      expect(uploadIssueImagesApi).toHaveBeenCalledWith([validPng]);
      expect(screen.getByText('1/3')).toBeInTheDocument();
    });

    const previewImg = screen.getByAltText('Ảnh minh chứng 1');
    expect(previewImg).toHaveAttribute('src', '/api/v1/issues/uploads/shot-1.png');

    // Open Lightbox and ensure ESC closes Lightbox without propagating to parent modal listener
    const parentEscSpy = vi.fn();
    document.addEventListener('keydown', parentEscSpy);
    try {
      fireEvent.click(screen.getByRole('button', { name: /Xem phóng to ảnh minh chứng 1/i }));
      expect(screen.getByRole('dialog', { name: /Xem phóng to ảnh minh chứng 1/i })).toBeInTheDocument();
      expect(screen.getByText('Ảnh 1 / 1')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(
        screen.queryByRole('dialog', { name: /Xem phóng to ảnh minh chứng 1/i })
      ).not.toBeInTheDocument();
      expect(parentEscSpy).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener('keydown', parentEscSpy);
    }

    // Remove image
    fireEvent.click(screen.getByRole('button', { name: /Xóa ảnh minh chứng 1/i }));
    expect(screen.queryByAltText('Ảnh minh chứng 1')).not.toBeInTheDocument();
    expect(screen.getByText('0/3')).toBeInTheDocument();
  });

  it('renders muted empty text when disabled with no images, and zoom-only thumbnails when disabled with images', () => {
    const { rerender } = render(<IssueImageUploader value={[]} disabled />);
    expect(screen.getByText('Không có ảnh minh chứng')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tải ảnh minh chứng lên/i)).not.toBeInTheDocument();

    rerender(
      <IssueImageUploader
        value={['/api/v1/issues/uploads/evidence.webp']}
        disabled
      />
    );
    expect(screen.getByAltText('Ảnh minh chứng 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xóa ảnh minh chứng/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Tải ảnh minh chứng lên/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xem phóng to ảnh minh chứng 1/i }));
    expect(screen.getByRole('dialog', { name: /Xem phóng to ảnh minh chứng 1/i })).toBeInTheDocument();
  });
});
