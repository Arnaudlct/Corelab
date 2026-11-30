import sanitizeHtml from 'sanitize-html';

export function cleanHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt'],
    },
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'title'],
  }).trim();
}

export function extractTitle(html: string): string | null {
  const match = /<title>([^<]*)<\/title>/i.exec(html);
  if (!match) return null;
  return match[1]?.trim() || null;
}