import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    Play,
    Pause,
    Volume2,
    VolumeX,
    RotateCcw,
    RotateCw,
    Maximize,
    Minimize,
    ExternalLink,
    Repeat,
    AlertTriangle,
    Film,
} from 'lucide-react';

export interface RetroVideoPlayerProps {
    src: string;
    title?: string;
    subtitle?: string;
    autoPlay?: boolean;
    defaultLoop?: boolean;
    className?: string;
}

const PLAYBACK_RATES = [0.5, 1, 1.5, 2] as const;

function formatTime(seconds: number): string {
    if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export const RetroVideoPlayer: React.FC<RetroVideoPlayerProps> = ({
    src,
    title = 'UNTITLED VIDEO',
    subtitle = 'COGITO MEDIA DECK',
    autoPlay = false,
    defaultLoop = false,
    className = '',
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [isLooping, setIsLooping] = useState(defaultLoop);
    const [playbackRate, setPlaybackRate] = useState<number>(1);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showHud, setShowHud] = useState(true);
    const [hasError, setHasError] = useState(false);

    const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

    // Reset playback state when source changes
    useEffect(() => {
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        setHasError(false);
    }, [src]);

    // Sync fullscreen state with browser events
    useEffect(() => {
        const onFullscreenChange = () => {
            setIsFullscreen(document.fullscreenElement === containerRef.current);
        };
        document.addEventListener('fullscreenchange', onFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
    }, []);

    const togglePlay = useCallback(() => {
        const video = videoRef.current;
        if (!video || hasError || !src) return;

        if (video.paused || video.ended) {
            const playPromise = video.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {
                    // Autoplay or playback rejected — keep paused state cleanly
                    setIsPlaying(false);
                });
            }
        } else {
            video.pause();
        }
    }, [hasError, src]);

    const skipBy = useCallback((deltaSeconds: number) => {
        const video = videoRef.current;
        if (!video) return;
        const maxTime = Number.isFinite(video.duration) && video.duration > 0
            ? video.duration
            : Number.MAX_SAFE_INTEGER;
        const next = Math.min(maxTime, Math.max(0, video.currentTime + deltaSeconds));
        video.currentTime = next;
        setCurrentTime(next);
    }, []);

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const video = videoRef.current;
        const pct = parseFloat(e.target.value);
        if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
        const nextTime = (pct / 100) * video.duration;
        video.currentTime = nextTime;
        setCurrentTime(nextTime);
    };

    const toggleMute = useCallback(() => {
        const video = videoRef.current;
        if (!video) return;
        const nextMuted = !isMuted;
        video.muted = nextMuted;
        setIsMuted(nextMuted);
    }, [isMuted]);

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const video = videoRef.current;
        const val = parseFloat(e.target.value);
        setVolume(val);
        if (video) {
            video.volume = val;
            video.muted = val === 0;
        }
        setIsMuted(val === 0);
    };

    const cycleSpeed = () => {
        const nextIdx = (PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]) + 1) % PLAYBACK_RATES.length;
        const nextRate = PLAYBACK_RATES[nextIdx];
        setPlaybackRate(nextRate);
        if (videoRef.current) {
            videoRef.current.playbackRate = nextRate;
        }
    };

    const toggleLoop = () => {
        const next = !isLooping;
        setIsLooping(next);
        if (videoRef.current) {
            videoRef.current.loop = next;
        }
    };

    const toggleFullscreen = useCallback(async () => {
        const el = containerRef.current;
        if (!el) return;
        try {
            if (document.fullscreenElement === el) {
                await document.exitFullscreen?.();
            } else {
                await el.requestFullscreen?.();
            }
        } catch {
            // Fullscreen unsupported or denied
        }
    }, []);

    const handleOpenExternal = () => {
        if (!src) return;
        window.open(src, '_blank', 'noopener,noreferrer');
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }
        switch (e.key) {
            case ' ':
            case 'k':
            case 'K':
                e.preventDefault();
                togglePlay();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                skipBy(-5);
                break;
            case 'ArrowRight':
                e.preventDefault();
                skipBy(5);
                break;
            case 'm':
            case 'M':
                e.preventDefault();
                toggleMute();
                break;
            case 'f':
            case 'F':
                e.preventDefault();
                void toggleFullscreen();
                break;
        }
    };

    return (
        <div
            ref={containerRef}
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onMouseEnter={() => setShowHud(true)}
            onMouseLeave={() => isPlaying && setShowHud(false)}
            className={`flex flex-col bg-os-bg border-2 border-os-border select-none font-sans outline-none focus-visible:ring-2 focus-visible:ring-os-accent ${className}`}
        >
            {/* Screen Viewport */}
            <div className="flex-1 min-h-0 relative bg-[#121212] flex items-center justify-center overflow-hidden">
                {!hasError && src ? (
                    <video
                        ref={videoRef}
                        src={src}
                        autoPlay={autoPlay}
                        loop={isLooping}
                        playsInline
                        preload="metadata"
                        onClick={togglePlay}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        onEnded={() => setIsPlaying(false)}
                        onLoadedMetadata={e => {
                            const dur = e.currentTarget.duration;
                            if (Number.isFinite(dur)) setDuration(dur);
                        }}
                        onTimeUpdate={e => {
                            const el = e.currentTarget;
                            setCurrentTime(el.currentTime || 0);
                            if (Number.isFinite(el.duration) && el.duration > 0) {
                                setDuration(el.duration);
                            }
                        }}
                        onError={() => {
                            setHasError(true);
                            setIsPlaying(false);
                        }}
                        className="w-full h-full object-contain cursor-pointer"
                    />
                ) : (
                    <div className="flex flex-col items-center justify-center gap-3 p-8 text-center font-mono">
                        <div className="w-12 h-12 border-2 border-red-700 bg-red-950/50 flex items-center justify-center text-red-400">
                            <AlertTriangle size={24} />
                        </div>
                        <p className="text-red-400 text-sm font-black uppercase tracking-widest">
                            SIGNAL LOST
                        </p>
                        <p className="text-stone-400 text-xs max-w-xs">
                            {src
                                ? 'Unable to load or decode this video source.'
                                : 'No video source provided.'}
                        </p>
                    </div>
                )}

                {/* Subtle CRT Scanline Overlay */}
                <div className="absolute inset-0 pointer-events-none opacity-[0.06] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.4)_2px,rgba(255,255,255,0.4)_3px)]" />

                {/* Top HUD Bar */}
                <div
                    className={`absolute top-0 left-0 right-0 px-3 py-2 bg-gradient-to-b from-black/85 via-black/50 to-transparent transition-opacity duration-200 ${
                        showHud || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                >
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="px-1.5 py-0.5 bg-[#1c1917] border border-stone-600 flex items-center gap-1.5 shrink-0">
                                <span
                                    className={`w-2 h-2 ${
                                        isPlaying ? 'bg-os-accent animate-pulse' : 'bg-stone-500'
                                    }`}
                                />
                                <Film size={11} className="text-stone-300" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-xs font-black text-white uppercase tracking-wider truncate font-mono">
                                    {title}
                                </h2>
                                <p className="text-[9px] font-mono text-stone-400 uppercase tracking-[0.18em]">
                                    {subtitle}
                                </p>
                            </div>
                        </div>
                        {src && (
                            <button
                                type="button"
                                onClick={handleOpenExternal}
                                title="Open video in new tab"
                                aria-label="Open video in new tab"
                                className="flex items-center gap-1 px-2 py-1 bg-os-window text-os-text border-2 border-os-border shadow-retro-sm text-[10px] font-black font-mono uppercase hover:bg-os-accent hover:text-white transition-colors shrink-0"
                            >
                                <ExternalLink size={11} />
                                <span className="hidden sm:inline">Open</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Center Square Play Trigger (paused state only) */}
                {!isPlaying && !hasError && src && (
                    <button
                        type="button"
                        onClick={togglePlay}
                        aria-label="Play video"
                        className="absolute z-10 w-16 h-16 bg-os-accent text-white border-2 border-os-border shadow-retro-md hover:bg-os-accentHover hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none flex items-center justify-center transition-all"
                    >
                        <Play size={28} fill="currentColor" className="ml-1" />
                    </button>
                )}
            </div>

            {/* Bottom Retro Deck Controls */}
            <div className="bg-os-bg border-t-2 border-os-border px-3 py-2.5 flex flex-col gap-2 shrink-0">
                {/* Seek Bar Row */}
                <div className="flex items-center gap-2.5">
                    <span className="text-[10px] font-mono font-bold text-os-text w-10 text-right tabular-nums">
                        {formatTime(currentTime)}
                    </span>
                    <div className="relative flex-1 h-4 flex items-center">
                        <div className="absolute inset-x-0 h-2.5 bg-os-window border-2 border-os-border overflow-hidden pointer-events-none">
                            <div
                                className="h-full bg-os-accent"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <input
                            type="range"
                            aria-label="Seek video"
                            min="0"
                            max="100"
                            step="0.1"
                            value={progress}
                            onChange={handleSeek}
                            className="relative z-10 w-full h-4 bg-transparent appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-os-border [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-os-window [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:bg-os-border [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-os-window [&::-moz-range-thumb]:rounded-none"
                        />
                    </div>
                    <span className="text-[10px] font-mono font-bold text-os-muted w-10 tabular-nums">
                        {formatTime(duration)}
                    </span>
                </div>

                {/* Buttons Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                            className="w-8 h-8 flex items-center justify-center bg-os-accent text-white border-2 border-os-border shadow-retro-sm hover:bg-os-accentHover active:translate-y-[1px] active:shadow-none transition-all"
                        >
                            {isPlaying ? (
                                <Pause size={14} fill="currentColor" />
                            ) : (
                                <Play size={14} fill="currentColor" className="ml-0.5" />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => skipBy(-10)}
                            aria-label="Rewind 10 seconds"
                            title="Back 10s"
                            className="h-8 px-2 flex items-center gap-1 bg-os-window text-os-text border-2 border-os-border shadow-retro-sm hover:bg-stone-200 active:translate-y-[1px] active:shadow-none transition-all text-[10px] font-mono font-bold"
                        >
                            <RotateCcw size={12} />
                            <span>10</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => skipBy(10)}
                            aria-label="Forward 10 seconds"
                            title="Forward 10s"
                            className="h-8 px-2 flex items-center gap-1 bg-os-window text-os-text border-2 border-os-border shadow-retro-sm hover:bg-stone-200 active:translate-y-[1px] active:shadow-none transition-all text-[10px] font-mono font-bold"
                        >
                            <span>10</span>
                            <RotateCw size={12} />
                        </button>

                        {/* Volume */}
                        <div className="flex items-center gap-1.5 ml-1">
                            <button
                                type="button"
                                onClick={toggleMute}
                                aria-label={isMuted ? 'Unmute' : 'Mute'}
                                title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                                className="w-8 h-8 flex items-center justify-center bg-os-window text-os-text border-2 border-os-border shadow-retro-sm hover:bg-stone-200 active:translate-y-[1px] active:shadow-none transition-all"
                            >
                                {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                            </button>
                            <input
                                type="range"
                                aria-label="Volume"
                                min="0"
                                max="1"
                                step="0.05"
                                value={isMuted ? 0 : volume}
                                onChange={handleVolumeChange}
                                className="w-16 h-2 bg-os-window border border-os-border appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:bg-os-border hover:[&::-webkit-slider-thumb]:bg-os-accent [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:bg-os-border [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-0"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={toggleLoop}
                            aria-label="Toggle loop"
                            aria-pressed={isLooping}
                            title={isLooping ? 'Loop On' : 'Loop Off'}
                            className={`w-8 h-8 flex items-center justify-center border-2 border-os-border shadow-retro-sm active:translate-y-[1px] active:shadow-none transition-all ${
                                isLooping
                                    ? 'bg-os-accent text-white'
                                    : 'bg-os-window text-os-text hover:bg-stone-200'
                            }`}
                        >
                            <Repeat size={13} />
                        </button>
                        <button
                            type="button"
                            onClick={cycleSpeed}
                            aria-label="Playback speed"
                            title="Cycle playback speed"
                            className="h-8 min-w-[44px] px-2 bg-os-window text-os-text border-2 border-os-border shadow-retro-sm hover:bg-stone-200 active:translate-y-[1px] active:shadow-none transition-all text-[11px] font-mono font-black tabular-nums"
                        >
                            {playbackRate}x
                        </button>
                        <button
                            type="button"
                            onClick={() => void toggleFullscreen()}
                            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                            className="w-8 h-8 flex items-center justify-center bg-os-window text-os-text border-2 border-os-border shadow-retro-sm hover:bg-stone-200 active:translate-y-[1px] active:shadow-none transition-all"
                        >
                            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
