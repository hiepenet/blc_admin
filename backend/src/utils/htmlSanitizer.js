import sanitizeHtml from 'sanitize-html';

const HTML_TAG_REGEX = /<\/?[a-z][a-z0-9:-]*(?:\s|\/|>|$)/i;

const RICH_DESCRIPTION_SANITIZE_OPTIONS = {
  allowedTags: [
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
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (tagName, attribs) => {
      const href = typeof attribs.href === 'string' ? attribs.href.trim() : '';
      const isSafeAbsoluteHref = /^(?:https?:\/\/|mailto:)/i.test(href);
      if (!isSafeAbsoluteHref) {
        return { tagName: 'a', attribs: {} };
      }
      return {
        tagName: 'a',
        attribs: {
          href,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      };
    },
  },
};

export function sanitizeRichDescription(raw) {
  if (raw === null || raw === undefined || typeof raw !== 'string') {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  if (!HTML_TAG_REGEX.test(trimmed)) {
    return trimmed;
  }

  const sanitized = sanitizeHtml(trimmed, RICH_DESCRIPTION_SANITIZE_OPTIONS).trim();
  const visibleText = sanitized
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;|&#x0*a0;/gi, ' ')
    .replace(/\u00a0/g, ' ')
    .trim();

  return visibleText ? sanitized : null;
}
