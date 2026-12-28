/**
 * BlogContentRenderer
 *
 * Render-side facade for blog content.
 * Automatically picks the correct renderer based on contentType:
 *   - 'BLOCK'    → read-only BlockNoteView (native fidelity, preserves callouts etc.)
 *   - anything   → ReactMarkdown fallback for legacy MARKDOWN posts
 *
 * Usage:
 *   <BlogContentRenderer
 *       content={post.content}
 *       contentType={post.contentType}
 *       slugifyHeadingId={slugify}   // optional, for TOC-compatible IDs on headings
 *   />
 */

import React, { Suspense, lazy, useMemo, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import '@/components/editor/editor.css';
import { BlockNoteView } from '@blocknote/mantine';
import { useCreateBlockNote } from '@blocknote/react';
import { appEditorSchema } from '@/components/editor/schema';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { CalloutBlock } from '@/components/ui/CalloutBlock';
import {
    isExcalidrawContentType,
    isFlipbookContentType,
    slugify,
} from '../blog-content-facade';
import { parseFlipbookManifest } from '../flipbook/types';

const LazyFlipbookReader = lazy(() =>
    import('../flipbook/components/FlipbookReader').then(m => ({
        default: m.FlipbookReader,
    })),
);

// ---------------------------------------------------------------------------
// Helper to flatten React children to a plain string (for heading IDs)
// ---------------------------------------------------------------------------
const flattenChildren = (children: React.ReactNode): string =>
    React.Children.toArray(children)
        .map(child => {
            if (typeof child === 'string' || typeof child === 'number') return String(child);
            if (React.isValidElement<{ children?: React.ReactNode }>(child) && child.props.children)
                return flattenChildren(child.props.children);
            return '';
        })
        .join('');

// ---------------------------------------------------------------------------
// Shared markdown component map (detail-quality styles)
// ---------------------------------------------------------------------------
const markdownComponents = {
    blockquote: CalloutBlock,
    h1: ({ children }: { children: React.ReactNode }) => {
        const id = slugify(flattenChildren(children));
        return (
            <h1 id={id} className="text-3xl font-black text-stone-900 mb-6 mt-12 font-sans tracking-tight scroll-mt-20">
                {children}
            </h1>
        );
    },
    h2: ({ children }: { children: React.ReactNode }) => {
        const id = slugify(flattenChildren(children));
        return (
            <h2 id={id} className="text-2xl font-bold text-stone-900 mb-4 mt-10 font-sans tracking-tight scroll-mt-20">
                {children}
            </h2>
        );
    },
    h3: ({ children }: { children: React.ReactNode }) => {
        const id = slugify(flattenChildren(children));
        return (
            <h3 id={id} className="text-xl font-bold text-stone-900 mb-3 mt-8 font-sans scroll-mt-20">
                {children}
            </h3>
        );
    },
    p: ({ children }: { children: React.ReactNode }) => (
        <p className="text-[18px] leading-[1.6] text-stone-800 mb-6 font-sans">{children}</p>
    ),
    ul: ({ children }: { children: React.ReactNode }) => (
        <ul className="mb-6 space-y-2 list-none">{children}</ul>
    ),
    ol: ({ children }: { children: React.ReactNode }) => (
        <ol className="mb-6 space-y-2 list-decimal pl-6 marker:font-bold">{children}</ol>
    ),
    li: ({ children }: { children: React.ReactNode }) => (
        <li className="text-[17px] leading-relaxed text-stone-800 flex items-start gap-3">
            <span className="mt-2.5 w-1 h-1 bg-stone-300 rounded-full shrink-0" />
            <div>{children}</div>
        </li>
    ),
    hr: () => <hr className="my-12 border-stone-100" />,
    img: ({ src, alt }: { src?: string; alt?: string }) => (
        <div className="my-10 overflow-hidden rounded-sm border border-stone-200">
            <img src={src} alt={alt} className="w-full h-auto" />
        </div>
    ),
    a: ({ href, children }: { href?: string; children: React.ReactNode }) => (
        <a
            href={href}
            className="text-stone-900 font-bold underline decoration-stone-200 underline-offset-4 hover:decoration-stone-900 transition-all"
        >
            {children}
        </a>
    ),
    code({ className, children, ...props }: { className?: string; children: React.ReactNode }) {
        const match = /language-(\w+)/.exec(className || '');
        const value = String(children).replace(/\n$/, '');
        const isBlock = match || value.includes('\n');
        if (isBlock) return <CodeBlock language={match?.[1]} value={value} />;
        return (
            <code
                className="bg-stone-50 px-1.5 py-0.5 rounded font-mono font-bold text-[14px] text-stone-900 border border-stone-100"
                {...props}
            >
                {children}
            </code>
        );
    },
};

// ---------------------------------------------------------------------------
// BlockNote read-only renderer — separate component so hooks are always called
// ---------------------------------------------------------------------------
const BlockContentRenderer: React.FC<{ content: string; className?: string }> = ({
    content,
    className,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);

    // Parse blocks once from JSON. If parsing fails (e.g. first render before
    // content is ready), we get an empty document.
    const initialContent = useMemo(() => {
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const parsed: any[] = JSON.parse(content);
            return parsed.length > 0 ? parsed : undefined;
        } catch {
            return undefined;
        }
        // content is stable for a given post — only evaluated at mount
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const editor = useCreateBlockNote({
        schema: appEditorSchema,
        initialContent,
    });

    // Keep blocks synced if content updates after mount (e.g., live preview or reused renderer)
    const isInitialMountRef = useRef(true);
    useEffect(() => {
        if (isInitialMountRef.current) {
            isInitialMountRef.current = false;
            return;
        }
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const parsed: any[] = JSON.parse(content);
            if (Array.isArray(parsed) && parsed.length > 0) {
                editor.replaceBlocks(editor.document, parsed);
            }
        } catch {
            // Ignore malformed JSON during intermediate updates
        }
    }, [editor, content]);

    // Make the editor read-only after creation
    useEffect(() => {
        editor.isEditable = false;
    }, [editor]);

    // Inject heading IDs for TOC scroll-to compatibility
    useEffect(() => {
        if (!containerRef.current) return;
        const headings = containerRef.current.querySelectorAll('h1,h2,h3,h4,h5,h6');
        headings.forEach(el => {
            if (!el.id) {
                el.id = slugify(el.textContent ?? '');
            }
        });
    });

    return (
        <div ref={containerRef} className={className}>
            <BlockNoteView
                editor={editor}
                theme="light"
                // Hide the formatting toolbar and side menu so the view is display-only
                formattingToolbar={false}
                sideMenu={false}
                slashMenu={false}
            />
        </div>
    );
};

// ---------------------------------------------------------------------------
// Markdown renderer — separate component for symmetry (and future extension)
// ---------------------------------------------------------------------------
const MarkdownContentRenderer: React.FC<{ content: string; className?: string }> = ({
    content,
    className,
}) => (
    <div className={className}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
            {content}
        </ReactMarkdown>
    </div>
);

// ---------------------------------------------------------------------------
// Public facade component
// ---------------------------------------------------------------------------
export interface BlogContentRendererProps {
    content: string | undefined;
    contentType: string | undefined;
    /** Extra CSS class applied to the wrapping div */
    className?: string;
    /** Optional title passed to FlipbookReader */
    title?: string;
    /** Optional external jump-to-page trigger for FLIPBOOK posts */
    activeFlipbookPage?: { pageIndex: number; seq: number } | null;
    /** Optional callback fired when active flipbook page changes */
    onFlipbookPageChange?: (pageIndex: number) => void;
}

export const BlogContentRenderer: React.FC<BlogContentRendererProps> = ({
    content,
    contentType,
    className,
    title,
    activeFlipbookPage,
    onFlipbookPageChange,
}) => {
    const body = content ?? '';

    if (isFlipbookContentType(contentType)) {
        const manifest = parseFlipbookManifest(body);
        if (!manifest) {
            return (
                <div className={className}>
                    <div className="border-2 border-stone-900 bg-[#f7f3ea] p-6 font-mono text-xs text-stone-700">
                        <p className="font-bold text-stone-900 mb-1">Flipbook manifest could not be parsed.</p>
                        <p>Open this publication in The Scribe&apos;s Desk → Flipbook Studio to rebuild or re-import pages.</p>
                    </div>
                </div>
            );
        }
        return (
            <div className={className}>
                <Suspense
                    fallback={
                        <div className="border-2 border-stone-900 bg-[#f5f1e8] p-12 text-center font-mono text-xs text-stone-600">
                            Opening interactive flipbook…
                        </div>
                    }
                >
                    <LazyFlipbookReader
                        manifest={manifest}
                        title={title}
                        activePageRequest={activeFlipbookPage}
                        onPageChange={onFlipbookPageChange}
                    />
                </Suspense>
            </div>
        );
    }

    if (contentType === 'BLOCK') {
        return <BlockContentRenderer content={body} className={className} />;
    }

    if (isExcalidrawContentType(contentType)) {
        return (
            <div className={className}>
                <div className="rounded-lg border border-stone-200 bg-stone-50 p-4">
                    <p className="text-sm font-semibold text-stone-700">Excalidraw diagram</p>
                    <p className="mt-2 text-sm text-stone-600">This content was saved as an Excalidraw drawing and can be opened in the editor.</p>
                </div>
            </div>
        );
    }

    return <MarkdownContentRenderer content={body} className={className} />;
};
