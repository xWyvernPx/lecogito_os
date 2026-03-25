import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
import { useCreateBatchPresignUpload } from '@/services/hooks/use-storage';
import { getPublicUrl } from '@/lib/env';
import { DEFAULT_SEARCH_REQUEST } from '../utils';
import { BlogContentFacade } from '../blog-content-facade';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteSchema, defaultStyleSpecs, defaultBlockSpecs } from '@blocknote/core';
import { ReactCalloutBlock } from '../blocks/Callout/block';
import type { BlockNoteEditor } from '@blocknote/core';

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
    const { mutateAsync: getBatchPresignedUrls } = useCreateBatchPresignUpload();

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

    // ── Form state ──────────────────────────────────────────────────────
    const [title, setTitle] = useState(editPost?.title ?? '');
    const [category, setCategory] = useState(editPost?.category ?? '');
    const [serieId, setSerieId] = useState(editPost?.serieId ?? '');
    // markdown is derived from the editor (display/preview only); content is stored as BLOCK JSON
    const [markdown, setMarkdown] = useState('');
    const [thumbnail, setThumbnail] = useState<string | null>(editPost?.thumbnail ?? null);
    const [showPreview, setShowPreview] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const blocknote = useCreateBlockNote(
        {
            schema: BlockNoteSchema.create({
                blockSpecs: {
                    ...defaultBlockSpecs,
                    callout: ReactCalloutBlock(),
                },
                styleSpecs: defaultStyleSpecs,
            }),
            uploadFile: async (file: File) => {
                const nameParts = file.name.split('.');
                const extension = nameParts.pop() || '';
                const response = await getBatchPresignedUrls({
                    files: [
                        {
                            name: nameParts.join('.') || file.name,
                            extension,
                            contentType: file.type,
                            size: file.size,
                        },
                    ],
                    path: 'blogs/',
                });
                const dto = response.data[0];
                await fetch(dto.url, {
                    method: 'PUT',
                    body: file,
                    headers: {
                        'Content-Type': file.type,
                        'x-amz-tagging': dto.tags,
                    },
                });
                return getPublicUrl(dto.url, dto.key);
            },
        },
        []
    );
    const fileInputRef = useRef<HTMLInputElement>(null);
    const mediaInputRef = useRef<HTMLInputElement>(null);

    // ── Suggestion state ────────────────────────────────────────────────
    const [suggestion, setSuggestion] = useState<SuggestionState>(EMPTY_SUGGESTION);
    const [selectedIndex, setSelectedIndex] = useState(0);

    // ── Table tool state ────────────────────────────────────────────────
    const [showTableTool, setShowTableTool] = useState(false);
    const [tableConfig, setTableConfig] = useState({ rows: 3, cols: 3 });

    // ── Drag state ──────────────────────────────────────────────────────
    const [isDragging, setIsDragging] = useState(false);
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
        if (!blocknote) return;

        // Hydrate editor from editPost content (supports BLOCK JSON and legacy Markdown)
        if (editPost?.content) {
            BlogContentFacade.hydrate(blocknote, editPost.content, editPost.contentType);
        }

        // Keep markdown in sync for the preview pane
        const unsubscribe = blocknote.onChange(editor => {
            setMarkdown(BlogContentFacade.toMarkdown(editor));
        });

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [blocknote]);

    // ── Helpers ─────────────────────────────────────────────────────────

    const uploadThumbnail = useCallback(
        async (file: File) => {
            setIsUploading(true);
            const temporaryPreview = URL.createObjectURL(file);
            setThumbnail(temporaryPreview);

            try {
                const fileInfo = {
                    name: file.name.replace(/\.[^/.]+$/, ''),
                    extension: file.name.split('.').pop() || '',
                    contentType: file.type,
                    size: file.size,
                };

                const response = await getBatchPresignedUrls({ files: [fileInfo], path: 'blogs/' });
                const dto = response.data[0];

                await fetch(dto.url, {
                    method: 'PUT',
                    body: file,
                    headers: {
                        'Content-Type': file.type,
                        'x-amz-tagging': dto.tags,
                    },
                });

                const publicUrl = getPublicUrl(dto.url, dto.key);
                setThumbnail(publicUrl);
                return publicUrl;
            } catch (error) {
                toast.error('Failed to upload cover image. Please try again.');
                setThumbnail(null);
                throw error;
            } finally {
                setIsUploading(false);
                setTimeout(() => URL.revokeObjectURL(temporaryPreview), 1000);
            }
        },
        [getBatchPresignedUrls]
    );

    const uploadMediaFiles = useCallback(
        async (files: File[], path: string): Promise<Array<{ url: string; key: string }>> => {
            if (files.length === 0) return [];

            const fileInfos = files.map(file => {
                const nameParts = file.name.split('.');
                const extension = nameParts.pop() || '';
                return {
                    name: nameParts.join('.') || file.name,
                    extension,
                    contentType: file.type,
                    size: file.size,
                };
            });

            const presignResponse = await getBatchPresignedUrls({ files: fileInfos, path });
            const presignedDtos = presignResponse.data;

            await Promise.all(
                presignedDtos.map((dto, idx) =>
                    fetch(dto.url, {
                        method: 'PUT',
                        body: files[idx],
                        headers: {
                            'Content-Type': files[idx].type,
                            'x-amz-tagging': dto.tags,
                        },
                    })
                )
            );

            return presignedDtos.map(dto => ({ url: getPublicUrl(dto.url, dto.key), key: dto.key }));
        },
        [getBatchPresignedUrls]
    );

    const handleMediaSelect = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const fileList = e.target.files;
            if (!fileList || fileList.length === 0) return;

            const files = Array.from(fileList);
            setIsUploading(true);
            try {
                const uploaded = await uploadMediaFiles(files, 'blogs/');

                if (blocknote) {
                    const referenceBlock = blocknote.getTextCursorPosition().block;
                    const blocks = uploaded.map((item, index) => {
                        const file = files[index];
                        if (file.type.startsWith('image/')) {
                            return {
                                type: 'image' as const,
                                props: { url: item.url, name: file.name, caption: '' },
                            };
                        } else if (file.type.startsWith('video/')) {
                            return {
                                type: 'video' as const,
                                props: { url: item.url, name: file.name, caption: '' },
                            };
                        } else {
                            return {
                                type: 'file' as const,
                                props: { url: item.url, name: file.name, caption: '' },
                            };
                        }
                    });
                    blocknote.insertBlocks(blocks, referenceBlock, 'after');
                }
            } catch (error) {
                toast.error('Failed to upload media files. Please try again.');
            } finally {
                setIsUploading(false);
                if (e.target) {
                    e.target.value = '';
                }
            }
        },
        [blocknote, uploadMediaFiles]
    );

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
        if (blocknote) {
            blocknote.pasteMarkdown(text);
        }
        setSuggestion(EMPTY_SUGGESTION);
    };

    const insertItem = (item: string, type: SuggestionType) => {
        if (!blocknote) return;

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

        blocknote.pasteMarkdown(newText);
    };

    const handleKeyDown = (_e: React.KeyboardEvent) => {
        // No-op for BlockNote integration; suggestion is handled by BlockNote built-in support.
    };

    const insertText = (before: string, after: string = '') => {
        if (!blocknote) return;

        // Ensure editor has focus before inserting – clicking a toolbar button
        // steals focus from the editor, which prevents pasteText from landing at
        // the cursor position and prevents SuggestionMenuController from opening.
        blocknote.focus();

        const snippet = `${before}${after}`;
        if (snippet) {
            blocknote.pasteText(snippet);
        }
    };

    const insertCallout = (type = calloutType) => {
        if (!blocknote) return;

        const currentBlock = blocknote.getTextCursorPosition().block;
        const insertedBlocks = blocknote.insertBlocks(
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
            blocknote.setTextCursorPosition(insertedBlocks[0]);
        }
    };

    const insertTable = () => {
        if (!blocknote) return;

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
        blocknote.pasteMarkdown(tableMarkdown);
        setShowTableTool(false);
    };

    // ── Image handling ──────────────────────────────────────────────────

    const handleThumbnailSelect = async (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        if (e.target.files?.[0]) {
            const file = e.target.files[0];
            if (file.type.startsWith('image/')) {
                await uploadThumbnail(file);
            } else {
                toast.warning('Please select an image file.');
            }
        }
        e.target.value = '';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.[0]) {
            const file = e.dataTransfer.files[0];
            if (file.type.startsWith('image/')) {
                await uploadThumbnail(file);
            } else {
                toast.warning('Please drop an image file.');
            }
        }
    };

    // ── Save ────────────────────────────────────────────────────────────

    const handleSave = async (status: 'published' | 'draft') => {
        if (isUploading) {
            toast.warning('Image upload in progress', {
                description: 'Please wait for cover image upload to finish before saving.',
            });
            return;
        }

        const serialisedContent = blocknote ? BlogContentFacade.serialize(blocknote) : '';

        if (!title.trim() || !markdown.trim()) {
            toast.warning('The scroll is empty! The ravens refuse to carry it.');
            return;
        }

        const selectedCategory = categoriesData?.rows.find(
            c => c.name === category
        );
        const selectedSerie = seriesData?.rows.find(
            s => s.id?.toString() === serieId
        );

        const newBlog: Partial<BlogDto> = {
            title,
            description: BlogContentFacade.toExcerpt(serialisedContent, BlogContentFacade.WRITE_FORMAT),
            content: serialisedContent,
            contentType: BlogContentFacade.WRITE_FORMAT,
            status: status === 'published' ? 'PUBLIC' : 'DRAFT',
            published: status === 'published',
            category: selectedCategory,
            serie: selectedSerie || undefined,
            thumbnailUrl: thumbnail || undefined,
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
        // Form state
        title,
        setTitle,
        category,
        setCategory,
        serieId,
        setSerieId,
        markdown,
        showPreview,
        setShowPreview,
        thumbnail,
        setThumbnail,
        blocknote,
        fileInputRef,
        mediaInputRef,
        isDragging,
        isUploading,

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
        handleThumbnailSelect,
        handleMediaSelect,
        handleDragOver,
        handleDragLeave,
        handleDrop,
    };
}
