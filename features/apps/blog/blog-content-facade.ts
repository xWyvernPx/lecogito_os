/**
 * BlogContentFacade
 *
 * Single responsibility: abstract all content-format concerns for the Blog feature.
 *
 * The canonical storage format going forward is 'BLOCK' — BlockNote's native
 * JSON block array serialized to a string. Legacy posts stored as 'MARKDOWN' are
 * handled transparently so backward-compat is never broken.
 *
 * Usage:
 *   BlogContentFacade.hydrate(editor, post.content, post.contentType)  // on load
 *   BlogContentFacade.serialize(editor)                                 // on save
 *   BlogContentFacade.toMarkdown(editor)                               // for preview
 *   BlogContentFacade.toExcerpt(content, contentType)                  // short description
 *   BlogContentFacade.toHeadings(content, contentType)                 // TOC extraction
 *   BlogContentFacade.slugify(text)                                     // heading ID helper
 */

import {
    extractFlipbookExcerpt,
    extractFlipbookHeadings,
    parseFlipbookManifest,
} from './flipbook/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyEditor = import('@blocknote/core').BlockNoteEditor<any, any, any>;

export type BlogStorageContentType = 'BLOCK' | 'MARKDOWN' | 'RICH_TEXT' | 'CODE_BLOCK' | 'EXCALIDRAW' | 'FLIPBOOK';

export const isExcalidrawContentType = (contentType: BlogStorageContentType | string | undefined): boolean =>
    contentType?.toUpperCase() === 'EXCALIDRAW';

export const isFlipbookContentType = (contentType: BlogStorageContentType | string | undefined): boolean =>
    contentType?.toUpperCase() === 'FLIPBOOK';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Convert heading text to a URL-safe ID (mirrors BlogDetail slugify). */
export const slugify = (text: string): string =>
    text
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');

// ---------------------------------------------------------------------------
// Facade
// ---------------------------------------------------------------------------

export const BlogContentFacade = {
    /**
     * The content type this editor always writes.
     * Centralised here so a single-line change migrates the whole feature.
     */
    WRITE_FORMAT: 'BLOCK' as BlogStorageContentType,

    /**
     * Infer whether a stored content string is serialized BlockNote JSON ('BLOCK')
     * or plain Markdown/text ('MARKDOWN'). Used by entities without an explicit contentType field.
     */
    detectContentType(content: string | undefined): 'BLOCK' | 'MARKDOWN' {
        const trimmed = content?.trim();
        if (!trimmed || !trimmed.startsWith('[')) {
            return 'MARKDOWN';
        }
        try {
            const parsed: unknown = JSON.parse(trimmed);
            if (
                Array.isArray(parsed) &&
                parsed.length > 0 &&
                parsed.every(
                    item =>
                        typeof item === 'object' &&
                        item !== null &&
                        'type' in item &&
                        typeof (item as { type: unknown }).type === 'string',
                )
            ) {
                return 'BLOCK';
            }
        } catch {
            // Not valid JSON — fall back to Markdown
        }
        return 'MARKDOWN';
    },

    /**
     * Serialise the editor's current document to a storable string.
     * Returns a JSON array of BlockNote Block objects.
     */
    serialize(editor: AnyEditor): string {
        return JSON.stringify(editor.document);
    },

    /**
     * Hydrate a BlockNote editor from a stored content string.
     *
     * - 'BLOCK'    → parse JSON and replace all blocks
     * - anything else → treat as Markdown and paste
     */
    hydrate(
        editor: AnyEditor,
        content: string,
        contentType: BlogStorageContentType | string | undefined,
    ): void {
        if (!content?.trim()) return;

        if (contentType === 'BLOCK') {
            try {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const blocks: any[] = JSON.parse(content);
                editor.replaceBlocks(editor.document, blocks);
                return;
            } catch {
                // Malformed BLOCK JSON — fall through to Markdown
            }
        }

        if (isExcalidrawContentType(contentType)) {
            editor.pasteMarkdown(`![Excalidraw diagram](${content})`);
            return;
        }

        // Markdown / legacy fallback
        editor.pasteMarkdown(content);
    },

    /**
     * Convert the editor's current state to a Markdown string.
     * Used exclusively for the live preview pane.
     */
    toMarkdown(editor: AnyEditor): string {
        return editor.blocksToMarkdownLossy();
    },

    /**
     * Extract a short plain-text excerpt for the blog description field.
     * Works with both BLOCK JSON and plain Markdown strings.
     * Strips markdown syntax from MARKDOWN content so cards show clean text.
     */
    toExcerpt(
        content: string,
        contentType: BlogStorageContentType | string | undefined,
        maxLen = 200,
    ): string {
        if (!content) return '';

        if (isFlipbookContentType(contentType)) {
            return extractFlipbookExcerpt(parseFlipbookManifest(content), maxLen);
        }

        let text = '';

        if (contentType === 'BLOCK') {
            try {
                const blocks: Array<{ content?: Array<{ type: string; text?: string }> }> = JSON.parse(content);
                text = blocks
                    .flatMap(b => b.content ?? [])
                    .filter(c => c.type === 'text')
                    .map(c => c.text ?? '')
                    .join(' ');
            } catch {
                text = content;
            }
        } else {
            // Strip common markdown syntax for clean card previews
            text = content
                .replace(/^#{1,6}\s+/gm, '')          // headings
                .replace(/\*\*(.+?)\*\*/g, '$1')       // bold
                .replace(/\*(.+?)\*/g, '$1')            // italic
                .replace(/~~(.+?)~~/g, '$1')            // strikethrough
                .replace(/`{1,3}[^`]*`{1,3}/g, '')     // inline code + fenced code
                .replace(/!\[.*?\]\(.*?\)/g, '')        // images
                .replace(/\[(.+?)\]\(.*?\)/g, '$1')    // links → keep text
                .replace(/^>\s+.*/gm, '')               // blockquotes (callouts)
                .replace(/^[-*+]\s+/gm, '')             // list bullets
                .replace(/^\d+\.\s+/gm, '')             // ordered list markers
                .replace(/\n{2,}/g, ' ')                // collapse blank lines
                .replace(/\n/g, ' ')                    // remaining newlines
                .trim();
        }

        return text.length > maxLen ? text.substring(0, maxLen) + '…' : text;
    },

    /**
     * Extract heading entries (level, text, id) for a Table of Contents.
     * Supports both BLOCK JSON and Markdown content.
     */
    toHeadings(
        content: string,
        contentType: BlogStorageContentType | string | undefined,
    ): Array<{ level: number; text: string; id: string }> {
        if (!content) return [];

        if (isFlipbookContentType(contentType)) {
            return extractFlipbookHeadings(parseFlipbookManifest(content)).map(
                ({ level, text, id }) => ({ level, text, id }),
            );
        }

        if (contentType === 'BLOCK') {
            try {
                const blocks: Array<{
                    type: string;
                    props?: { level?: number };
                    content?: Array<{ type: string; text?: string }>;
                }> = JSON.parse(content);

                return blocks
                    .filter(b => b.type === 'heading')
                    .map(b => {
                        const text = (b.content ?? [])
                            .filter(c => c.type === 'text')
                            .map(c => c.text ?? '')
                            .join('');
                        return { level: b.props?.level ?? 1, text, id: slugify(text) };
                    })
                    .filter(h => h.text.length > 0);
            } catch {
                return [];
            }
        }

        // Markdown fallback
        return content
            .split('\n')
            .filter(line => /^#{1,6}\s/.test(line.trim()))
            .map(line => {
                const match = line.trim().match(/^(#+)\s+(.+)$/);
                if (!match) return null as never;
                return {
                    level: match[1].length,
                    text: match[2],
                    id: slugify(match[2]),
                };
            })
            .filter(Boolean);
    },
} as const;
