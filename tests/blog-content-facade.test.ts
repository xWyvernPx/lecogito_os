import { describe, expect, it } from 'vitest';
import { BlogContentFacade, isExcalidrawContentType } from '../features/apps/blog/blog-content-facade';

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

describe('BlogContentFacade.detectContentType', () => {
  it('returns BLOCK for valid BlockNote JSON arrays', () => {
    const blocks = JSON.stringify([
      { id: '1', type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
    ]);
    expect(BlogContentFacade.detectContentType(blocks)).toBe('BLOCK');
  });

  it('returns MARKDOWN for plain text, markdown, empty, or undefined', () => {
    expect(BlogContentFacade.detectContentType('Plain text summary')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType('## Heading\n\nBody')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType('')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType('   ')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType(undefined)).toBe('MARKDOWN');
  });

  it('returns MARKDOWN for malformed JSON or non-block JSON arrays', () => {
    expect(BlogContentFacade.detectContentType('[not valid json')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType('[]')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType('[1, 2, 3]')).toBe('MARKDOWN');
    expect(BlogContentFacade.detectContentType('[{}]')).toBe('MARKDOWN');
  });
});
