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
import { BlogContentFacade } from '../blog-content-facade';
import { useEntityEditor } from '@/components/editor/use-entity-editor';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

export function useBlogEditor(onPublish: () => void, editPost?: BlogPost) {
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
        if (editPost?.content) {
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
        if (!entity.blocknote) return;

        const currentBlock = entity.blocknote.getTextCursorPosition().block;
        const insertedBlocks = entity.blocknote.insertBlocks(
            [
                {
                    type: 'callout',
                    props: {
                        calloutType: type,
                        title: '',
                    },
                },
            ],
            currentBlock,
            'after',
        );

        if (insertedBlocks && insertedBlocks.length > 0) {
            entity.blocknote.setTextCursorPosition(insertedBlocks[0]);
        }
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

        const serialisedContent = entity.blocknote ? BlogContentFacade.serialize(entity.blocknote) : '';
        const titleForSave = saveOverride?.title ?? entity.title;
        const contentForSave = saveOverride?.content ?? serialisedContent;
        const contentTypeForSave = (saveOverride?.contentType ?? BlogContentFacade.WRITE_FORMAT) as BlogDto['contentType'];
        const descriptionForSave = saveOverride?.description ?? BlogContentFacade.toExcerpt(contentForSave, contentTypeForSave);
        const thumbnailForSave = saveOverride?.thumbnailUrl ?? (entity.thumbnail || undefined);

        if (!titleForSave.trim() || !contentForSave.trim()) {
            toast.warning('The scroll is empty! The ravens refuse to carry it.');
            return;
        }

        const selectedCategory = categoriesData?.rows.find(
            c => c.name === (saveOverride?.categoryName ?? category)
        );
        const selectedSerie = seriesData?.rows.find(
            s => s.id?.toString() === serieId
        );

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
            if (editPost) {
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
            toast.error('Failed to save the scroll. Please try again.');
        }
    };

    const filteredItems = getFilteredItems();

    return {
        // Entity editor (uploads, blocknote, cover, title)
        ...entity,

        // Blog-specific form state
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
        insertTable,
        insertCallout,
        calloutType,
        setCalloutType,
        insertItem,
        handleSave,
    };
}
