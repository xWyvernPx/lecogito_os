import React from 'react';
import { WindowDef, ContentItem } from '../../types';
import { RetroVideoPlayer } from '@/components/ui/RetroVideoPlayer';

interface VideoPlayerProps {
    win: WindowDef;
    contentItem: ContentItem;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ win, contentItem }) => (
    <RetroVideoPlayer
        src={contentItem.src || ''}
        title={contentItem.alt || win.title || 'Untitled Video'}
        subtitle="COGITO MEDIA DECK"
        className="h-full w-full"
    />
);
