import React, { useCallback, useEffect, useRef, useState } from 'react';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import '@/components/editor/editor.css';
import { BlockNoteView } from '@blocknote/mantine';
import {
    SuggestionMenuController,
    getDefaultReactSlashMenuItems,
    useCreateBlockNote,
} from '@blocknote/react';
import { filterSuggestionItems } from '@blocknote/core/extensions';
import { StickyNote, Loader2, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useCreateBatchPresignUpload } from '@/services/hooks/use-storage';
import { getPublicUrl } from '@/lib/env';
import {
    appEditorSchema,
    insertCalloutBlock,
    insertCodeBlock,
} from '@/components/editor/schema';
import { EditorToolbar } from '@/features/apps/blog/components/EditorToolbar';
import { BlogContentFacade } from '@/features/apps/blog/blog-content-facade';
import { BlogContentRenderer } from '@/features/apps/blog/components/BlogContentRenderer';
import { CALLOUT_CONFIG } from '@/features/apps/blog/config';

interface EventSummaryEditorProps {
    value: string;
    onChange: (value: string) => void;
    error?: string;
}

export const EventSummaryEditor: React.FC<EventSummaryEditorProps> = ({
    value,
    onChange,
    error,
}) => {
    const { mutateAsync: getBatchPresignedUrls } = useCreateBatchPresignUpload();
    const mediaInputRef = useRef<HTMLInputElement>(null);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const lastSerializedRef = useRef(value);
    const hasHydratedRef = useRef(false);

    const [isUploading, setIsUploading] = useState(false);
    const [showPreview, setShowPreview] = useState(false);
    const [showTableTool, setShowTableTool] = useState(false);
    const [tableConfig, setTableConfig] = useState({ rows: 3, cols: 3 });
    const [calloutType, setCalloutType] = useState('note');

    const uploadMediaFiles = useCallback(
        async (files: File[]): Promise<Array<{ url: string; key: string }>> => {
            if (files.length === 0) return [];
            const fileInfos = files.map(file => ({
                name: file.name.replace(/\.[^/.]+$/, ''),
                extension: file.name.split('.').pop() || '',
                contentType: file.type,
                size: file.size,
            }));
            const presignResponse = await getBatchPresignedUrls({
                files: fileInfos,
                path: 'events/',
            });
            const presignedDtos = presignResponse.data;
            await Promise.all(
                presignedDtos.map(async (dto, idx) => {
                    const res = await fetch(dto.url, {
                        method: 'PUT',
                        body: files[idx],
                        headers: {
                            'Content-Type': files[idx].type || 'application/octet-stream',
                            'x-amz-tagging': dto.tags,
                        },
                    });
                    if (!res.ok) {
                        throw new Error(`Upload failed (${res.status}) for ${files[idx].name}`);
                    }
                }),
            );
            return presignedDtos.map(dto => ({
                url: getPublicUrl(dto.url, dto.key),
                key: dto.key,
            }));
        },
        [getBatchPresignedUrls],
    );

    const editor = useCreateBlockNote(
        {
            schema: appEditorSchema,
            uploadFile: async (file: File) => {
                const uploaded = await uploadMediaFiles([file]);
                return uploaded[0].url;
            },
        },
        [],
    );

    // Hydrate initial value once on mount, and sync form changes outward
    useEffect(() => {
        if (!editor) return;

        if (!hasHydratedRef.current) {
            hasHydratedRef.current = true;
            if (value.trim()) {
                BlogContentFacade.hydrate(
                    editor,
                    value,
                    BlogContentFacade.detectContentType(value),
                );
                lastSerializedRef.current = BlogContentFacade.serialize(editor);
            }
        }

        const unsubscribe = editor.onChange(ed => {
            const serialized = BlogContentFacade.serialize(ed);
            lastSerializedRef.current = serialized;
            onChangeRef.current(serialized);
        });

        return () => {
            unsubscribe();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editor]);

    // Handle external form reset (e.g., after successfully filing a report)
    useEffect(() => {
        if (!editor) return;
        if (value === '' && lastSerializedRef.current !== '') {
            editor.replaceBlocks(editor.document, [{ type: 'paragraph' }]);
            lastSerializedRef.current = '';
        }
    }, [editor, value]);

    const handleInsertText = useCallback(
        (before: string, after = '') => {
            if (!editor) return;
            editor.focus();
            const snippet = `${before}${after}`;
            if (snippet) {
                editor.pasteText(snippet);
            }
        },
        [editor],
    );

    const handleInsertTable = useCallback(() => {
        if (!editor) return;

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

        editor.pasteMarkdown(`\n${headerRow}\n${dividerRow}${bodyRows}\n\n`);
        setShowTableTool(false);
    }, [editor, tableConfig]);

    const handleInsertCallout = useCallback(
        (type = calloutType) => {
            insertCalloutBlock(editor, type);
        },
        [editor, calloutType],
    );

    const handleInsertCodeBlock = useCallback(() => {
        insertCodeBlock(editor);
    }, [editor]);

    const handleMediaSelect = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const fileList = e.target.files;
            if (!fileList || fileList.length === 0) return;
            const files = Array.from(fileList);
            setIsUploading(true);
            try {
                const uploaded = await uploadMediaFiles(files);
                const referenceBlock = editor.getTextCursorPosition().block;
                const blocks = uploaded.map((item, index) => {
                    const file = files[index];
                    if (file.type.startsWith('image/')) {
                        return {
                            type: 'image' as const,
                            props: { url: item.url, name: file.name, caption: '' },
                        };
                    }
                    if (file.type.startsWith('video/')) {
                        return {
                            type: 'video' as const,
                            props: { url: item.url, name: file.name, caption: '' },
                        };
                    }
                    return {
                        type: 'file' as const,
                        props: { url: item.url, name: file.name, caption: '' },
                    };
                });
                editor.insertBlocks(blocks, referenceBlock, 'after');
            } catch {
                toast.error('Failed to upload media files. Please try again.');
            } finally {
                setIsUploading(false);
                if (e.target) e.target.value = '';
            }
        },
        [editor, uploadMediaFiles],
    );

    return (
        <div
            className={`flex flex-col border-2 ${
                error ? 'border-red-500' : 'border-stone-800'
            } bg-white shadow-retro-md transition-colors`}
        >
            <EditorToolbar
                insertText={handleInsertText}
                insertCodeBlock={handleInsertCodeBlock}
                insertTable={handleInsertTable}
                insertCallout={handleInsertCallout}
                calloutType={calloutType}
                setCalloutType={setCalloutType}
                onUploadMedia={() => mediaInputRef.current?.click()}
                showPreview={showPreview}
                setShowPreview={setShowPreview}
                showTableTool={showTableTool}
                setShowTableTool={setShowTableTool}
                tableConfig={tableConfig}
                setTableConfig={setTableConfig}
                showSocialTools={false}
            />

            <input
                type="file"
                ref={mediaInputRef}
                onChange={handleMediaSelect}
                accept="image/*,video/*,*/*"
                multiple
                className="hidden"
            />

            {isUploading && (
                <div className="flex items-center gap-2 px-4 py-1.5 bg-amber-50 border-b border-amber-200 text-xs font-bold text-amber-800">
                    <Loader2 size={12} className="animate-spin" />
                    Uploading media...
                </div>
            )}

            <div className="relative min-h-[260px] bg-white">
                <div className={showPreview ? 'hidden' : 'py-3'}>
                    <BlockNoteView editor={editor} theme="light">
                        <SuggestionMenuController
                            triggerCharacter="/"
                            getItems={async (query: string) =>
                                filterSuggestionItems(
                                    [
                                        ...getDefaultReactSlashMenuItems(editor),
                                        ...Object.entries(CALLOUT_CONFIG).map(
                                            ([key, cfg]) => ({
                                                title: `Callout: ${cfg.label}`,
                                                aliases: [
                                                    key,
                                                    'callout',
                                                    cfg.label.toLowerCase(),
                                                ],
                                                group: 'Callouts',
                                                icon: <StickyNote size={18} />,
                                                subtext: `Insert a ${cfg.label} callout block`,
                                                onItemClick: () => {
                                                    handleInsertCallout(key);
                                                },
                                            }),
                                        ),
                                    ],
                                    query,
                                )
                            }
                        />
                    </BlockNoteView>
                </div>

                {showPreview && (
                    <div className="min-h-[260px] p-5 bg-white">
                        {value.trim() ? (
                            <BlogContentRenderer
                                content={value}
                                contentType={BlogContentFacade.detectContentType(value)}
                                className="min-w-0"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center min-h-[220px] text-stone-300">
                                <FileText size={40} className="mb-3 opacity-30" />
                                <p className="font-mono text-xs">
                                    Nothing to preview yet…
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {error && (
                <p className="px-3 py-1 text-[9px] font-black text-red-600 uppercase border-t border-red-200 bg-red-50">
                    {error}
                </p>
            )}
        </div>
    );
};
