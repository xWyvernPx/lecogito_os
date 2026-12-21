import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EvidencePanel } from '@/features/apps/event-editor/components/EvidencePanel';
import type { UploadableImage } from '@/features/apps/event-editor/hooks/use-event-editor';

const makeBaseProps = (images: UploadableImage[] = []) => ({
    status: 'CLASSIFIED' as const,
    setStatus: vi.fn(),
    published: false,
    setPublished: vi.fn(),
    images,
    isDragging: false,
    isUploading: false,
    fileInputRef: { current: null },
    handleFileSelect: vi.fn(),
    handleDragOver: vi.fn(),
    handleDragLeave: vi.fn(),
    handleDrop: vi.fn(),
    removeImage: vi.fn(),
    toggleHighlight: vi.fn(),
    useImageGPS: vi.fn(),
    updateCaption: vi.fn(),
});

describe('EvidencePanel', () => {
    it('supports both image and video uploads in the Evidence Media panel', () => {
        const { container } = render(<EvidencePanel {...makeBaseProps()} />);

        expect(screen.getByText('Evidence Media')).toBeInTheDocument();
        const input = container.querySelector('input[type="file"]');
        expect(input).toHaveAttribute('accept', 'image/*,video/*');
    });

    it('renders video evidence with a VIDEO badge and opens/closes the preview modal', () => {
        const videoItem: UploadableImage = {
            url: 'https://s3.example.com/events/cctv.mp4',
            previewUrl: 'blob:http://localhost/cctv',
            caption: 'CCTV Footage',
            isHighlight: false,
            mediaType: 'video',
            contentType: 'video/mp4',
            uploadStatus: 'done',
            name: 'cctv',
            extension: 'mp4',
            size: 2048,
        };

        render(<EvidencePanel {...makeBaseProps([videoItem])} />);

        expect(screen.getByText('VIDEO')).toBeInTheDocument();
        expect(screen.getByText('✓ STORED')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Preview video CCTV Footage' }));
        expect(screen.getByRole('dialog', { name: 'Evidence video preview' })).toBeInTheDocument();
        expect(screen.getByText('EVIDENCE PREVIEW')).toBeInTheDocument();

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: 'Evidence video preview' })).not.toBeInTheDocument();
    });
});
