import { describe, expect, it } from 'vitest';
import { isVideoEvidence } from '@/features/timeline/types';
import { mapMediaHighlights } from '@/features/timeline/hooks/use-timeline-real';
import type { MediaHighlightInformation } from '@/types/api';

describe('isVideoEvidence', () => {
    it('detects videos by explicit mediaType', () => {
        expect(isVideoEvidence({ url: 'https://cdn.example.com/file', mediaType: 'video' })).toBe(true);
        expect(isVideoEvidence({ url: 'https://cdn.example.com/file.mp4', mediaType: 'image' })).toBe(true);
    });

    it('detects videos by MIME contentType', () => {
        expect(isVideoEvidence({ url: 'https://cdn.example.com/blob', contentType: 'video/mp4' })).toBe(true);
        expect(isVideoEvidence({ url: 'https://cdn.example.com/blob', contentType: 'VIDEO/WEBM' })).toBe(true);
        expect(isVideoEvidence({ url: 'https://cdn.example.com/blob', contentType: 'image/png' })).toBe(false);
    });

    it('detects videos by URL extension ignoring query params and hash', () => {
        expect(isVideoEvidence({ url: 'https://s3.example.com/clip.MP4?sig=abc#t=2' })).toBe(true);
        expect(isVideoEvidence({ url: 'https://s3.example.com/clip.webm' })).toBe(true);
        expect(isVideoEvidence({ url: 'https://s3.example.com/photo.jpg?v=1' })).toBe(false);
        expect(isVideoEvidence({ url: '' })).toBe(false);
    });
});

describe('mapMediaHighlights', () => {
    it('returns empty array when undefined or empty', () => {
        expect(mapMediaHighlights(undefined)).toEqual([]);
        expect(mapMediaHighlights([])).toEqual([]);
    });

    it('maps image and video S3 metadata objects into EvidenceImage items', () => {
        const items: MediaHighlightInformation[] = [
            {
                url: 'https://s3.example.com/events/photo.jpg',
                name: 'crime-scene',
                objectKey: 'events/photo.jpg',
                contentType: 'image/jpeg',
                size: 1024,
                extension: 'jpg',
                highlight: true,
                gps: { x: 10.76, y: 106.66 },
            },
            {
                url: 'https://s3.example.com/events/clip.mp4',
                name: 'cctv-footage',
                objectKey: 'events/clip.mp4',
                contentType: 'video/mp4',
                size: 4096,
                extension: 'mp4',
                highlight: false,
            },
        ];

        expect(mapMediaHighlights(items)).toEqual([
            {
                url: 'https://s3.example.com/events/photo.jpg',
                caption: 'crime-scene',
                isHighlight: true,
                contentType: 'image/jpeg',
                mediaType: 'image',
                gps: { lat: 10.76, lng: 106.66 },
            },
            {
                url: 'https://s3.example.com/events/clip.mp4',
                caption: 'cctv-footage',
                isHighlight: false,
                contentType: 'video/mp4',
                mediaType: 'video',
                gps: undefined,
            },
        ]);
    });
});
