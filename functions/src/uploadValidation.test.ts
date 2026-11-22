import { describe, expect, it } from 'vitest';
import { ALLOWED_IMAGE_TYPES, sanitizeFilename } from './uploadValidation';

describe('sanitizeFilename', () => {
  it('strips directory traversal and separators', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('..\\..\\win.ini')).toBe('win.ini');
    expect(sanitizeFilename('a/b/c.png')).toBe('c.png');
  });

  it('replaces unsafe characters and leading dots', () => {
    expect(sanitizeFilename('my photo (1).jpg')).toBe('my_photo__1_.jpg');
    expect(sanitizeFilename('.hidden')).toBe('hidden');
  });

  it('falls back for empty names and caps length', () => {
    expect(sanitizeFilename('')).toBe('upload');
    expect(sanitizeFilename(undefined)).toBe('upload');
    expect(sanitizeFilename('..')).toBe('upload');
    expect(sanitizeFilename('x'.repeat(300))).toHaveLength(100);
  });
});

describe('ALLOWED_IMAGE_TYPES', () => {
  it('allows raster images only (no SVG, which can carry scripts)', () => {
    expect(ALLOWED_IMAGE_TYPES.has('image/png')).toBe(true);
    expect(ALLOWED_IMAGE_TYPES.has('image/svg+xml')).toBe(false);
    expect(ALLOWED_IMAGE_TYPES.has('text/html')).toBe(false);
  });
});
