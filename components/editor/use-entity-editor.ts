import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useCreateBatchPresignUpload } from '@/services/hooks/use-storage';
import { getPublicUrl } from '@/lib/env';
import { useCreateBlockNote } from '@blocknote/react';
import { BlockNoteSchema, defaultStyleSpecs, defaultBlockSpecs } from '@blocknote/core';
import { ReactCalloutBlock } from '@/features/apps/blog/blocks/Callout/block';

export interface EntityEditorOptions {
    uploadPath: string;
    initialTitle?: string;
    initialThumbnail?: string | null;
}

export function useEntityEditor(options: EntityEditorOptions) {
    const { uploadPath, initialTitle = '', initialThumbnail = null } = options;

    const { mutateAsync: getBatchPresignedUrls } = useCreateBatchPresignUpload();

    const [title, setTitle] = useState(initialTitle);
    const [thumbnail, setThumbnail] = useState<string | null>(initialThumbnail);
    const [isUploading, setIsUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const mediaInputRef = useRef<HTMLInputElement>(null);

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
                    path: uploadPath,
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

    const _uploadFile = useCallback(
        async (file: File): Promise<{ url: string; key: string }> => {
            const fileInfo = {
                name: file.name.replace(/\.[^/.]+$/, ''),
                extension: file.name.split('.').pop() || '',
                contentType: file.type,
                size: file.size,
            };
            const response = await getBatchPresignedUrls({ files: [fileInfo], path: uploadPath });
            const dto = response.data[0];
            await fetch(dto.url, {
                method: 'PUT',
                body: file,
                headers: {
                    'Content-Type': file.type,
                    'x-amz-tagging': dto.tags,
                },
            });
            return { url: getPublicUrl(dto.url, dto.key), key: dto.key };
        },
        [getBatchPresignedUrls, uploadPath]
    );

    const uploadThumbnail = useCallback(
        async (file: File): Promise<string> => {
            setIsUploading(true);
            const temporaryPreview = URL.createObjectURL(file);
            setThumbnail(temporaryPreview);
            try {
                const { url } = await _uploadFile(file);
                setThumbnail(url);
                return url;
            } catch (error) {
                toast.error('Failed to upload cover image. Please try again.');
                setThumbnail(null);
                throw error;
            } finally {
                setIsUploading(false);
                setTimeout(() => URL.revokeObjectURL(temporaryPreview), 1000);
            }
        },
        [_uploadFile]
    );

    const uploadMediaFiles = useCallback(
        async (files: File[]): Promise<Array<{ url: string; key: string }>> => {
            if (files.length === 0) return [];
            const fileInfos = files.map(file => ({
                name: file.name.replace(/\.[^/.]+$/, ''),
                extension: file.name.split('.').pop() || '',
                contentType: file.type,
                size: file.size,
            }));
            const presignResponse = await getBatchPresignedUrls({ files: fileInfos, path: uploadPath });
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
        [getBatchPresignedUrls, uploadPath]
    );

    const handleThumbnailSelect = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            if (e.target.files?.[0]) {
                const file = e.target.files[0];
                if (file.type.startsWith('image/')) {
                    await uploadThumbnail(file);
                } else {
                    toast.warning('Please select an image file.');
                }
            }
            e.target.value = '';
        },
        [uploadThumbnail]
    );

    const handleMediaSelect = useCallback(
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const fileList = e.target.files;
            if (!fileList || fileList.length === 0) return;
            const files = Array.from(fileList);
            setIsUploading(true);
            try {
                const uploaded = await uploadMediaFiles(files);
                if (blocknote) {
                    const referenceBlock = blocknote.getTextCursorPosition().block;
                    const blocks = uploaded.map((item, index) => {
                        const file = files[index];
                        if (file.type.startsWith('image/')) {
                            return { type: 'image' as const, props: { url: item.url, name: file.name, caption: '' } };
                        } else if (file.type.startsWith('video/')) {
                            return { type: 'video' as const, props: { url: item.url, name: file.name, caption: '' } };
                        } else {
                            return { type: 'file' as const, props: { url: item.url, name: file.name, caption: '' } };
                        }
                    });
                    blocknote.insertBlocks(blocks, referenceBlock, 'after');
                }
            } catch {
                toast.error('Failed to upload media files. Please try again.');
            } finally {
                setIsUploading(false);
                if (e.target) e.target.value = '';
            }
        },
        [blocknote, uploadMediaFiles]
    );

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback(
        async (e: React.DragEvent) => {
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
        },
        [uploadThumbnail]
    );

    return {
        title,
        setTitle,
        thumbnail,
        setThumbnail,
        blocknote,
        fileInputRef,
        mediaInputRef,
        isUploading,
        isDragging,
        uploadThumbnail,
        uploadMediaFiles,
        handleThumbnailSelect,
        handleMediaSelect,
        handleDragOver,
        handleDragLeave,
        handleDrop,
    };
}
