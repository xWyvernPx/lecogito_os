import { useState, useEffect, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import {
    useBlogSearch,
    useCategories,
    useCreateBlog,
    useUpdateBlog,
    useSeries,
    useUsers,
    type BlogDto,
} from '@/services';
import type { BlogPost } from '../utils';
import { DEFAULT_SEARCH_REQUEST } from '../utils';
import { BlogContentFacade, isFlipbookContentType } from '../blog-content-facade';
import { useEntityEditor } from '@/components/editor/use-entity-editor';
import { insertCalloutBlock, insertCodeBlock as insertCodeBlockHelper } from '@/components/editor/schema';
import {
    createEmptyFlipbookManifest,
    extractFlipbookExcerpt,
    generateFlipbookId,
    parseFlipbookManifest,
    serializeFlipbookManifest,
    type FlipbookManifest,
} from '../flipbook/types';
import { useLocalFlipbookStore } from '../flipbook/store';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BlogEditorMode = 'BLOCK' | 'FLIPBOOK';

export type SuggestionType = 'mention' | 'backlink' | null;

export interface SuggestionState {
    type: SuggestionType;
    query: string;
    top: number;
    left: number;
    triggerIdx: number;
}

type BlogSaveOverride = Partial<BlogDto> & {
    categoryName?: string;
};

const EMPTY_SUGGESTION: SuggestionState = {
    type: null,
    query: '',
    top: 0,
    left: 0,
    triggerIdx: -1,
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useBlogEditor(
    onPublish: () => void,
    editPost?: BlogPost,
    initialMode?: BlogEditorMode,
) {
    // ── API data ────────────────────────────────────────────────────────
    const { data: categoriesData } = useCategories(DEFAULT_SEARCH_REQUEST);
    const { data: seriesData } = useSeries(DEFAULT_SEARCH_REQUEST);
    const { data: authorsData } = useUsers(DEFAULT_SEARCH_REQUEST);
    const { data: postsData } = useBlogSearch({}, DEFAULT_SEARCH_REQUEST);
    const { mutateAsync: createBlogAsync } = useCreateBlog();
    const { mutateAsync: updateBlogAsync } = useUpdateBlog();

    const categories = useMemo(
        () => categoriesData?.rows?.map(cat => cat.name) || [],
        [categoriesData]
    );
    const series = useMemo(() => seriesData?.rows || [], [seriesData]);
    const authors = useMemo(
        () => authorsData?.rows?.map(user => user.fullName) || [],
        [authorsData]
    );
    const posts = useMemo(() => postsData?.rows || [], [postsData]);

    // ── Entity editor (uploads, blocknote, cover, title) ────────────────
    const entity = useEntityEditor({
        uploadPath: 'blogs/',
        initialTitle: editPost?.title,
        initialThumbnail: editPost?.thumbnail,
    });

    // ── Form state ──────────────────────────────────────────────────────
    const [editorMode, setEditorMode] = useState<BlogEditorMode>(() =>
        initialMode ?? (isFlipbookContentType(editPost?.contentType) ? 'FLIPBOOK' : 'BLOCK'),
    );
    const [flipbookManifest, setFlipbookManifest] = useState<FlipbookManifest>(() => {
        if (isFlipbookContentType(editPost?.contentType)) {
            const parsed = parseFlipbookManifest(editPost?.content);
            if (parsed) return parsed;
        }
        return createEmptyFlipbookManifest();
    });
    const [category, setCategory] = useState(editPost?.category ?? '');
    const [serieId, setSerieId] = useState(editPost?.serieId ?? '');
    // markdown is derived from the editor (display/preview only)
    const [markdown, setMarkdown] = useState('');
    const [showPreview, setShowPreview] = useState(true);

    // ── Suggestion state ────────────────────────────────────────────────
    const [suggestion, setSuggestion] = useState<SuggestionState>(EMPTY_SUGGESTION);
    const [selectedIndex, setSelectedIndex] = useState(0);

    // ── Table tool state ────────────────────────────────────────────────
    const [showTableTool, setShowTableTool] = useState(false);
    const [tableConfig, setTableConfig] = useState({ rows: 3, cols: 3 });

    // Callout state
    const [calloutType, setCalloutType] = useState<
        'note' | 'abstract' | 'info' | 'tip' | 'success' | 'question' | 'warning' | 'failure' | 'danger' | 'bug' | 'example' | 'quote'
    >('note');

    // Set default category when categories load (only if not pre-filled from editPost)
    useEffect(() => {
        if (categories.length > 0 && !category && !editPost) {
            setCategory(categories[0]);
        }
    }, [categories, category, editPost]);

    useEffect(() => {
        if (!entity.blocknote) return;

        // Hydrate editor from editPost content (supports BLOCK JSON and legacy Markdown)
        if (editPost?.content && !isFlipbookContentType(editPost.contentType)) {
            BlogContentFacade.hydrate(entity.blocknote, editPost.content, editPost.contentType);
        }

        // Keep markdown in sync for the preview pane
        const unsubscribe = entity.blocknote.onChange(editor => {
            setMarkdown(BlogContentFacade.toMarkdown(editor));
        });

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [entity.blocknote]);

    // ── Helpers ─────────────────────────────────────────────────────────

    const getFilteredItems = (): string[] => {
        if (suggestion.type === 'mention') {
            return authors.filter(a =>
                a.toLowerCase().includes(suggestion.query.toLowerCase())
            );
        }
        if (suggestion.type === 'backlink') {
            return posts
                .map(p => p.title)
                .filter(t =>
                    t.toLowerCase().includes(suggestion.query.toLowerCase())
                );
        }
        return [];
    };

    // ── Handlers ────────────────────────────────────────────────────────

    const handleInput = (text: string) => {
        setMarkdown(text);
        if (entity.blocknote) {
            entity.blocknote.pasteMarkdown(text);
        }
        setSuggestion(EMPTY_SUGGESTION);
    };

    const insertItem = (item: string, type: SuggestionType) => {
        if (!entity.blocknote) return;

        let insertion = '';

        if (type === 'mention') {
            insertion = `**@${item}** `;
        } else if (type === 'backlink') {
            const post = posts?.find(p => p.title === item);
            insertion = `[${item}](/scroll/${post?.id || '404'}) `;
        }

        const newText = `${markdown}${insertion}`;
        setMarkdown(newText);
        setSuggestion(EMPTY_SUGGESTION);

        entity.blocknote.pasteMarkdown(newText);
    };

    const handleKeyDown = (_e: React.KeyboardEvent) => {
        // No-op for BlockNote integration; suggestion is handled by BlockNote built-in support.
    };

    const insertText = (before: string, after: string = '') => {
        if (!entity.blocknote) return;

        entity.blocknote.focus();

        const snippet = `${before}${after}`;
        if (snippet) {
            entity.blocknote.pasteText(snippet);
        }
    };

    const insertCallout = (type = calloutType) => {
        insertCalloutBlock(entity.blocknote, type);
    };

    const insertCodeBlock = () => {
        insertCodeBlockHelper(entity.blocknote);
    };

    const insertTable = () => {
        if (!entity.blocknote) return;

        let headerRow = '|';
        let dividerRow = '|';

        for (let c = 0; c < tableConfig.cols; c++) {
            headerRow += ` Header ${c + 1} |`;
            dividerRow += ' --- |';
        }

        let bodyRows = '';
        for (let r = 0; r < tableConfig.rows; r++) {
            bodyRows += '\n|';
            for (let c = 0; c < tableConfig.cols; c++) {
                bodyRows += ` Cell ${r + 1}-${c + 1} |`;
            }
        }

        const tableMarkdown = `\n${headerRow}\n${dividerRow}${bodyRows}\n\n`;
        entity.blocknote.pasteMarkdown(tableMarkdown);
        setShowTableTool(false);
    };

    // ── Save ────────────────────────────────────────────────────────────

    const handleSave = async (status: 'published' | 'draft' = 'published', saveOverride?: BlogSaveOverride) => {
        if (entity.isUploading) {
            toast.warning('Image upload in progress', {
                description: 'Please wait for cover image upload to finish before saving.',
            });
            return;
        }

        const isFlipbookSave = editorMode === 'FLIPBOOK' || saveOverride?.contentType === 'FLIPBOOK';
        const serialisedContent = isFlipbookSave
            ? serializeFlipbookManifest(flipbookManifest)
            : entity.blocknote
              ? BlogContentFacade.serialize(entity.blocknote)
              : '';

        const titleForSave = saveOverride?.title ?? entity.title;
        const contentForSave = saveOverride?.content ?? serialisedContent;
        const contentTypeForSave = (
            saveOverride?.contentType ?? (isFlipbookSave ? 'FLIPBOOK' : BlogContentFacade.WRITE_FORMAT)
        ) as BlogDto['contentType'];
        const descriptionForSave =
            saveOverride?.description ??
            (isFlipbookSave
                ? extractFlipbookExcerpt(flipbookManifest)
                : BlogContentFacade.toExcerpt(contentForSave, contentTypeForSave));

        const firstImagePageUrl = isFlipbookSave
            ? flipbookManifest.pages.find(p => p.imageUrl && !p.imageUrl.startsWith('idb://'))?.imageUrl
            : undefined;
        const thumbnailForSave =
            saveOverride?.thumbnailUrl ??
            (entity.thumbnail || firstImagePageUrl || undefined);

        if (!titleForSave.trim() || !contentForSave.trim()) {
            toast.warning(
                isFlipbookSave
                    ? 'Give your Flipbook a title before saving.'
                    : 'The scroll is empty! The ravens refuse to carry it.',
            );
            return;
        }

        const selectedCategory = categoriesData?.rows.find(
            c => c.name === (saveOverride?.categoryName ?? category)
        );
        const selectedSerie = seriesData?.rows.find(
            s => s.id?.toString() === serieId
        );

        const persistLocallyAsFlipbook = (notice: string) => {
            const localId =
                editPost?.id?.startsWith('local-flipbook-')
                    ? editPost.id
                    : generateFlipbookId('local-flipbook');
            const localPost: BlogPost = {
                id: localId,
                uuid: editPost?.uuid || localId,
                title: titleForSave.trim(),
                excerpt: descriptionForSave,
                content: contentForSave,
                contentType: 'FLIPBOOK',
                category: selectedCategory?.name || category || 'Design & Editorial',
                date: new Date().toLocaleDateString('en-US', {
                    month: 'short',
                    day: '2-digit',
                    year: 'numeric',
                }),
                author: editPost?.author || 'Cogito Press Studio',
                readTime: `${flipbookManifest.pages.length} pages`,
                thumbnail:
                    thumbnailForSave ||
                    'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1200&q=80',
                serieId: selectedSerie?.id?.toString() || serieId || undefined,
                status,
            };
            useLocalFlipbookStore.getState().saveLocalFlipbook(localPost);
            toast.success(notice);
            onPublish();
        };

        // If editing a local sandbox flipbook, save directly back to the local shelf
        if (isFlipbookSave && editPost?.id?.startsWith('local-flipbook-')) {
            persistLocallyAsFlipbook('Flipbook updated in Local Sandbox Shelf.');
            return;
        }

        const newBlog: Partial<BlogDto> = {
            title: titleForSave,
            description: descriptionForSave,
            content: contentForSave,
            contentType: contentTypeForSave,
            status: status === 'published' ? 'PUBLIC' : 'DRAFT',
            published: status === 'published',
            category: selectedCategory,
            serie: selectedSerie || undefined,
            thumbnailUrl: thumbnailForSave,
        };

        try {
            if (editPost && !Number.isNaN(Number(editPost.id))) {
                const updateDto: BlogDto = {
                    ...newBlog,
                    id: Number(editPost.id),
                    uuid: editPost.uuid,
                } as BlogDto;
                await updateBlogAsync(updateDto);
            } else {
                await createBlogAsync(newBlog);
            }
            onPublish();
        } catch {
            if (isFlipbookSave) {
                persistLocallyAsFlipbook(
                    'Saved to Local Flipbook Sandbox (backend FLIPBOOK enum unavailable or offline).',
                );
                return;
            }
            toast.error('Failed to save the scroll. Please try again.');
        }
    };

    const filteredItems = getFilteredItems();

    return {
        // Entity editor (uploads, blocknote, cover, title)
        ...entity,

        // Blog-specific form state
        editorMode,
        setEditorMode,
        flipbookManifest,
        setFlipbookManifest,
        category,
        setCategory,
        serieId,
        setSerieId,
        markdown,
        showPreview,
        setShowPreview,

        // Suggestion state
        suggestion,
        selectedIndex,
        setSelectedIndex,
        filteredItems,

        // Table tool
        showTableTool,
        setShowTableTool,
        tableConfig,
        setTableConfig,

        // Data
        categories,
        series,
        authors,
        posts,

        // Handlers
        handleInput,
        handleKeyDown,
        insertText,
        insertCodeBlock,
        insertTable,
        insertCallout,
        calloutType,
        setCalloutType,
        insertItem,
        handleSave,
    };
}
