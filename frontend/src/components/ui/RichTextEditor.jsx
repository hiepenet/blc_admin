import React, { useState, useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Heading2,
  Heading3,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Quote,
  Link2,
  RemoveFormatting,
  Undo2,
  Redo2,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import {
  sanitizeRichTextHtml,
  normalizeDescriptionForEditor,
  isRichTextEmpty,
  sanitizeLinkUrl,
} from '../../utils/richText.js';

function ToolbarButton({ onClick, active = false, disabled = false, label, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={title || label}
      className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
        active
          ? 'bg-blue-100 text-blue-700'
          : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
      }`}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  id,
  value = '',
  onChange,
  placeholder = 'Mô tả chi tiết yêu cầu, có thể dán trực tiếp từ Word...',
  disabled = false,
  error = false,
  minHeightClass = 'min-h-[300px]',
  ariaLabel = 'Mô tả công việc',
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLinkBarOpen, setIsLinkBarOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkError, setLinkError] = useState('');

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const initialHtml = normalizeDescriptionForEditor(value);
  const lastEmittedRef = useRef(isRichTextEmpty(initialHtml) ? '' : initialHtml);
  const linkInputRef = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        isAllowedUri: (url) => Boolean(sanitizeLinkUrl(url)),
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: initialHtml,
    editable: !disabled,
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': ariaLabel,
        class: `task-rte-content flex-1 h-full focus:outline-none px-4 py-3 text-sm text-slate-800 ${minHeightClass}`,
      },
      transformPastedHTML(html) {
        return sanitizeRichTextHtml(html);
      },
    },
    onUpdate({ editor: activeEditor }) {
      const rawHtml = activeEditor.getHTML();
      const nextValue = isRichTextEmpty(rawHtml) ? '' : sanitizeRichTextHtml(rawHtml);
      if (nextValue !== lastEmittedRef.current) {
        lastEmittedRef.current = nextValue;
        onChangeRef.current?.(nextValue);
      }
    },
  });

  // Sync editable state
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  // Sync external value changes (e.g., modal reset on create or task loaded on edit)
  useEffect(() => {
    if (!editor) return;

    const normalizedExternal = normalizeDescriptionForEditor(value);
    const comparableExternal = isRichTextEmpty(normalizedExternal) ? '' : normalizedExternal;

    if (comparableExternal === lastEmittedRef.current) {
      return;
    }

    const currentHtml = editor.getHTML();
    const comparableCurrent = isRichTextEmpty(currentHtml)
      ? ''
      : sanitizeRichTextHtml(currentHtml);

    if (comparableExternal === comparableCurrent) {
      lastEmittedRef.current = comparableExternal;
      return;
    }

    lastEmittedRef.current = comparableExternal;
    editor.commands.setContent(comparableExternal || '', false);
  }, [editor, value]);

  // Focus link URL input when link bar opens
  useEffect(() => {
    if (isLinkBarOpen && linkInputRef.current) {
      linkInputRef.current.focus();
    }
  }, [isLinkBarOpen]);

  // Capture-phase Escape handler: collapses link bar or fullscreen overlay WITHOUT closing parent modal
  useEffect(() => {
    if (!isExpanded && !isLinkBarOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (isLinkBarOpen) {
          setIsLinkBarOpen(false);
          setLinkError('');
        } else if (isExpanded) {
          setIsExpanded(false);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isExpanded, isLinkBarOpen]);

  const handleOpenLinkBar = () => {
    if (!editor || disabled) return;
    if (isLinkBarOpen) {
      setIsLinkBarOpen(false);
      setLinkError('');
      return;
    }
    const existingHref = editor.getAttributes('link')?.href || '';
    setLinkUrlInput(existingHref);
    setLinkError('');
    setIsLinkBarOpen(true);
  };

  const handleApplyLink = () => {
    if (!editor || disabled) return;
    const trimmed = linkUrlInput.trim();

    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setIsLinkBarOpen(false);
      setLinkError('');
      return;
    }

    const safeHref = sanitizeLinkUrl(trimmed);
    if (!safeHref) {
      setLinkError('URL không hợp lệ. Chỉ chấp nhận liên kết https://, http:// hoặc mailto:.');
      return;
    }

    const { from, to } = editor.state.selection;
    if (from === to && !editor.isActive('link')) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: safeHref,
          marks: [
            {
              type: 'link',
              attrs: {
                href: safeHref,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
            },
          ],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({
          href: safeHref,
          target: '_blank',
          rel: 'noopener noreferrer',
        })
        .run();
    }

    setIsLinkBarOpen(false);
    setLinkError('');
  };

  const handleRemoveLink = () => {
    if (!editor || disabled) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkUrlInput('');
    setLinkError('');
    setIsLinkBarOpen(false);
  };

  const containerClass = isExpanded
    ? 'fixed inset-4 z-[60] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden'
    : `flex-1 rounded-xl border transition-all overflow-hidden flex flex-col ${
        disabled
          ? 'bg-slate-100 border-slate-200'
          : error
            ? 'bg-white border-red-300 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-500/20'
            : 'bg-slate-50/50 focus-within:bg-white border-slate-200 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20'
      }`;

  return (
    <>
      {isExpanded && (
        <div
          className="fixed inset-0 z-[55] bg-slate-900/45 backdrop-blur-[1px]"
          onMouseDown={() => setIsExpanded(false)}
          aria-hidden="true"
        />
      )}

      <div data-testid="rich-text-editor-container" className={containerClass}>
        {/* Toolbar */}
        <div
          role="toolbar"
          aria-label="Thanh công cụ định dạng mô tả"
          className="flex flex-wrap items-center gap-1 px-2.5 py-2 border-b border-slate-200 bg-slate-50 shrink-0"
        >
          <ToolbarButton
            label="Tiêu đề lớn (H2)"
            active={Boolean(editor?.isActive('heading', { level: 2 }))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Tiêu đề nhỏ (H3)"
            active={Boolean(editor?.isActive('heading', { level: 3 }))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            <Heading3 className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <span className="w-px h-4 bg-slate-200 mx-0.5" aria-hidden="true" />

          <ToolbarButton
            label="In đậm"
            active={Boolean(editor?.isActive('bold'))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="In nghiêng"
            active={Boolean(editor?.isActive('italic'))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Gạch chân"
            active={Boolean(editor?.isActive('underline'))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <span className="w-px h-4 bg-slate-200 mx-0.5" aria-hidden="true" />

          <ToolbarButton
            label="Danh sách chấm tròn"
            active={Boolean(editor?.isActive('bulletList'))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Danh sách đánh số"
            active={Boolean(editor?.isActive('orderedList'))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Trích dẫn"
            active={Boolean(editor?.isActive('blockquote'))}
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Chèn hoặc sửa liên kết"
            active={Boolean(editor?.isActive('link')) || isLinkBarOpen}
            disabled={disabled || !editor}
            onClick={handleOpenLinkBar}
          >
            <Link2 className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <span className="w-px h-4 bg-slate-200 mx-0.5" aria-hidden="true" />

          <ToolbarButton
            label="Xóa định dạng"
            disabled={disabled || !editor}
            onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          >
            <RemoveFormatting className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Hoàn tác"
            disabled={disabled || !editor || !editor.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Làm lại"
            disabled={disabled || !editor || !editor.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 className="w-4 h-4" aria-hidden="true" />
          </ToolbarButton>

          {/* Expand / Collapse button on the right */}
          <div className="ml-auto flex items-center">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={isExpanded ? 'Thu nhỏ' : 'Phóng to'}
              title={isExpanded ? 'Thu nhỏ (Esc)' : 'Phóng to toàn màn hình'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                isExpanded
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'text-slate-600 bg-white border border-slate-200 hover:text-blue-600 hover:border-blue-300'
              }`}
            >
              {isExpanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thu nhỏ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Phóng to</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Link Bar */}
        {isLinkBarOpen && (
          <div className="px-3 py-2 bg-blue-50/70 border-b border-blue-100 space-y-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={linkInputRef}
                type="url"
                value={linkUrlInput}
                onChange={(e) => {
                  setLinkUrlInput(e.target.value);
                  if (linkError) setLinkError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyLink();
                  }
                }}
                placeholder="https://example.com"
                aria-label="Địa chỉ liên kết"
                className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleApplyLink}
                aria-label="Áp dụng liên kết"
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Áp dụng
              </button>
              {editor?.isActive('link') && (
                <button
                  type="button"
                  onClick={handleRemoveLink}
                  aria-label="Gỡ liên kết"
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Gỡ link
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsLinkBarOpen(false);
                  setLinkError('');
                }}
                aria-label="Đóng thanh liên kết"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {linkError && (
              <p role="alert" className="text-xs text-red-600 font-medium">
                {linkError}
              </p>
            )}
          </div>
        )}

        {/* Editor Scrollable Content Area */}
        <div
          className={
            isExpanded
              ? 'flex-1 overflow-y-auto bg-white cursor-text flex flex-col'
              : 'flex-1 min-h-0 max-h-[520px] overflow-y-auto cursor-text flex flex-col'
          }
          onClick={(e) => {
            if (e.target === e.currentTarget && editor && !disabled) {
              editor.commands.focus('end');
            }
          }}
        >
          <EditorContent editor={editor} className="flex-1 flex flex-col" />
        </div>

        {isExpanded && (
          <div className="px-4 py-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500 shrink-0">
            <span>Hỗ trợ dán trực tiếp từ Microsoft Word / Google Docs</span>
            <span>Nhấn Esc hoặc &quot;Thu nhỏ&quot; để quay lại biểu mẫu</span>
          </div>
        )}
      </div>
    </>
  );
}

export default RichTextEditor;
