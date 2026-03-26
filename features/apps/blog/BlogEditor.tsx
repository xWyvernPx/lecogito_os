import React, { useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    Scroll,
    X,
    Save,
    Check,
    Eye,
    FileText,
    Image as ImageIcon,
    Upload,
    Trash2,
    Loader2,
    StickyNote,
    Bot,
    MessageSquareText,
} from 'lucide-react';
import { toast } from 'sonner';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { BlockNoteView } from '@blocknote/mantine';
import { SuggestionMenuController, getDefaultReactSlashMenuItems } from '@blocknote/react';
import { filterSuggestionItems } from '@blocknote/core/extensions';
import { RetroButton } from '@/components/ui/retro-ui';
import { CodeBlock } from '@/components/ui/CodeBlock';
import { CalloutBlock } from '@/components/ui/CalloutBlock';
import { EditorToolbar } from './components/EditorToolbar';
import { ReviewDrawer } from './components/ReviewDrawer';
import { useBlogEditor } from './hooks/use-blog-editor';
import { useReviewStore } from './stores/review-store';
import { useRunReviews } from '@/services';
import { CALLOUT_CONFIG } from './config';
import type { BlogPost } from './utils';

interface BlogEditorProps {
    onCancel: () => void;
    onPublish: () => void;
    editPost?: BlogPost;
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
    onOpenReviewPage,
}) => {
    const editor = useBlogEditor(onPublish, editPost);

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
            <div className="h-14 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between px-4 shrink-0 shadow-sm">
                <div className="flex items-center gap-3">
                    <Scroll size={20} className="text-os-accent" />
                    <h2 className="font-bold text-lg font-serif tracking-tight text-stone-900">
                        {editPost ? `Editing: ${editPost.title}` : "The Scribe's Desk"}
                    </h2>
                    <div className="h-6 w-px bg-stone-400 mx-2" />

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
                    <RetroButton variant="ghost" size="sm" onClick={onCancel} icon={<X size={14} />}>
                        Burn Scroll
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

            <div className="flex-1 overflow-y-auto">
                {/* Cover Image Upload */}
                <div
                    className={`relative w-full aspect-[3/1] md:aspect-[4/1] bg-stone-100 border-b border-stone-200 group transition-colors ${
                        editor.isDragging ? 'bg-orange-50 border-orange-300' : ''
                    }`}
                    onDragOver={editor.handleDragOver}
                    onDragLeave={editor.handleDragLeave}
                    onDrop={editor.handleDrop}
                >
                    {editor.thumbnail ? (
                        <>
                            <img src={editor.thumbnail} alt="Cover" className="w-full h-full object-cover" />
                            {editor.isUploading && (
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center gap-2 text-white text-xs font-bold">
                                    <Loader2 size={14} className="animate-spin" />
                                    Uploading cover...
                                </div>
                            )}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                <button
                                    onClick={() => editor.fileInputRef.current?.click()}
                                    className="bg-white text-stone-900 px-3 py-1.5 rounded-sm text-xs font-bold flex items-center gap-2 shadow-lg"
                                >
                                    <ImageIcon size={14} /> Change Cover
                                </button>
                                <button
                                    onClick={() => editor.setThumbnail(null)}
                                    className="bg-red-500 text-white px-3 py-1.5 rounded-sm text-xs font-bold flex items-center gap-2 shadow-lg"
                                >
                                    <Trash2 size={14} /> Remove
                                </button>
                            </div>
                        </>
                    ) : (
                        <div
                            onClick={() => editor.fileInputRef.current?.click()}
                            className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer text-stone-400 hover:text-stone-600 hover:bg-stone-200/50 transition-colors"
                        >
                            <Upload size={32} className="mb-2 opacity-50" />
                            <p className="text-xs font-bold uppercase tracking-wider">Add Cover Image</p>
                            <p className="text-[10px] opacity-70 mt-1">Drag & drop or click to upload</p>
                        </div>
                    )}
                    <input
                        type="file"
                        ref={editor.fileInputRef}
                        onChange={editor.handleThumbnailSelect}
                        accept="image/*"
                        className="hidden"
                    />
                    <input
                        type="file"
                        ref={editor.mediaInputRef}
                        onChange={editor.handleMediaSelect}
                        accept="image/*,video/*,*/*"
                        multiple
                        className="hidden"
                    />
                </div>

                {/* Title */}
                <div className="px-6 py-4 border-b border-stone-200 bg-white">
                    <input
                        type="text"
                        placeholder="Enter the prophecy's title..."
                        className="w-full text-3xl font-black text-stone-900 placeholder:text-stone-300 outline-none font-serif bg-transparent"
                        value={editor.title}
                        onChange={e => editor.setTitle(e.target.value)}
                    />
                </div>

                {/* Toolbar */}
                <EditorToolbar
                    insertText={editor.insertText}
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

                {/* Editor pane — always full-width */}
                <div className="flex-1 relative">
                    {editor.blocknote && (
                        <BlockNoteView editor={editor.blocknote} theme="light">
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
                        </BlockNoteView>
                    )}
                </div>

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
        </div>
    );
};
