import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  X,
  ZoomIn,
  Loader2,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { uploadIssueImagesApi } from '../api/issuesApi.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);

const ACCEPT_ATTR = 'image/jpeg,image/png,image/gif,image/webp';

function isSafeImageUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('..')) return false;
  if (trimmed.startsWith('/api/v1/issues/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function IssueImageUploader({
  value = [],
  onChange,
  onUploadingChange,
  disabled = false,
  maxFiles = 3,
  maxSizeBytes = 10 * 1024 * 1024,
}) {
  const images = Array.isArray(value) ? value.filter(isSafeImageUrl) : [];
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const inputRef = useRef(null);

  const maxSizeMb = Math.round(maxSizeBytes / (1024 * 1024));
  const remainingSlots = Math.max(0, maxFiles - images.length);
  const canUploadMore = !disabled && remainingSlots > 0;

  useEffect(() => {
    if (lightboxIndex === null) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setLightboxIndex(null);
      } else if (event.key === 'ArrowLeft' && images.length > 1) {
        event.preventDefault();
        event.stopPropagation();
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length
        );
      } else if (event.key === 'ArrowRight' && images.length > 1) {
        event.preventDefault();
        event.stopPropagation();
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % images.length));
      }
    };

    // Capture phase so Escape closes Lightbox without closing parent modal
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [lightboxIndex, images.length]);

  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= images.length) {
      setLightboxIndex(images.length > 0 ? images.length - 1 : null);
    }
  }, [images.length, lightboxIndex]);

  const handleFiles = async (fileList) => {
    if (disabled || isUploading) return;
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    if (remainingSlots <= 0) {
      toast.error(`Chỉ được đính kèm tối đa ${maxFiles} ảnh minh chứng.`);
      return;
    }

    const validFiles = [];
    for (const file of incoming) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        toast.error(
          `Định dạng tệp "${file.name}" không hợp lệ. Chỉ chấp nhận ảnh JPG, PNG, GIF hoặc WebP.`
        );
        continue;
      }
      if (file.size <= 0) {
        toast.error(`Tệp "${file.name}" rỗng và không thể tải lên.`);
        continue;
      }
      if (file.size > maxSizeBytes) {
        toast.error(`Ảnh "${file.name}" vượt quá dung lượng tối đa ${maxSizeMb}MB.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) {
      return;
    }

    if (validFiles.length > remainingSlots) {
      toast.error(
        `Chỉ có thể tải thêm tối đa ${remainingSlots} ảnh (tối đa ${maxFiles} ảnh minh chứng).`
      );
      return;
    }

    setIsUploading(true);
    onUploadingChange?.(true);
    try {
      const uploadedUrls = await uploadIssueImagesApi(validFiles);
      const safeUrls = (Array.isArray(uploadedUrls) ? uploadedUrls : []).filter(isSafeImageUrl);
      if (safeUrls.length > 0) {
        onChange?.([...images, ...safeUrls].slice(0, maxFiles));
      }
    } catch (err) {
      toast.error(err.message || 'Không thể tải ảnh minh chứng lên. Vui lòng thử lại.');
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleInputChange = (event) => {
    handleFiles(event.target.files);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!canUploadMore || isUploading) return;
    setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (!canUploadMore || isUploading) return;
    handleFiles(event.dataTransfer?.files);
  };

  const handleRemoveImage = (event, indexToRemove) => {
    event.stopPropagation();
    if (disabled || isUploading) return;
    const nextImages = images.filter((_, idx) => idx !== indexToRemove);
    onChange?.(nextImages);
  };

  const handleTriggerFileInput = () => {
    if (!canUploadMore || isUploading) return;
    inputRef.current?.click();
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="block text-xs font-semibold text-slate-700">
          {`Ảnh minh chứng (Tối đa ${maxFiles} ảnh, mỗi ảnh < ${maxSizeMb}MB)`}
        </span>
        <span className="text-xs font-semibold text-slate-500 tabular-nums">
          {`${images.length}/${maxFiles}`}
        </span>
      </div>

      {/* Upload Dropzone */}
      {canUploadMore && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Nhấn hoặc kéo thả để tải ảnh lên"
          onClick={handleTriggerFileInput}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleTriggerFileInput();
            }
          }}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70'
              : 'border-slate-200 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/30'
          } ${isUploading ? 'opacity-70 pointer-events-none' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            disabled={!canUploadMore || isUploading}
            onChange={handleInputChange}
            aria-label="Tải ảnh minh chứng lên"
            className="hidden"
          />
          <div className="flex flex-col items-center gap-1.5">
            {isUploading ? (
              <>
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" aria-hidden="true" />
                <span className="text-xs font-semibold text-blue-700">Đang tải ảnh lên...</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-6 h-6 text-slate-400" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-700">
                  Nhấn hoặc kéo thả để tải ảnh lên
                </p>
                <p className="text-[11px] text-slate-400">
                  JPG, PNG, GIF, WebP · Tối đa {maxSizeMb}MB/ảnh
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Read-only Empty State */}
      {disabled && images.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 flex items-center justify-center gap-2 text-xs text-slate-400">
          <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Không có ảnh minh chứng</span>
        </div>
      )}

      {/* Thumbnail Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(idx)}
                aria-label={`Xem phóng to ảnh minh chứng ${idx + 1}`}
                className="block w-full h-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                <img
                  src={url}
                  alt={`Ảnh minh chứng ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                  <ZoomIn
                    className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow"
                    aria-hidden="true"
                  />
                </span>
              </button>

              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => handleRemoveImage(e, idx)}
                  disabled={isUploading}
                  aria-label={`Xóa ảnh minh chứng ${idx + 1}`}
                  title="Xóa ảnh"
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Overlay */}
      {lightboxIndex !== null && images[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem phóng to ảnh minh chứng ${lightboxIndex + 1}`}
          className="fixed inset-0 z-[80] bg-slate-900/85 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setLightboxIndex(null);
            }
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Đóng xem ảnh"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <X className="w-6 h-6" aria-hidden="true" />
          </button>

          {images.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setLightboxIndex((prev) => (prev - 1 + images.length) % images.length)
              }
              aria-label="Ảnh trước"
              className="absolute left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" aria-hidden="true" />
            </button>
          )}

          <div className="max-w-5xl max-h-[85vh] flex flex-col items-center gap-3">
            <img
              src={images[lightboxIndex]}
              alt={`Ảnh minh chứng phóng to ${lightboxIndex + 1}`}
              className="max-w-full max-h-[78vh] rounded-xl object-contain shadow-2xl bg-slate-950"
            />
            <span className="px-3 py-1 rounded-full bg-white/15 text-white text-xs font-medium tabular-nums">
              {`Ảnh ${lightboxIndex + 1} / ${images.length}`}
            </span>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              onClick={() => setLightboxIndex((prev) => (prev + 1) % images.length)}
              aria-label="Ảnh tiếp theo"
              className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default IssueImageUploader;
