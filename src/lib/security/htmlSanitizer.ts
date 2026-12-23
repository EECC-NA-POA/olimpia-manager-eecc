import DOMPurify from 'dompurify';

/**
 * Sanitizes HTML content to prevent XSS attacks
 * @param html - The HTML string to sanitize
 * @returns Sanitized HTML string safe for rendering
 */
export const sanitizeHtml = (html: string): string => {
  return DOMPurify.sanitize(html, {
    // Allow common formatting tags but strip dangerous elements
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li', 
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote',
      'a', 'span', 'div'
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
    // Prevent dangerous attributes
    FORBID_ATTR: ['style', 'onclick', 'onload', 'onerror'],
    // Remove script tags and event handlers
    FORBID_TAGS: ['script', 'object', 'embed', 'form', 'input']
  });
};

/** Texto sem formatação, para a prévia e para a busca. O espaço evita colar o fim de um bloco no começo do outro. */
export const toPlainText = (html: string): string => {
  const spaced = sanitizeHtml(html).replace(/<(?:br|\/(?:p|div|li|h[1-6]|blockquote))>/g, ' ');
  return (new DOMParser().parseFromString(spaced, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();
};
