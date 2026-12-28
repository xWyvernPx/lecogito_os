import React, { Suspense, lazy, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    Scroll,
    X,
    Save,
    Check,
    Eye,
    FileText,
    Loader2,
    StickyNote,
    Bot,
    MessageSquareText,
    BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { RetroButton } from '@/components/ui/retro-ui';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { CalloutBlock } from '@/components/ui/CalloutBlock';
import { EditorToolbar } from './components/EditorToolbar';
import { ReviewDrawer } from './components/ReviewDrawer';
import { EntityEditor } from '@/components/editor/EntityEditor';
import { useBlogEditor, type BlogEditorMode } from './hooks/use-blog-editor';
import { useReviewStore } from './stores/review-store';

const LazyFlipbookComposer = lazy(() =>
    import('./flipbook/components/FlipbookComposer').then(m => ({
        default: m.FlipbookComposer,
    })),
);
import { useRunReviews } from '@/services';
import { CALLOUT_CONFIG } from './config';
import { SuggestionMenuController, getDefaultReactSlashMenuItems } from '@blocknote/react';
import { filterSuggestionItems } from '@blocknote/core/extensions';
import type { BlogPost } from './utils';

interface BlogEditorProps {
    onCancel: () => void;
    onPublish: () => void;
    editPost?: BlogPost;
    initialMode?: BlogEditorMode;
    onOpenReviewPage?: () => void;
}

const markdownComponents = {
    blockquote: CalloutBlock,
    h1: ({ children }: { children: React.ReactNode }) => (
        <h1 className="text-3xl font-black text-stone-900 mb-6 mt-10 font-sans tracking-tight">
            {children}
        </h1>
    ),
    h2: ({ children }: { children: React.ReactNode }) => (
        <h2 className="text-2xl font-bold text-stone-900 mb-5 mt-8 font-sans tracking-tight">
            {children}
        </h2>
    ),
    h3: ({ children }: { children: React.ReactNode }) => (
        <h3 className="text-xl font-bold text-stone-900 mb-4 mt-6 font-sans">
            {children}
        </h3>
    ),
    p: ({ children }: { children: React.ReactNode }) => (
        <p className="text-base leading-relaxed text-stone-800 mb-4 font-sans">
            {children}
        </p>
    ),
    ul: ({ children }: { children: React.ReactNode }) => (
        <ul className="mb-4 pl-6 list-disc space-y-2">{children}</ul>
    ),
    ol: ({ children }: { children: React.ReactNode }) => (
        <ol className="mb-4 pl-6 list-decimal space-y-2">{children}</ol>
    ),
    li: ({ children }: { children: React.ReactNode }) => (
        <li className="text-base leading-relaxed text-stone-800">{children}</li>
    ),
    hr: () => <hr className="my-6 border-stone-200" />, 
    img: ({ src, alt }: { src?: string; alt?: string }) => (
        <div className="my-8 overflow-hidden rounded-sm border border-stone-200">
            <img src={src} alt={alt} className="w-full h-auto" />
        </div>
    ),
    a: ({ href, children }: { href?: string; children: React.ReactNode }) => (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="text-stone-900 font-bold underline decoration-stone-200 underline-offset-2 hover:decoration-stone-900"
        >
            {children}
        </a>
    ),
    code: ({ className, children, ...props }:{className?: string; children: React.ReactNode}) => {
        const match = /language-(\w+)/.exec(className || '');
        const value = String(children).replace(/\n$/, '');
        const isBlock = match || value.includes('\n');

        if (isBlock) {
            return <CodeBlock language={match?.[1]} value={value} />;
        }

        return (
            <code className="bg-stone-200 px-1 py-0.5 rounded text-[#c2410c] font-bold font-mono" {...props}>
                {children}
            </code>
        );
    },
};

export const BlogEditor: React.FC<BlogEditorProps> = ({
    onCancel,
    onPublish,
    editPost,
    initialMode,
    onOpenReviewPage,
}) => {
    const editor = useBlogEditor(onPublish, editPost, initialMode);
    const isFlipbookMode = editor.editorMode === 'FLIPBOOK';

    // ── Review store wiring ──────────────────────────────────────────────
    const setPostId = useReviewStore((s) => s.setPostId);
    const isDrawerOpen = useReviewStore((s) => s.isDrawerOpen);
    const toggleDrawer = useReviewStore((s) => s.toggleDrawer);
    const setDrawerOpen = useReviewStore((s) => s.setDrawerOpen);
    const setActiveBlockId = useReviewStore((s) => s.setActiveBlockId);
    const reviews = useReviewStore((s) => s.reviews);
    const activeBlockId = useReviewStore((s) => s.activeBlockId);
    const runReviewsMutation = useRunReviews();

    // Sync postId to review store when editing a saved post
    useEffect(() => {
        if (editPost?.id) {
            setPostId(parseInt(editPost.id, 10));
        }
    }, [editPost?.id, setPostId]);

    // Highlight block in editor when activeBlockId changes
    useEffect(() => {
        if (activeBlockId) {
            // BlockNote renders each block with data-id attribute; scroll to it smoothly
            const blockEl = document.querySelector(`[data-id="${activeBlockId}"]`);
            if (blockEl) {
                blockEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }, [activeBlockId]);

    const handleRunReviews = () => {
        if (!editPost?.id) {
            toast.error('Save the post before running reviews.');
            return;
        }
        const postId = parseInt(editPost.id, 10);
        runReviewsMutation.mutate(postId, {
            onSuccess: (data) => {
                useReviewStore.setState({ reviews: data.data });
                setDrawerOpen(true);
                toast.success(`${data.data.length} review(s) generated!`);
            },
            onError: () => {
                toast.error('Failed to run reviews. Check your connection.');
            },
        });
    };

    return (
        <div className="flex flex-col h-full bg-[#fdfdfd] relative">
            {/* Header bar */}
            <div className="min-h-14 py-2 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between gap-3 px-4 shrink-0 shadow-sm flex-wrap">
                <div className="flex items-center gap-3 flex-wrap">
                    {isFlipbookMode ? (
                        <BookOpen size={20} className="text-os-accent shrink-0" />
                    ) : (
                        <Scroll size={20} className="text-os-accent shrink-0" />
                    )}
                    <h2 className="font-bold text-lg font-serif tracking-tight text-stone-900 whitespace-nowrap">
                        {editPost ? `Editing: ${editPost.title}` : "The Scribe's Desk"}
                    </h2>

                    {/* Content Type Switcher: Standard Scroll vs Flipbook Studio */}
                    <div className="inline-flex border-2 border-stone-900 bg-white font-mono text-[11px] shrink-0">
                        <button
                            type="button"
                            onClick={() => editor.setEditorMode('BLOCK')}
                            className={`px-2.5 py-1 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                                !isFlipbookMode
                                    ? 'bg-stone-900 text-white font-bold'
                                    : 'text-stone-700 hover:bg-stone-100'
                            }`}
                        >
                            <Scroll size={12} />
                            Scroll
                        </button>
                        <button
                            type="button"
                            onClick={() => editor.setEditorMode('FLIPBOOK')}
                            className={`px-2.5 py-1 flex items-center gap-1 border-l-2 border-stone-900 whitespace-nowrap shrink-0 transition-colors ${
                                isFlipbookMode
                                    ? 'bg-os-accent text-white font-bold'
                                    : 'text-stone-700 hover:bg-stone-100'
                            }`}
                        >
                            <BookOpen size={12} />
                            Flipbook Studio
                        </button>
                    </div>

                    <div className="h-6 w-px bg-stone-400 mx-1 hidden lg:block" />

                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-500 uppercase">School:</span>
                        <select
                            value={editor.category}
                            onChange={e => editor.setCategory(e.target.value)}
                            className="bg-white border border-stone-800 text-xs font-bold px-2 py-1 rounded-sm focus:outline-none focus:ring-1 focus:ring-os-accent"
                        >
                            <option value="">(Select Category)</option>
                            {editor.categories.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-500 uppercase">Series:</span>
                        <select
                            value={editor.serieId}
                            onChange={e => editor.setSerieId(e.target.value)}
                            className="bg-white border border-stone-800 text-xs font-bold px-2 py-1 rounded-sm focus:outline-none focus:ring-1 focus:ring-os-accent max-w-[150px]"
                        >
                            <option value="">(None)</option>
                            {editor.series.map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {!isFlipbookMode && (
                        <>
                            <RetroButton
                                variant="ghost"
                                size="sm"
                                onClick={handleRunReviews}
                                icon={
                                    runReviewsMutation.isPending
                                        ? <Loader2 size={14} className="animate-spin" />
                                        : <Bot size={14} />
                                }
                                disabled={runReviewsMutation.isPending || !editPost?.id}
                                title={editPost?.id ? 'Run AI reviews on this post' : 'Save post first to run reviews'}
                            >
                                {runReviewsMutation.isPending ? 'Analyzing...' : 'Run Reviews'}
                            </RetroButton>
                            <RetroButton
                                variant="ghost"
                                size="sm"
                                onClick={toggleDrawer}
                                icon={<MessageSquareText size={14} />}
                                title="Toggle review panel"
                            >
                                {reviews.length > 0 ? `Reviews (${reviews.filter(r => !r.resolved).length})` : 'Reviews'}
                            </RetroButton>
                            <div className="h-6 w-px bg-stone-400" />
                        </>
                    )}
                    <RetroButton variant="ghost" size="sm" onClick={onCancel} icon={<X size={14} />}>
                        {isFlipbookMode ? 'Close' : 'Burn Scroll'}
                    </RetroButton>
                    <RetroButton
                        variant="secondary"
                        size="sm"
                        onClick={() => editor.handleSave('draft')}
                        icon={<Save size={14} />}
                        disabled={editor.isUploading}
                    >
                        {editor.isUploading ? 'Uploading...' : 'Save Draft'}
                    </RetroButton>
                    <RetroButton
                        variant="primary"
                        size="sm"
                        onClick={() => editor.handleSave('published')}
                        icon={editor.isUploading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                        disabled={editor.isUploading}
                    >
                        {editor.isUploading ? 'Wait' : 'Publish'}
                    </RetroButton>
                </div>
            </div>

            {isFlipbookMode ? (
                <div className="flex-1 min-h-0 overflow-hidden">
                    <Suspense
                        fallback={
                            <div className="h-full flex items-center justify-center bg-[#f5f1e8] font-mono text-xs text-stone-600">
                                Loading Flipbook Studio…
                            </div>
                        }
                    >
                        <LazyFlipbookComposer
                            manifest={editor.flipbookManifest}
                            onChange={editor.setFlipbookManifest}
                            title={editor.title}
                            setTitle={editor.setTitle}
                            uploadFile={async file => {
                                const uploaded = await editor.uploadMediaFiles([file]);
                                return uploaded[0];
                            }}
                        />
                    </Suspense>
                </div>
            ) : (
                <>
            <div className="flex-1 overflow-y-auto">
                <EntityEditor
                    blocknote={editor.blocknote}
                    title={editor.title}
                    setTitle={editor.setTitle}
                    thumbnail={editor.thumbnail}
                    setThumbnail={editor.setThumbnail}
                    isUploading={editor.isUploading}
                    isDragging={editor.isDragging}
                    fileInputRef={editor.fileInputRef}
                    mediaInputRef={editor.mediaInputRef}
                    handleDragOver={editor.handleDragOver}
                    handleDragLeave={editor.handleDragLeave}
                    handleDrop={editor.handleDrop}
                    handleThumbnailSelect={editor.handleThumbnailSelect}
                    handleMediaSelect={editor.handleMediaSelect}
                    titlePlaceholder="Enter the prophecy's title..."
                    toolbar={
                        <EditorToolbar
                            insertText={editor.insertText}
                            insertCodeBlock={editor.insertCodeBlock}
                            insertTable={editor.insertTable}
                            insertCallout={editor.insertCallout}
                            calloutType={editor.calloutType}
                            setCalloutType={editor.setCalloutType}
                            onUploadMedia={() => editor.mediaInputRef.current?.click()}
                            showPreview={editor.showPreview}
                            setShowPreview={editor.setShowPreview}
                            showTableTool={editor.showTableTool}
                            setShowTableTool={editor.setShowTableTool}
                            tableConfig={editor.tableConfig}
                            setTableConfig={editor.setTableConfig}
                        />
                    }
                >
                    {/* Slash menu: default items + all Callout variants */}
                    <SuggestionMenuController
                        triggerCharacter="/"
                        getItems={async (query: string) =>
                            filterSuggestionItems(
                                [
                                    ...getDefaultReactSlashMenuItems(editor.blocknote!),
                                    ...Object.entries(CALLOUT_CONFIG).map(([key, cfg]) => ({
                                        title: `Callout: ${cfg.label}`,
                                        aliases: [key, 'callout', cfg.label.toLowerCase()],
                                        group: 'Callouts',
                                        icon: <StickyNote size={18} />,
                                        subtext: `Insert a ${cfg.label} callout block`,
                                        onItemClick: () => {
                                            editor.insertCallout(key);
                                        },
                                    })),
                                ],
                                query
                            )
                        }
                    />
                    {/* Mention menu */}
                    <SuggestionMenuController
                        triggerCharacter="@"
                        getItems={async (query: string) =>
                            editor.authors
                                .filter(a =>
                                    a.toLowerCase().includes(query.toLowerCase())
                                )
                                .slice(0, 8)
                                .map(name => ({
                                    title: `@${name}`,
                                    onItemClick: () => {
                                        editor.blocknote!.pasteMarkdown(`**@${name}** `);
                                    },
                                }))
                        }
                    />
                    {/* Backlink menu */}
                    <SuggestionMenuController
                        triggerCharacter="["
                        getItems={async (query: string) =>
                            editor.posts
                                .filter(p =>
                                    p.title
                                        .toLowerCase()
                                        .includes(query.toLowerCase())
                                )
                                .slice(0, 10)
                                .map(post => ({
                                    title: post.title,
                                    onItemClick: () => {
                                        editor.blocknote!.pasteMarkdown(
                                            `[${post.title}](/scroll/${post.id}) `
                                        );
                                    },
                                }))
                        }
                    />
                </EntityEditor>
            </div>

            {/* Review Drawer — right-side overlay, shares space with Preview */}
            <ReviewDrawer
                visible={isDrawerOpen}
                isLoading={runReviewsMutation.isPending}
                reviews={reviews}
                activeBlockId={activeBlockId}
                onSelectBlock={(blockId, _reviewId) => {
                    setActiveBlockId(blockId);
                }}
                onViewDetail={(_reviewId) => {
                    if (onOpenReviewPage) onOpenReviewPage();
                }}
                onClose={() => setDrawerOpen(false)}
            />

            {/* Preview — right-side overlay drawer, absolute within the editor window */}
            <div
                className={`absolute inset-y-0 right-0 z-40 flex flex-col transition-transform duration-300 ease-in-out ${
                    editor.showPreview ? 'translate-x-0' : 'translate-x-full'
                }`}
                style={{ width: '45%', boxShadow: '-4px 0 24px rgba(0,0,0,0.12)' }}
            >
                {/* Drawer header */}
                <div className="h-10 shrink-0 bg-[#e8e4d9] border-b-2 border-stone-800 flex items-center justify-between px-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-2">
                        <Eye size={13} /> Preview
                    </span>
                    <button
                        onClick={() => editor.setShowPreview(false)}
                        className="p-1 hover:bg-stone-200 rounded"
                    >
                        <X size={14} className="text-stone-600" />
                    </button>
                </div>
                {/* Drawer content */}
                <div className="flex-1 overflow-y-auto bg-white p-8 prose prose-stone prose-sm prose-headings:font-black prose-headings:text-stone-900 prose-code:bg-stone-100 prose-code:px-1 prose-code:rounded prose-pre:bg-stone-900 prose-pre:text-green-400 max-w-none">
                    {editor.markdown ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                            {editor.markdown}
                        </ReactMarkdown>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-stone-300">
                            <FileText size={48} className="mb-4 opacity-20" />
                            <p className="font-mono text-xs">The parchment is blank...</p>
                        </div>
                    )}
                </div>
            </div>
                </>
            )}
        </div>
    );
};
