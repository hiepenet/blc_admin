import { describe, it, expect } from 'vitest';
import {
  sanitizeRichTextHtml,
  normalizeDescriptionForEditor,
  isRichTextEmpty,
  sanitizeLinkUrl,
} from './richText.js';

describe('richText utilities', () => {
  describe('sanitizeRichTextHtml', () => {
    it('preserves safe formatting tags from Word/Google Docs while stripping inline styles, classes, and Word garbage', () => {
      const wordHtml = `
        <!--[if gte mso 9]><xml><w:WordDocument><w:View>Normal</w:View></w:WordDocument></xml><![endif]-->
        <style>.MsoNormal { font-family: Calibri; mso-style-name: Normal; }</style>
        <h2 class="MsoHeading2" style="color: red; mso-bidi-font-size: 14pt;">Kế hoạch triển khai<o:p></o:p></h2>
        <p class="MsoNormal" style="margin-bottom:0in;line-height:115%">
          <span style="font-family:Calibri">Nội dung </span>
          <strong style="mso-bidi-font-weight:normal">quan trọng</strong>,
          <em>in nghiêng</em>, <u>gạch chân</u>, <s>gạch ngang</s>.
          <o:p>&nbsp;</o:p>
        </p>
        <ul style="margin-top:0in">
          <li class="MsoListParagraph">Bước 1</li>
          <li class="MsoListParagraph">Bước 2</li>
        </ul>
        <blockquote><p>Lưu ý bảo mật</p></blockquote>
        <table><thead><tr><th>Cột</th></tr></thead><tbody><tr><td>Dữ liệu</td></tr></tbody></table>
      `;

      const cleaned = sanitizeRichTextHtml(wordHtml);

      expect(cleaned).toContain('<h2>Kế hoạch triển khai</h2>');
      expect(cleaned).toContain('<strong>quan trọng</strong>');
      expect(cleaned).toContain('<em>in nghiêng</em>');
      expect(cleaned).toContain('<u>gạch chân</u>');
      expect(cleaned).toContain('<s>gạch ngang</s>');
      expect(cleaned).toContain('<ul>');
      expect(cleaned).toContain('<li>Bước 1</li>');
      expect(cleaned).toContain('<blockquote>');
      expect(cleaned).toContain('<table>');
      expect(cleaned).not.toContain('style=');
      expect(cleaned).not.toContain('class=');
      expect(cleaned).not.toContain('MsoNormal');
      expect(cleaned).not.toContain('mso-');
      expect(cleaned).not.toContain('<o:p');
      expect(cleaned).not.toContain('WordDocument');
      expect(cleaned).not.toContain('Calibri');
    });

    it('blocks XSS vectors: script, iframe, inline event handlers, and javascript: URLs', () => {
      const malicious = `
        <p onclick="alert(1)">Hello</p>
        <script>alert("xss")</script>
        <iframe src="https://evil.com"></iframe>
        <img src="x" onerror="alert(2)" />
        <a href="javascript:alert(3)">Bad link</a>
        <a href="data:text/html,<script>alert(4)</script>">Data link</a>
        <a href="https://blc.vn/docs">Good link</a>
      `;

      const cleaned = sanitizeRichTextHtml(malicious);

      expect(cleaned).toContain('<p>Hello</p>');
      expect(cleaned).not.toContain('<script');
      expect(cleaned).not.toContain('<iframe');
      expect(cleaned).not.toContain('<img');
      expect(cleaned).not.toContain('onclick');
      expect(cleaned).not.toContain('onerror');
      expect(cleaned).not.toContain('javascript:');
      expect(cleaned).not.toContain('data:text/html');
      expect(cleaned).toContain('href="https://blc.vn/docs"');
      expect(cleaned).toContain('target="_blank"');
      expect(cleaned).toContain('rel="noopener noreferrer"');
    });

    it('returns empty string for null, undefined, or non-string input', () => {
      expect(sanitizeRichTextHtml('')).toBe('');
      expect(sanitizeRichTextHtml(null)).toBe('');
      expect(sanitizeRichTextHtml(undefined)).toBe('');
    });
  });

  describe('normalizeDescriptionForEditor', () => {
    it('returns empty string for empty or whitespace-only text', () => {
      expect(normalizeDescriptionForEditor('')).toBe('');
      expect(normalizeDescriptionForEditor('   ')).toBe('');
      expect(normalizeDescriptionForEditor(null)).toBe('');
    });

    it('converts legacy plain text with newlines and special chars into safe HTML paragraphs', () => {
      const legacy = 'Dòng 1: 1 < 2 & 3 > 1\nDòng 2 "test"\n\nĐoạn 2';
      const result = normalizeDescriptionForEditor(legacy);

      expect(result).toBe(
        '<p>Dòng 1: 1 &lt; 2 &amp; 3 &gt; 1<br>Dòng 2 &quot;test&quot;</p><p>Đoạn 2</p>'
      );
    });

    it('preserves plain-text angle brackets such as email addresses without silently truncating', () => {
      const legacy = 'Contact: Admin <admin@blc.vn>';
      const result = normalizeDescriptionForEditor(legacy);

      expect(result).toBe('<p>Contact: Admin &lt;admin@blc.vn&gt;</p>');
    });

    it('sanitizes existing HTML content rather than double-escaping it', () => {
      const html = '<p class="MsoNormal"><strong>Tiêu đề</strong><script>alert(1)</script></p>';
      const result = normalizeDescriptionForEditor(html);

      expect(result).toBe('<p><strong>Tiêu đề</strong></p>');
    });
  });

  describe('isRichTextEmpty', () => {
    it('returns true for empty strings, empty tags, and nbsp-only HTML', () => {
      expect(isRichTextEmpty('')).toBe(true);
      expect(isRichTextEmpty(null)).toBe(true);
      expect(isRichTextEmpty('<p></p>')).toBe(true);
      expect(isRichTextEmpty('<p><br></p>')).toBe(true);
      expect(isRichTextEmpty('<p>&nbsp;   &nbsp;</p>')).toBe(true);
      expect(isRichTextEmpty('<ul><li><p></p></li></ul>')).toBe(true);
    });

    it('returns false when meaningful text exists', () => {
      expect(isRichTextEmpty('<p>Nội dung công việc</p>')).toBe(false);
      expect(isRichTextEmpty('Văn bản thuần')).toBe(false);
    });
  });

  describe('sanitizeLinkUrl', () => {
    it('allows https, http, mailto, and auto-prefixes bare domains with https://', () => {
      expect(sanitizeLinkUrl('https://example.com/a')).toBe('https://example.com/a');
      expect(sanitizeLinkUrl('http://localhost:3000')).toBe('http://localhost:3000/');
      expect(sanitizeLinkUrl('mailto:admin@blc.vn')).toBe('mailto:admin@blc.vn');
      expect(sanitizeLinkUrl('docs.google.com/doc/1')).toBe('https://docs.google.com/doc/1');
    });

    it('rejects javascript:, data:, vbscript:, tel:, protocol-relative, backslash, and empty URLs', () => {
      expect(sanitizeLinkUrl('')).toBe('');
      expect(sanitizeLinkUrl('   ')).toBe('');
      expect(sanitizeLinkUrl('javascript:alert(1)')).toBe('');
      expect(sanitizeLinkUrl('JAVASCRIPT:alert(1)')).toBe('');
      expect(sanitizeLinkUrl('data:text/html,<h1>x</h1>')).toBe('');
      expect(sanitizeLinkUrl('vbscript:msgbox(1)')).toBe('');
      expect(sanitizeLinkUrl('tel:0913552688')).toBe('');
      expect(sanitizeLinkUrl('//evil.com')).toBe('');
      expect(sanitizeLinkUrl('/\\evil.com')).toBe('');
      expect(sanitizeLinkUrl('\\\\evil.com')).toBe('');
      expect(sanitizeLinkUrl('/evil.com/path')).toBe('');
    });
  });
});
