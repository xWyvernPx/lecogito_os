import React, { useEffect, useRef, useState } from 'react';
import { Film, Play, Pause, Volume2, VolumeX, AlertTriangle } from 'lucide-react';
import { RetroVideoPlayer } from '@/components/ui/RetroVideoPlayer';
import type { FlipbookVideoConfig } from '../types';
import { useResolvedFlipbookAsset } from '../store';

interface FlipbookVideoFrameProps {
    config: FlipbookVideoConfig;
    /** Auto-pauses video whenever host page is flipped away */
    isActive: boolean;
    /** Compact player for pinned overlay frames; full RetroVideoPlayer for full-page spreads */
    compact?: boolean;
    className?: string;
}

export const FlipbookVideoFrame: React.FC<FlipbookVideoFrameProps> = ({
    config,
    isActive,
    compact = false,
    className = '',
}) => {
    const { url: resolvedSrc } = useResolvedFlipbookAsset(config.src);
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(config.muted ?? false);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        setHasError(false);
        setIsPlaying(false);
    }, [resolvedSrc]);

    // Pause compact video automatically when turning away from the spread
    useEffect(() => {
        if (!isActive && videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
        }
    }, [isActive]);

    // Full-page video spread reuses Cogito OS's RetroVideoPlayer
    if (!compact) {
        if (!isActive) {
            return (
                <div
                    className={`w-full h-full bg-[#121212] flex flex-col items-center justify-center text-stone-300 p-6 text-center select-none ${className}`}
                >
                    <Film size={32} className="text-os-accent mb-2" />
                    <p className="font-mono text-xs font-bold uppercase tracking-wider">
                        {config.title || 'Video Spread'}
                    </p>
                    <p className="font-mono text-[10px] text-stone-500 mt-1">
                        {config.subtitle || 'Turn to this page to play'}
                    </p>
                </div>
            );
        }

        return (
            <div
                onPointerDown={e => e.stopPropagation()}
                onMouseDown={e => e.stopPropagation()}
                className={`w-full h-full ${className}`}
            >
                <RetroVideoPlayer
                    src={resolvedSrc}
                    title={config.title || 'VIDEO FEATURE'}
                    subtitle={config.subtitle || 'FLIPBOOK CINEMA DECK'}
                    defaultLoop={config.loop ?? false}
                    className="w-full h-full border-0"
                />
            </div>
        );
    }

    // Compact pinned video overlay frame
    const togglePlay = () => {
        const el = videoRef.current;
        if (!el || !resolvedSrc || hasError) return;
        if (el.paused || el.ended) {
            void el.play().catch(() => setIsPlaying(false));
        } else {
            el.pause();
        }
    };

    const toggleMute = () => {
        const el = videoRef.current;
        const next = !isMuted;
        setIsMuted(next);
        if (el) el.muted = next;
    };

    return (
        <div
            onPointerDown={e => e.stopPropagation()}
            onMouseDown={e => e.stopPropagation()}
            className={`relative w-full h-full bg-[#121212] border-2 border-stone-900 shadow-retro-sm overflow-hidden select-none flex flex-col ${className}`}
        >
            <div className="relative flex-1 min-h-0 flex items-center justify-center bg-black">
                {resolvedSrc && !hasError ? (
                    <video
                        ref={videoRef}
                        src={resolvedSrc}
                        poster={config.poster}
                        loop={config.loop ?? true}
                        muted={isMuted}
                        playsInline
                        preload="metadata"
                        onClick={togglePlay}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        onEnded={() => setIsPlaying(false)}
                        onError={() => setHasError(true)}
                        className="w-full h-full object-cover cursor-pointer"
                    />
                ) : (
                    <div className="flex flex-col items-center justify-center p-3 text-center font-mono text-stone-400">
                        <AlertTriangle size={18} className="text-os-accent mb-1" />
                        <span className="text-[10px] font-bold text-stone-200">
                            {resolvedSrc ? 'Video unavailable' : 'Add video source'}
                        </span>
                    </div>
                )}

                {!isPlaying && resolvedSrc && !hasError && (
                    <button
                        type="button"
                        onClick={togglePlay}
                        aria-label="Play video overlay"
                        className="absolute z-10 w-10 h-10 bg-os-accent text-white border-2 border-stone-900 shadow-retro-sm hover:bg-os-accentHover flex items-center justify-center transition-transform hover:scale-105"
                    >
                        <Play size={16} fill="currentColor" className="ml-0.5" />
                    </button>
                )}
            </div>

            {/* Compact Control Footer */}
            <div className="px-2 py-1 bg-[#1c1917] border-t border-stone-700 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                        className="p-1 text-stone-200 hover:text-os-accent transition-colors shrink-0"
                    >
                        {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                    </button>
                    <span className="font-mono text-[10px] text-stone-200 truncate">
                        {config.title || 'Video Clip'}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="p-1 text-stone-300 hover:text-white transition-colors shrink-0"
                >
                    {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                </button>
            </div>
        </div>
    );
};
