/**
 * Markdown 渲染：marked 解析 + DOMPurify 清洗，防 XSS。
 * 供 AI 聊天气泡渲染富文本。
 */
import { marked } from './vendor/marked.esm.js';
import DOMPurify from './vendor/purify.es.mjs';

marked.setOptions({
  breaks: true, // 单换行也换行，贴合聊天习惯
  gfm: true,
});

/**
 * 把 markdown 文本渲染为安全 HTML。
 * @param {string} text
 * @returns {string} 清洗后的 HTML
 */
export function renderMarkdown(text) {
  const raw = marked.parse(text || '');
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
      'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'span',
    ],
    ALLOWED_ATTR: ['href', 'title', 'class'],
  });
}
