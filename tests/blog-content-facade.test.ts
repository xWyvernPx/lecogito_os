import { describe, expect, it } from 'vitest';
import { isExcalidrawContentType } from '../features/apps/blog/blog-content-facade';

describe('isExcalidrawContentType', () => {
  it('recognizes excalidraw content types in different casing', () => {
    expect(isExcalidrawContentType('excalidraw')).toBe(true);
    expect(isExcalidrawContentType('EXCALIDRAW')).toBe(true);
  });

  it('returns false for non-excalidraw content types', () => {
    expect(isExcalidrawContentType('BLOCK')).toBe(false);
    expect(isExcalidrawContentType('MARKDOWN')).toBe(false);
  });
});
