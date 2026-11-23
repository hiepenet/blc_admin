import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'code',
  'pre',
  'a',
  'hr',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

const ALLOWED_ATTR = ['href', 'target', 'rel'];

const FORBID_TAGS = [
  'style',
  'script',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'textarea',
  'select',
  'button',
  'svg',
  'math',
  'xml',
  'meta',
  'link',
  'head',
  'title',
];

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);
const HTML_TAG_REGEX = /<\/?[a-z][a-z0-9:-]*(?:\s|\/|>|$)/i;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeLinkUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';

  // Remove ASCII control characters and surrounding whitespace
  const cleaned = rawUrl.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) return '';

  // Reject leading slashes, backslashes, protocol-relative URLs, and whitespace
  if (/^[\\/]/.test(cleaned) || /\\/.test(cleaned) || /\s/.test(cleaned)) {
    return '';
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned);
  const candidate = hasScheme ? cleaned : `https://${cleaned}`;

  try {
    const parsed = new URL(candidate);
    if (!SAFE_PROTOCOLS.has(parsed.protocol)) {
      return '';
    }
    if (parsed.protocol === 'mailto:') {
      return candidate;
    }
    if (!hasScheme && !parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

export function sanitizeRichTextHtml(html) {
  if (!html || typeof html !== 'string') return '';

  const preCleaned = html
    .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<xml[\s\S]*?<\/xml>/gi, '')
    .replace(/<o:p>\s*(?:&nbsp;|\u00a0)?\s*<\/o:p>/gi, '');

  const sanitizedBody = DOMPurify.sanitize(preCleaned, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    RETURN_DOM: true,
  });

  if (!sanitizedBody) return '';

  const anchors = sanitizedBody.querySelectorAll('a');
  anchors.forEach((anchor) => {
    const rawHref = anchor.getAttribute('href') || '';
    const safeHref = sanitizeLinkUrl(rawHref);
    if (safeHref) {
      anchor.setAttribute('href', safeHref);
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    } else {
      anchor.removeAttribute('href');
      anchor.removeAttribute('target');
      anchor.removeAttribute('rel');
    }
  });

  return sanitizedBody.innerHTML.trim();
}

export function normalizeDescriptionForEditor(raw) {
  if (!raw || typeof raw !== 'string') return '';
  if (raw.trim() === '') return '';

  if (HTML_TAG_REGEX.test(raw)) {
    return sanitizeRichTextHtml(raw);
  }

  const normalizedNewlines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const paragraphs = normalizedNewlines.split(/\n{2,}/);

  return paragraphs
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph).replace(/\n/g, '<br>');
      return `<p>${escaped}</p>`;
    })
    .join('');
}

export function isRichTextEmpty(html) {
  if (!html || typeof html !== 'string') return true;
  const plainText = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;|\u00a0|\u200b/gi, ' ')
    .trim();
  return plainText === '';
}
