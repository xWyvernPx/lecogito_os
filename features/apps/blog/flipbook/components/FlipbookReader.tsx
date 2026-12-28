import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    BookOpen,
    Box,
    ChevronLeft,
    ChevronRight,
    Film,
    FileText,
    LayoutGrid,
    Maximize2,
    Minimize2,
    Moon,
    Sun,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import {
    FLIPBOOK_ASPECT_RATIOS,
    type FlipbookCoverMaterial,
    type FlipbookManifest,
    type FlipbookPage,
    type FlipbookSpreadMode,
    type FlipbookTheme,
} from '../types';
import { FlipbookPageSurface } from './FlipbookPageSurface';
import { getLeatherMaterial, LEATHER_GRAIN_SVG_URI } from './LeatherCoverSurface';
import {
    computeDragFlipProgress,
    easeInOutCubic,
    easeOutCubic,
    shouldCommitFlip,
    type FlipDirection,
} from '../flip-physics';

export interface FlipbookReaderProps {
    manifest: FlipbookManifest;
    title?: string;
    activePageRequest?: { pageIndex: number; seq: number } | null;
    onPageChange?: (pageIndex: number) => void;
    className?: string;
}

interface SpreadDescriptor {
    pageIndices: number[];
}

function buildSpreads(pageCount: number, mode: FlipbookSpreadMode): SpreadDescriptor[] {
    if (pageCount <= 0) return [];
    if (mode === 'single' || pageCount === 1) {
        return Array.from({ length: pageCount }, (_, i) => ({ pageIndices: [i] }));
    }

    // Authentic hardcover pairing: Closed Front Cover [0], then spreads [1,2], [3,4], ..., solo back cover if even count
    const spreads: SpreadDescriptor[] = [{ pageIndices: [0] }];
    for (let i = 1; i < pageCount; i += 2) {
        if (i + 1 < pageCount) {
            spreads.push({ pageIndices: [i, i + 1] });
        } else {
            spreads.push({ pageIndices: [i] });
        }
    }
    return spreads;
}

function findSpreadForPage(spreads: SpreadDescriptor[], pageIndex: number): number {
    const idx = spreads.findIndex(s => s.pageIndices.includes(pageIndex));
    return idx >= 0 ? idx : 0;
}

interface ActiveTurnState {
    direction: FlipDirection;
    fromSpreadIdx: number;
    toSpreadIdx: number;
    /** Normalized flip progress 0..1 driven directly by cursor/touch or rAF spring */
    progress: number;
    /** Vertical grab point 0 (top) .. 1 (bottom) for realistic corner-lift angle */
    grabYNorm: number;
    isDragging: boolean;
}

interface DragTrackingSession {
    pointerId: number;
    direction: FlipDirection;
    fromSpreadIdx: number;
    toSpreadIdx: number;
    grabStartX: number;
    grabStartY: number;
    grabYNorm: number;
    bookLeft: number;
    bookWidth: number;
    pageWidth: number;
    startTime: number;
    lastX: number;
    lastTime: number;
    velocityPxPerMs: number;
    maxMovedPx: number;
    startedOnEdge: boolean;
    hasActivatedTurn: boolean;
}

export const FlipbookReader: React.FC<FlipbookReaderProps> = ({
    manifest,
    title,
    activePageRequest,
    onPageChange,
    className = '',
}) => {
    const pages = manifest.pages;
    const stageWrapperRef = useRef<HTMLDivElement>(null);
    const bookStageRef = useRef<HTMLDivElement>(null);

    const [containerWidth, setContainerWidth] = useState(920);
    const [preferredSpreadMode, setPreferredSpreadMode] = useState<FlipbookSpreadMode>(
        manifest.settings.defaultSpreadMode,
    );
    const [deskTheme, setDeskTheme] = useState<FlipbookTheme>(manifest.settings.theme);
    const [zoom, setZoom] = useState<number>(1);
    const [showFilmstrip, setShowFilmstrip] = useState<boolean>(false);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [spreadIdx, setSpreadIdx] = useState<number>(0);

    // Unified turn state (powers live cursor/touch drag AND smooth spring animations)
    const [activeTurn, setActiveTurn] = useState<ActiveTurnState | null>(null);
    // Hover corner peel state for Issuu-style grab affordance
    const [hoverCorner, setHoverCorner] = useState<{
        side: 'left' | 'right';
        yNorm: number;
    } | null>(null);

    const rafIdRef = useRef<number | null>(null);
    const dragSessionRef = useRef<DragTrackingSession | null>(null);
    const activeTurnRef = useRef<ActiveTurnState | null>(null);
    activeTurnRef.current = activeTurn;

    const coverMaterial: FlipbookCoverMaterial =
        manifest.settings.coverMaterial ?? 'espresso-leather';
    const leatherPalette = getLeatherMaterial(coverMaterial);

    // Sync settings when manifest settings change (e.g. in Composer live preview)
    useEffect(() => {
        setPreferredSpreadMode(manifest.settings.defaultSpreadMode);
    }, [manifest.settings.defaultSpreadMode]);

    useEffect(() => {
        setDeskTheme(manifest.settings.theme);
    }, [manifest.settings.theme]);

    // Observe container width for responsive adaptation
    useEffect(() => {
        const el = stageWrapperRef.current;
        if (!el) return;
        const ro = new ResizeObserver(entries => {
            const w = entries[0]?.contentRect.width;
            if (w && w > 0) {
                setContainerWidth(w);
            }
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, [isFullscreen]);

    const effectiveSpreadMode: FlipbookSpreadMode = useMemo(() => {
        if (containerWidth < 680) return 'single';
        return preferredSpreadMode;
    }, [containerWidth, preferredSpreadMode]);

    const spreads = useMemo(
        () => buildSpreads(pages.length, effectiveSpreadMode),
        [pages.length, effectiveSpreadMode],
    );

    // Keep spreadIdx in bounds when pages or mode change
    useEffect(() => {
        setSpreadIdx(prev => Math.max(0, Math.min(prev, Math.max(0, spreads.length - 1))));
    }, [spreads.length]);

    const cancelRaf = useCallback(() => {
        if (rafIdRef.current !== null) {
            cancelAnimationFrame(rafIdRef.current);
            rafIdRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => cancelRaf();
    }, [cancelRaf]);

    const currentSpread = spreads[spreadIdx] ?? { pageIndices: [] };
    const firstActivePageIndex = currentSpread.pageIndices[0] ?? 0;

    useEffect(() => {
        onPageChange?.(firstActivePageIndex);
    }, [firstActivePageIndex, onPageChange]);

    // Handle external TOC chapter jump requests
    useEffect(() => {
        if (!activePageRequest) return;
        const target = findSpreadForPage(spreads, activePageRequest.pageIndex);
        cancelRaf();
        dragSessionRef.current = null;
        setActiveTurn(null);
        setSpreadIdx(target);
    }, [activePageRequest, spreads, cancelRaf]);

    const prefersReducedMotion = useCallback(() => {
        if (typeof window === 'undefined') return false;
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }, []);

    /**
     * Smoothly animate the current activeTurn from startProgress -> targetProgress (0 or 1).
     */
    const animateTurnTo = useCallback(
        (
            baseTurn: Omit<ActiveTurnState, 'isDragging'>,
            targetProgress: 0 | 1,
            useInOut = false,
        ) => {
            cancelRaf();
            const startProgress = baseTurn.progress;
            const distance = Math.abs(targetProgress - startProgress);

            if (distance < 0.005 || prefersReducedMotion()) {
                if (targetProgress === 1) {
                    setSpreadIdx(baseTurn.toSpreadIdx);
                }
                setActiveTurn(null);
                return;
            }

            const durationMs = Math.max(200, Math.min(540, Math.round(distance * 520)));
            const startTime = performance.now();
            const easing = useInOut ? easeInOutCubic : easeOutCubic;

            const tick = (now: number) => {
                const elapsed = now - startTime;
                const tNorm = Math.min(1, elapsed / durationMs);
                const eased = easing(tNorm);
                const nextProgress = startProgress + (targetProgress - startProgress) * eased;

                if (tNorm >= 1) {
                    rafIdRef.current = null;
                    if (targetProgress === 1) {
                        setSpreadIdx(baseTurn.toSpreadIdx);
                    }
                    setActiveTurn(null);
                    return;
                }

                setActiveTurn({
                    ...baseTurn,
                    progress: nextProgress,
                    isDragging: false,
                });
                rafIdRef.current = requestAnimationFrame(tick);
            };

            setActiveTurn({
                ...baseTurn,
                isDragging: false,
            });
            rafIdRef.current = requestAnimationFrame(tick);
        },
        [cancelRaf, prefersReducedMotion],
    );

    const goToSpread = useCallback(
        (targetIdx: number, animate = true) => {
            const clamped = Math.max(0, Math.min(spreads.length - 1, targetIdx));
            if (clamped === spreadIdx) return;

            cancelRaf();
            dragSessionRef.current = null;
            setHoverCorner(null);

            const isAdjacent = Math.abs(clamped - spreadIdx) === 1;
            if (!animate || !isAdjacent || prefersReducedMotion()) {
                setActiveTurn(null);
                setSpreadIdx(clamped);
                return;
            }

            const direction: FlipDirection = clamped > spreadIdx ? 'next' : 'prev';
            animateTurnTo(
                {
                    direction,
                    fromSpreadIdx: spreadIdx,
                    toSpreadIdx: clamped,
                    progress: 0,
                    grabYNorm: 0.55,
                },
                1,
                true,
            );
        },
        [spreads.length, spreadIdx, cancelRaf, prefersReducedMotion, animateTurnTo],
    );

    const handleNext = useCallback(() => {
        goToSpread(spreadIdx + 1, true);
    }, [goToSpread, spreadIdx]);

    const handlePrev = useCallback(() => {
        goToSpread(spreadIdx - 1, true);
    }, [goToSpread, spreadIdx]);

    // Keyboard navigation
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            if (e.key === 'ArrowRight' || e.key === 'PageDown') {
                e.preventDefault();
                handleNext();
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
                e.preventDefault();
                handlePrev();
            } else if (e.key === 'Home') {
                e.preventDefault();
                goToSpread(0, false);
            } else if (e.key === 'End') {
                e.preventDefault();
                goToSpread(spreads.length - 1, false);
            } else if (e.key === 'Escape' && isFullscreen) {
                e.preventDefault();
                setIsFullscreen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [handleNext, handlePrev, goToSpread, spreads.length, isFullscreen]);

    // Compute pixel dimensions for each page so the leather hardcover fits cleanly
    const aspectMeta =
        FLIPBOOK_ASPECT_RATIOS[manifest.settings.aspectRatio] ??
        FLIPBOOK_ASPECT_RATIOS['3:4'];
    const isDoubleBook = effectiveSpreadMode === 'double' && pages.length > 1;
    const isClosedFrontCover = isDoubleBook && spreadIdx === 0 && !activeTurn;
    const isClosedBackCover =
        isDoubleBook &&
        spreadIdx === spreads.length - 1 &&
        spreads[spreadIdx]?.pageIndices.length === 1 &&
        spreadIdx > 0 &&
        !activeTurn;

    const maxDeskHeight = isFullscreen ? Math.max(460, window.innerHeight - 196) : 590;
    const availWidth = Math.max(280, containerWidth - 116);
    const widthPerPage = isDoubleBook ? availWidth / 2 : Math.min(availWidth, 540);
    const heightFromWidth = widthPerPage / aspectMeta.ratio;
    const fittedHeight = Math.min(maxDeskHeight, Math.max(320, heightFromWidth));
    const fittedPageWidth = fittedHeight * aspectMeta.ratio;

    const scaledPageWidth = Math.round(fittedPageWidth * zoom);
    const scaledPageHeight = Math.round(fittedHeight * zoom);

    const canGoNext = spreadIdx < spreads.length - 1;
    const canGoPrev = spreadIdx > 0;

    // -------------------------------------------------------------------------
    // Issuu-Style Direct Cursor & Touch Drag-to-Flip Pointer Handlers
    // -------------------------------------------------------------------------

    const handleBookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const stageEl = bookStageRef.current;
        if (!stageEl || pages.length <= 1) return;

        // Ignore clicks on buttons/inputs inside pages
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, a, input, textarea, select, video')) return;

        cancelRaf();
        setHoverCorner(null);

        const rect = stageEl.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        const relY = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));

        // Determine turn direction based on which half/cover was grabbed
        let direction: FlipDirection;
        let startedOnEdge = false;

        if (isClosedFrontCover) {
            if (!canGoNext) return;
            direction = 'next';
            startedOnEdge = relX >= 0.45;
        } else if (isClosedBackCover) {
            if (!canGoPrev) return;
            direction = 'prev';
            startedOnEdge = relX <= 0.55;
        } else if (isDoubleBook) {
            if (relX >= 0.5) {
                if (!canGoNext) return;
                direction = 'next';
                startedOnEdge = relX >= 0.8;
            } else {
                if (!canGoPrev) return;
                direction = 'prev';
                startedOnEdge = relX <= 0.2;
            }
        } else {
            // Single-page mode: right half defaults to next, left half to prev
            if (relX >= 0.42 && canGoNext) {
                direction = 'next';
                startedOnEdge = relX >= 0.72;
            } else if (canGoPrev) {
                direction = 'prev';
                startedOnEdge = relX <= 0.28;
            } else if (canGoNext) {
                direction = 'next';
                startedOnEdge = relX >= 0.65;
            } else {
                return;
            }
        }

        const toSpreadIdx = direction === 'next' ? spreadIdx + 1 : spreadIdx - 1;
        if (toSpreadIdx < 0 || toSpreadIdx >= spreads.length) return;

        try {
            stageEl.setPointerCapture(e.pointerId);
        } catch {
            // Pointer capture optional
        }

        const now = performance.now();
        dragSessionRef.current = {
            pointerId: e.pointerId,
            direction,
            fromSpreadIdx: spreadIdx,
            toSpreadIdx,
            grabStartX: e.clientX,
            grabStartY: e.clientY,
            grabYNorm: relY,
            bookLeft: rect.left,
            bookWidth: rect.width,
            pageWidth: scaledPageWidth,
            startTime: now,
            lastX: e.clientX,
            lastTime: now,
            velocityPxPerMs: 0,
            maxMovedPx: 0,
            startedOnEdge,
            hasActivatedTurn: false,
        };
    };

    const handleBookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const session = dragSessionRef.current;

        // 1. Live cursor/touch tracking while dragging a page
        if (session && session.pointerId === e.pointerId) {
            const dx = e.clientX - session.grabStartX;
            const dy = e.clientY - session.grabStartY;
            const moved = Math.hypot(dx, dy);
            session.maxMovedPx = Math.max(session.maxMovedPx, moved);

            // In single-page mode, allow reversing initial direction if user drags opposite way right away
            if (!session.hasActivatedTurn && !isDoubleBook && Math.abs(dx) > 6) {
                if (dx < 0 && canGoNext) {
                    session.direction = 'next';
                    session.toSpreadIdx = session.fromSpreadIdx + 1;
                } else if (dx > 0 && canGoPrev) {
                    session.direction = 'prev';
                    session.toSpreadIdx = session.fromSpreadIdx - 1;
                }
            }

            // Activate live page curl as soon as horizontal motion starts (> 4px)
            if (!session.hasActivatedTurn && Math.abs(dx) > 4) {
                session.hasActivatedTurn = true;
            }

            const now = performance.now();
            const dt = Math.max(1, now - session.lastTime);
            const instVel = (e.clientX - session.lastX) / dt;
            session.velocityPxPerMs = session.velocityPxPerMs * 0.55 + instVel * 0.45;
            session.lastX = e.clientX;
            session.lastTime = now;

            if (session.hasActivatedTurn) {
                const progress = computeDragFlipProgress({
                    pointerX: e.clientX,
                    grabStartX: session.grabStartX,
                    bookLeft: session.bookLeft,
                    bookWidth: session.bookWidth,
                    pageWidth: session.pageWidth,
                    direction: session.direction,
                });

                const stageRect = bookStageRef.current?.getBoundingClientRect();
                const liveYNorm = stageRect
                    ? Math.max(
                          0.05,
                          Math.min(0.95, (e.clientY - stageRect.top) / Math.max(1, stageRect.height)),
                      )
                    : session.grabYNorm;

                setActiveTurn({
                    direction: session.direction,
                    fromSpreadIdx: session.fromSpreadIdx,
                    toSpreadIdx: session.toSpreadIdx,
                    progress,
                    grabYNorm: liveYNorm,
                    isDragging: true,
                });
            }
            return;
        }

        // 2. Idle hover edge-peel affordance (mouse only)
        if (e.pointerType !== 'mouse' || activeTurnRef.current) return;
        const stageEl = bookStageRef.current;
        if (!stageEl) return;
        const rect = stageEl.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        const relY = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / Math.max(1, rect.height)));

        if (relX >= 0.82 && canGoNext) {
            setHoverCorner({ side: 'right', yNorm: relY });
        } else if (relX <= 0.18 && canGoPrev) {
            setHoverCorner({ side: 'left', yNorm: relY });
        } else if (hoverCorner !== null) {
            setHoverCorner(null);
        }
    };

    const finishDragSession = (e: React.PointerEvent<HTMLDivElement>) => {
        const session = dragSessionRef.current;
        if (!session || session.pointerId !== e.pointerId) return;
        dragSessionRef.current = null;

        try {
            bookStageRef.current?.releasePointerCapture(e.pointerId);
        } catch {
            // ignore
        }

        const elapsed = performance.now() - session.startTime;
        const wasQuickEdgeClick =
            session.maxMovedPx < 10 && elapsed < 320 && session.startedOnEdge;

        const currentTurn = activeTurnRef.current;
        const currentProgress = currentTurn?.progress ?? 0;

        if (!session.hasActivatedTurn && !wasQuickEdgeClick) {
            setActiveTurn(null);
            return;
        }

        const commit = shouldCommitFlip({
            progress: currentProgress,
            velocityPxPerMs: session.velocityPxPerMs,
            direction: session.direction,
            wasQuickEdgeClick,
        });

        animateTurnTo(
            {
                direction: session.direction,
                fromSpreadIdx: session.fromSpreadIdx,
                toSpreadIdx: session.toSpreadIdx,
                progress: currentProgress,
                grabYNorm: currentTurn?.grabYNorm ?? session.grabYNorm,
            },
            commit ? 1 : 0,
            wasQuickEdgeClick,
        );
    };

    // -------------------------------------------------------------------------
    // Book Surface Helpers
    // -------------------------------------------------------------------------

    const isDarkDesk = deskTheme === 'studio-dark';
    const displayedIndices = currentSpread.pageIndices;
    const folioLabel =
        displayedIndices.length === 2
            ? `pp. ${String(displayedIndices[0] + 1).padStart(2, '0')}–${String(displayedIndices[1] + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`
            : displayedIndices[0] === 0
              ? `Cover · ${String(pages.length).padStart(2, '0')} pages`
              : `p. ${String((displayedIndices[0] ?? 0) + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`;

    const activeChapter =
        pages[displayedIndices[0] ?? 0]?.chapterTitle ||
        pages[displayedIndices[1] ?? -1]?.chapterTitle ||
        title ||
        'Flipbook';

    const getCoverVariantForPage = (pageIndex: number | undefined): 'front' | 'back' | 'none' => {
        if (pageIndex === undefined) return 'none';
        if (pageIndex === 0) return 'front';
        return 'none';
    };

    const renderPageCard = (
        pageIndex: number | undefined,
        active: boolean,
        spineSide: 'left' | 'right' | 'none',
        showCoverHint = false,
    ) => {
        if (pageIndex === undefined || !pages[pageIndex]) {
            // Cream archival endpaper on empty cover inside
            return (
                <div
                    className="w-full h-full relative"
                    style={{
                        background:
                            'linear-gradient(135deg, #f3ecdf 0%, #e9dfd0 100%)',
                    }}
                />
            );
        }
        const coverVariant = getCoverVariantForPage(pageIndex);
        return (
            <FlipbookPageSurface
                page={pages[pageIndex]}
                pageNumber={pageIndex + 1}
                totalPages={pages.length}
                showPageNumbers={manifest.settings.showPageNumbers}
                isActive={active}
                spineSide={coverVariant === 'none' ? spineSide : 'none'}
                coverMaterial={coverMaterial}
                coverVariant={coverVariant}
                showCoverOpenHint={showCoverHint}
            />
        );
    };

    const getPageBadgeIcon = (page: FlipbookPage) => {
        if (page.kind === '3d-spread' || page.overlays.some(o => o.type === '3d')) {
            return <Box size={10} className="text-os-accent shrink-0" />;
        }
        if (page.kind === 'video-spread' || page.overlays.some(o => o.type === 'video')) {
            return <Film size={10} className="text-amber-600 shrink-0" />;
        }
        return <FileText size={10} className="text-stone-400 shrink-0" />;
    };

    // Dynamic stacked paper thickness (proportional to reading progress!)
    const readingRatio =
        spreads.length > 1 ? spreadIdx / Math.max(1, spreads.length - 1) : 0;
    const leftStackPx = Math.round(2 + readingRatio * 8);
    const rightStackPx = Math.round(2 + (1 - readingRatio) * 8);

    // -------------------------------------------------------------------------
    // Physical Book Stage Renderer (Leather Hardcover + Live Issuu Drag Leaf)
    // -------------------------------------------------------------------------
    const renderBookStage = () => {
        if (pages.length === 0) {
            return (
                <div className="p-12 text-center font-mono text-xs text-stone-500">
                    This flipbook has no pages yet.
                </div>
            );
        }

        // Hover corner peel angle when idle
        const rightHoverPeel =
            !activeTurn && hoverCorner?.side === 'right' ? 11 : 0;
        const leftHoverPeel =
            !activeTurn && hoverCorner?.side === 'left' ? 11 : 0;

        // =====================================================================
        // MODE A: Single-Page Interactive Book (mobile / Single toggle)
        // =====================================================================
        if (!isDoubleBook) {
            const turn = activeTurn;
            const t = turn?.progress ?? 0;
            const arch = Math.sin(Math.PI * t);
            const isNext = turn ? turn.direction === 'next' : true;

            const underIdx = turn
                ? isNext
                    ? spreads[turn.toSpreadIdx]?.pageIndices[0]
                    : spreads[turn.fromSpreadIdx]?.pageIndices[0]
                : currentSpread.pageIndices[0];
            const turningIdx = turn
                ? isNext
                    ? spreads[turn.fromSpreadIdx]?.pageIndices[0]
                    : spreads[turn.toSpreadIdx]?.pageIndices[0]
                : undefined;

            const leafRotateY = turn
                ? isNext
                    ? -t * 112
                    : -(1 - t) * 112
                : -rightHoverPeel;

            const isShowingFrontCover = underIdx === 0 && !turn;

            return (
                <div
                    ref={bookStageRef}
                    onPointerDown={handleBookPointerDown}
                    onPointerMove={handleBookPointerMove}
                    onPointerUp={finishDragSession}
                    onPointerCancel={finishDragSession}
                    onPointerLeave={() => setHoverCorner(null)}
                    className={`relative select-none ${
                        activeTurn?.isDragging
                            ? 'cursor-grabbing'
                            : hoverCorner
                              ? 'cursor-grab'
                              : 'cursor-default'
                    }`}
                    style={{
                        width: scaledPageWidth,
                        height: scaledPageHeight,
                        perspective: '2200px',
                        touchAction: activeTurn?.isDragging ? 'none' : 'pan-y',
                    }}
                >
                    {/* Grounded ambient desk shadow */}
                    <div
                        aria-hidden="true"
                        className="absolute -inset-x-2 -bottom-4 h-10 rounded-full pointer-events-none"
                        style={{
                            background:
                                'radial-gradient(ellipse at center, rgba(15,10,6,0.42) 0%, rgba(15,10,6,0.14) 55%, transparent 78%)',
                            filter: 'blur(8px)',
                        }}
                    />

                    {/* Stacked right paper block edge */}
                    <div
                        aria-hidden="true"
                        className="absolute top-[5px] bottom-[5px] -right-[7px] w-[7px] rounded-r-[3px] pointer-events-none"
                        style={{
                            background:
                                'repeating-linear-gradient(to right, #ebe4d5 0px, #ebe4d5 1px, #d7cebc 1px, #d7cebc 2px)',
                            boxShadow:
                                'inset 0 1px 1px rgba(255,255,255,0.6), 2px 3px 8px rgba(0,0,0,0.28)',
                        }}
                    />

                    {/* Stationary Page Underneath */}
                    <div
                        className={`absolute inset-0 overflow-hidden ${
                            isShowingFrontCover
                                ? 'rounded-r-xl rounded-l-[3px]'
                                : 'rounded-r-md rounded-l-[2px]'
                        }`}
                        style={{
                            boxShadow: '0 14px 36px rgba(15,10,6,0.32)',
                            border: '1px solid rgba(28,22,16,0.4)',
                        }}
                    >
                        {renderPageCard(underIdx, !turn, isShowingFrontCover ? 'none' : 'left', isShowingFrontCover)}
                        {/* Cast shadow from lifting page */}
                        {turn && (
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none z-30"
                                style={{
                                    background: `linear-gradient(to right, rgba(15,10,6,${(0.42 * arch).toFixed(3)}) 0%, rgba(15,10,6,${(0.14 * arch).toFixed(3)}) 45%, transparent 82%)`,
                                }}
                            />
                        )}
                    </div>

                    {/* Interactive Turning Leaf */}
                    {turn && turningIdx !== undefined && (
                        <div
                            className="absolute inset-0 z-30 pointer-events-none"
                            style={{
                                transformOrigin: 'left center',
                                transform: `rotateY(${leafRotateY}deg)`,
                                transformStyle: 'preserve-3d',
                                willChange: 'transform',
                            }}
                        >
                            <div
                                className={`absolute inset-0 overflow-hidden ${
                                    turningIdx === 0
                                        ? 'rounded-r-xl rounded-l-[3px]'
                                        : 'rounded-r-md rounded-l-[2px]'
                                }`}
                                style={{
                                    boxShadow: `${Math.round(14 * arch)}px 12px ${Math.round(32 * arch)}px rgba(15,10,6,${(0.35 * arch).toFixed(3)})`,
                                }}
                            >
                                {renderPageCard(turningIdx, false, turningIdx === 0 ? 'none' : 'left')}
                                {/* Dynamic overhead light sheen */}
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none"
                                    style={{
                                        background: `linear-gradient(to right, rgba(255,252,245,${(0.2 * arch).toFixed(3)}) 0%, transparent 45%, rgba(0,0,0,${(0.18 * arch).toFixed(3)}) 100%)`,
                                    }}
                                />
                            </div>
                        </div>
                    )}
                </div>
            );
        }

        // =====================================================================
        // MODE B: Double-Page Hardcover Leather Book (AI Studio Wrapped + Issuu)
        // =====================================================================
        const turn = activeTurn;
        const t = turn?.progress ?? 0;
        const arch = Math.sin(Math.PI * t);
        const isNext = turn ? turn.direction === 'next' : true;

        // Calculate smooth center-slide when opening from closed Front Cover or closing back to Front Cover
        const openingFromCover =
            Boolean(turn && turn.direction === 'next' && turn.fromSpreadIdx === 0);
        const closingToCover =
            Boolean(turn && turn.direction === 'prev' && turn.toSpreadIdx === 0);

        const openingFromBackCover =
            Boolean(
                turn &&
                    turn.direction === 'prev' &&
                    spreads[turn.fromSpreadIdx]?.pageIndices.length === 1 &&
                    turn.fromSpreadIdx > 0,
            );
        const closingToBackCover =
            Boolean(
                turn &&
                    turn.direction === 'next' &&
                    spreads[turn.toSpreadIdx]?.pageIndices.length === 1 &&
                    turn.toSpreadIdx > 0,
            );

        let bookShiftX = 0;
        if (isClosedFrontCover) {
            bookShiftX = -scaledPageWidth / 2;
        } else if (openingFromCover) {
            bookShiftX = (-scaledPageWidth / 2) * (1 - t);
        } else if (closingToCover) {
            bookShiftX = (-scaledPageWidth / 2) * t;
        } else if (isClosedBackCover) {
            bookShiftX = scaledPageWidth / 2;
        } else if (closingToBackCover) {
            bookShiftX = (scaledPageWidth / 2) * t;
        } else if (openingFromBackCover) {
            bookShiftX = (scaledPageWidth / 2) * (1 - t);
        }

        // Determine stationary base pages and front/back faces of the turning leaf
        let baseLeftIdx: number | undefined;
        let baseRightIdx: number | undefined;
        let leafFrontIdx: number | undefined;
        let leafBackIdx: number | undefined;

        if (!turn) {
            if (currentSpread.pageIndices.length === 1) {
                if (spreadIdx === 0) {
                    baseLeftIdx = undefined;
                    baseRightIdx = currentSpread.pageIndices[0];
                } else {
                    baseLeftIdx = currentSpread.pageIndices[0];
                    baseRightIdx = undefined;
                }
            } else {
                baseLeftIdx = currentSpread.pageIndices[0];
                baseRightIdx = currentSpread.pageIndices[1];
            }
        } else {
            const fromSp = spreads[turn.fromSpreadIdx] ?? currentSpread;
            const toSp = spreads[turn.toSpreadIdx] ?? currentSpread;

            const fromLeft =
                fromSp.pageIndices.length === 2
                    ? fromSp.pageIndices[0]
                    : turn.fromSpreadIdx > 0
                      ? fromSp.pageIndices[0]
                      : undefined;
            const fromRight =
                fromSp.pageIndices.length === 2
                    ? fromSp.pageIndices[1]
                    : turn.fromSpreadIdx === 0
                      ? fromSp.pageIndices[0]
                      : undefined;

            const toLeft =
                toSp.pageIndices.length === 2
                    ? toSp.pageIndices[0]
                    : turn.toSpreadIdx > 0
                      ? toSp.pageIndices[0]
                      : undefined;
            const toRight =
                toSp.pageIndices.length === 2
                    ? toSp.pageIndices[1]
                    : turn.toSpreadIdx === 0
                      ? toSp.pageIndices[0]
                      : undefined;

            baseLeftIdx = isNext ? fromLeft : toLeft;
            baseRightIdx = isNext ? toRight : fromRight;
            leafFrontIdx = isNext ? fromRight : fromLeft;
            leafBackIdx = isNext ? toLeft : toRight;
        }

        const leafRotateY = turn
            ? isNext
                ? -t * 180
                : t * 180
            : 0;

        // Subtle vertical grab elevation nuance (peaking at mid-turn)
        const verticalTwistDeg = turn ? (0.5 - turn.grabYNorm) * 3.5 * arch : 0;

        // How visible the left & right hardcover boards are (fades smoothly during cover open/close)
        const leftBoardOpacity = isClosedFrontCover
            ? 0
            : openingFromCover
              ? Math.min(1, t * 1.4)
              : closingToCover
                ? Math.max(0, 1 - t * 1.4)
                : 1;

        const rightBoardOpacity = isClosedBackCover
            ? 0
            : closingToBackCover
              ? Math.max(0, 1 - t * 1.4)
              : openingFromBackCover
                ? Math.min(1, t * 1.4)
                : 1;

        const isLeafFrontLeather = leafFrontIdx === 0;
        const isLeafBackLeather = leafBackIdx === 0;

        return (
            <div
                className="relative"
                style={{
                    width: scaledPageWidth * 2,
                    height: scaledPageHeight,
                    transform: `translateX(${bookShiftX}px)`,
                    transition: activeTurn ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
            >
                {/* Grounded Desk Contact Shadow */}
                <div
                    aria-hidden="true"
                    className="absolute pointer-events-none"
                    style={{
                        left: isClosedFrontCover ? scaledPageWidth - 10 : -14,
                        right: isClosedBackCover ? scaledPageWidth - 10 : -14,
                        bottom: -18,
                        height: 28,
                        borderRadius: '50%',
                        background:
                            'radial-gradient(ellipse at center, rgba(12,8,5,0.46) 0%, rgba(12,8,5,0.16) 56%, transparent 78%)',
                        filter: 'blur(9px)',
                    }}
                />

                {/* Hardcover Leather Board Under-Shell (visible as a luxury bezel around open pages) */}
                <div
                    aria-hidden="true"
                    className="absolute pointer-events-none"
                    style={{
                        top: -8,
                        bottom: -8,
                        left: -10,
                        width: scaledPageWidth + 10,
                        opacity: leftBoardOpacity,
                        borderRadius: '10px 2px 2px 10px',
                        background: `linear-gradient(155deg, ${leatherPalette.highlightHex} 0%, ${leatherPalette.baseHex} 45%, ${leatherPalette.deepHex} 100%)`,
                        boxShadow:
                            '0 14px 32px rgba(10,6,4,0.38), inset 0 1px 1px rgba(255,245,230,0.16)',
                    }}
                >
                    <div
                        className="absolute inset-0 rounded-[inherit]"
                        style={{
                            backgroundImage: LEATHER_GRAIN_SVG_URI,
                            backgroundSize: '150px 150px',
                            mixBlendMode: 'overlay',
                            opacity: 0.65,
                        }}
                    />
                </div>

                <div
                    aria-hidden="true"
                    className="absolute pointer-events-none"
                    style={{
                        top: -8,
                        bottom: -8,
                        right: -10,
                        width: scaledPageWidth + 10,
                        opacity: rightBoardOpacity,
                        borderRadius: '2px 10px 10px 2px',
                        background: `linear-gradient(205deg, ${leatherPalette.highlightHex} 0%, ${leatherPalette.baseHex} 45%, ${leatherPalette.deepHex} 100%)`,
                        boxShadow:
                            '0 14px 32px rgba(10,6,4,0.38), inset 0 1px 1px rgba(255,245,230,0.16)',
                    }}
                >
                    <div
                        className="absolute inset-0 rounded-[inherit]"
                        style={{
                            backgroundImage: LEATHER_GRAIN_SVG_URI,
                            backgroundSize: '150px 150px',
                            mixBlendMode: 'overlay',
                            opacity: 0.65,
                        }}
                    />
                </div>

                {/* Central Silk Bookmark Ribbon Tail peeking gently beneath the open spine */}
                {!isClosedFrontCover && !isClosedBackCover && (
                    <div
                        aria-hidden="true"
                        className="absolute z-0 pointer-events-none"
                        style={{
                            left: scaledPageWidth - 7,
                            bottom: -24,
                            width: 14,
                            height: 26,
                            background: `linear-gradient(to right, rgba(0,0,0,0.22), ${leatherPalette.ribbonHex} 35%, ${leatherPalette.ribbonHex} 75%, rgba(0,0,0,0.28))`,
                            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
                            boxShadow: '0 4px 8px rgba(0,0,0,0.3)',
                        }}
                    />
                )}

                {/* Stacked Paper Block Thickness — Left Edge */}
                {leftBoardOpacity > 0.15 && (
                    <div
                        aria-hidden="true"
                        className="absolute top-[3px] bottom-[3px] pointer-events-none z-10"
                        style={{
                            left: -leftStackPx,
                            width: leftStackPx,
                            opacity: leftBoardOpacity,
                            borderRadius: '2px 0 0 2px',
                            background:
                                'repeating-linear-gradient(to left, #f3ede0 0px, #f3ede0 1px, #d8cebc 1px, #d8cebc 2px)',
                            boxShadow:
                                'inset -1px 0 2px rgba(0,0,0,0.18), -1px 2px 4px rgba(0,0,0,0.2)',
                        }}
                    />
                )}

                {/* Stacked Paper Block Thickness — Right Edge (also peeks on Closed Cover!) */}
                {rightBoardOpacity > 0.15 && (
                    <div
                        aria-hidden="true"
                        className="absolute top-[4px] bottom-[4px] pointer-events-none z-10"
                        style={{
                            right: -rightStackPx,
                            width: rightStackPx,
                            opacity: rightBoardOpacity,
                            borderRadius: '0 3px 3px 0',
                            background:
                                'repeating-linear-gradient(to right, #f3ede0 0px, #f3ede0 1px, #d6ccb8 1px, #d6ccb8 2px)',
                            boxShadow:
                                'inset 1px 0 2px rgba(0,0,0,0.18), 2px 2px 5px rgba(0,0,0,0.24)',
                        }}
                    />
                )}

                {/* Interactive 3D Perspective Book Stage */}
                <div
                    ref={bookStageRef}
                    onPointerDown={handleBookPointerDown}
                    onPointerMove={handleBookPointerMove}
                    onPointerUp={finishDragSession}
                    onPointerCancel={finishDragSession}
                    onPointerLeave={() => setHoverCorner(null)}
                    className={`relative flex w-full h-full select-none ${
                        activeTurn?.isDragging
                            ? 'cursor-grabbing'
                            : hoverCorner
                              ? 'cursor-grab'
                              : 'cursor-default'
                    }`}
                    style={{
                        perspective: '2400px',
                        touchAction: activeTurn?.isDragging ? 'none' : 'pan-y',
                    }}
                >
                    {/* Stationary Left Page */}
                    <div
                        className="relative overflow-hidden"
                        style={{
                            width: scaledPageWidth,
                            height: scaledPageHeight,
                            opacity: baseLeftIdx !== undefined ? 1 : 0,
                            pointerEvents: baseLeftIdx !== undefined ? 'auto' : 'none',
                            borderRadius: '4px 0 0 4px',
                            boxShadow:
                                baseLeftIdx !== undefined
                                    ? 'inset -1px 0 0 rgba(28,22,16,0.18)'
                                    : 'none',
                        }}
                    >
                        {baseLeftIdx !== undefined &&
                            renderPageCard(baseLeftIdx, !turn, 'right', false)}

                        {/* Hover Corner Peel on Left Page */}
                        {leftHoverPeel > 0 && baseLeftIdx !== undefined && (
                            <div
                                aria-hidden="true"
                                className="absolute inset-y-0 left-0 w-16 pointer-events-none z-30 transition-opacity duration-150"
                                style={{
                                    background:
                                        'linear-gradient(to right, rgba(255,252,245,0.45) 0%, rgba(28,22,16,0.14) 22%, transparent 100%)',
                                    boxShadow: 'inset 8px 0 14px -8px rgba(0,0,0,0.3)',
                                }}
                            />
                        )}

                        {/* Cast shadow onto left base page while leaf swings over it */}
                        {turn && (
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none z-30"
                                style={{
                                    background: isNext
                                        ? `linear-gradient(to left, rgba(15,10,6,${(0.36 * Math.max(0, (t - 0.35) * 1.5) * arch).toFixed(3)}) 0%, transparent 72%)`
                                        : `linear-gradient(to left, rgba(15,10,6,${(0.42 * arch).toFixed(3)}) 0%, rgba(15,10,6,${(0.14 * arch).toFixed(3)}) 40%, transparent 78%)`,
                                }}
                            />
                        )}
                    </div>

                    {/* Stationary Right Page (or Closed Front Leather Cover!) */}
                    <div
                        className="relative overflow-hidden"
                        style={{
                            width: scaledPageWidth,
                            height: scaledPageHeight,
                            opacity: baseRightIdx !== undefined ? 1 : 0,
                            pointerEvents: baseRightIdx !== undefined ? 'auto' : 'none',
                            borderRadius:
                                baseRightIdx === 0 ? '3px 12px 12px 3px' : '0 4px 4px 0',
                            transformOrigin: 'left center',
                            transform:
                                rightHoverPeel > 0 && !turn
                                    ? `rotateY(${-rightHoverPeel * (baseRightIdx === 0 ? 0.65 : 0.45)}deg)`
                                    : 'none',
                            transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                            boxShadow:
                                baseRightIdx === 0
                                    ? '0 18px 42px rgba(12,8,5,0.42)'
                                    : 'none',
                        }}
                    >
                        {baseRightIdx !== undefined &&
                            renderPageCard(
                                baseRightIdx,
                                !turn,
                                baseRightIdx === 0 ? 'none' : 'left',
                                isClosedFrontCover,
                            )}

                        {/* Hover Corner Peel Sheen on Right Edge */}
                        {rightHoverPeel > 0 && baseRightIdx !== undefined && (
                            <div
                                aria-hidden="true"
                                className="absolute inset-y-0 right-0 w-16 pointer-events-none z-30"
                                style={{
                                    background:
                                        'linear-gradient(to left, rgba(255,252,245,0.34) 0%, rgba(28,22,16,0.12) 25%, transparent 100%)',
                                    boxShadow: 'inset -8px 0 14px -8px rgba(0,0,0,0.28)',
                                }}
                            />
                        )}

                        {/* Cast shadow onto right base page as turning leaf lifts away */}
                        {turn && (
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none z-30"
                                style={{
                                    background: isNext
                                        ? `linear-gradient(to right, rgba(15,10,6,${(0.42 * arch).toFixed(3)}) 0%, rgba(15,10,6,${(0.14 * arch).toFixed(3)}) 40%, transparent 78%)`
                                        : `linear-gradient(to right, rgba(15,10,6,${(0.36 * Math.max(0, (t - 0.35) * 1.5) * arch).toFixed(3)}) 0%, transparent 72%)`,
                                }}
                            />
                        )}
                    </div>

                    {/* Central Spine Crease Shadow Seam (when book is open) */}
                    {!isClosedFrontCover && !isClosedBackCover && (
                        <div
                            aria-hidden="true"
                            className="absolute inset-y-0 pointer-events-none z-20"
                            style={{
                                left: scaledPageWidth - 10,
                                width: 20,
                                background:
                                    'linear-gradient(to right, transparent 0%, rgba(20,14,10,0.24) 45%, rgba(10,6,4,0.38) 50%, rgba(20,14,10,0.24) 55%, transparent 100%)',
                            }}
                        />
                    )}

                    {/* LIVE INTERACTIVE 3D TURNING LEAF (tracks mouse/touch cursor 1:1!) */}
                    {turn && (
                        <div
                            className="absolute top-0 bottom-0 z-40 pointer-events-none"
                            style={{
                                left: isNext ? scaledPageWidth : 0,
                                width: scaledPageWidth,
                                transformOrigin: isNext ? 'left center' : 'right center',
                                transform: `rotateY(${leafRotateY}deg) rotateX(${verticalTwistDeg}deg)`,
                                transformStyle: 'preserve-3d',
                                willChange: 'transform',
                            }}
                        >
                            {/* Front Face of Turning Leaf (visible for t in [0, 0.5]) */}
                            <div
                                className="absolute inset-0 overflow-hidden bg-[#fdfaf5]"
                                style={{
                                    backfaceVisibility: 'hidden',
                                    borderRadius: isLeafFrontLeather
                                        ? '3px 12px 12px 3px'
                                        : isNext
                                          ? '0 4px 4px 0'
                                          : '4px 0 0 4px',
                                    boxShadow: `${isNext ? '-' : ''}${Math.round(10 * arch)}px 12px ${Math.round(30 * arch)}px rgba(12,8,5,${(0.34 * arch).toFixed(3)})`,
                                }}
                            >
                                {renderPageCard(
                                    leafFrontIdx,
                                    false,
                                    isLeafFrontLeather ? 'none' : isNext ? 'left' : 'right',
                                    false,
                                )}
                                {/* Live dynamic specular reflection + curl depth gradient */}
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none z-30"
                                    style={{
                                        background: isNext
                                            ? `linear-gradient(to right, rgba(0,0,0,${(0.24 * arch).toFixed(3)}) 0%, rgba(255,252,245,${(0.22 * arch).toFixed(3)}) 34%, transparent 66%, rgba(0,0,0,${(0.16 * arch).toFixed(3)}) 100%)`
                                            : `linear-gradient(to left, rgba(0,0,0,${(0.24 * arch).toFixed(3)}) 0%, rgba(255,252,245,${(0.22 * arch).toFixed(3)}) 34%, transparent 66%, rgba(0,0,0,${(0.16 * arch).toFixed(3)}) 100%)`,
                                    }}
                                />
                            </div>

                            {/* Back Face of Turning Leaf (visible for t in [0.5, 1.0]) */}
                            <div
                                className="absolute inset-0 overflow-hidden bg-[#fdfaf5]"
                                style={{
                                    backfaceVisibility: 'hidden',
                                    transform: 'rotateY(180deg)',
                                    borderRadius: isLeafBackLeather
                                        ? '3px 12px 12px 3px'
                                        : isNext
                                          ? '4px 0 0 4px'
                                          : '0 4px 4px 0',
                                    boxShadow: `${isNext ? '' : '-'}${Math.round(10 * arch)}px 12px ${Math.round(30 * arch)}px rgba(12,8,5,${(0.34 * arch).toFixed(3)})`,
                                }}
                            >
                                {renderPageCard(
                                    leafBackIdx,
                                    false,
                                    isLeafBackLeather ? 'none' : isNext ? 'right' : 'left',
                                    false,
                                )}
                                {/* Live dynamic specular reflection on reverse face */}
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none z-30"
                                    style={{
                                        background: isNext
                                            ? `linear-gradient(to left, rgba(0,0,0,${(0.22 * arch).toFixed(3)}) 0%, rgba(255,252,245,${(0.2 * arch).toFixed(3)}) 36%, transparent 72%)`
                                            : `linear-gradient(to right, rgba(0,0,0,${(0.22 * arch).toFixed(3)}) 0%, rgba(255,252,245,${(0.2 * arch).toFixed(3)}) 36%, transparent 72%)`,
                                    }}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const shellClasses = isFullscreen
        ? 'fixed inset-0 z-[9990] flex flex-col'
        : `relative flex flex-col border-2 border-stone-900 shadow-retro ${className}`;

    return (
        <div
            ref={stageWrapperRef}
            className={`${shellClasses} ${
                isDarkDesk ? 'bg-[#141312] text-stone-100' : 'bg-[#e9e3d7] text-stone-900'
            }`}
        >
            {/* Top Archival Reading Bar */}
            <div
                className={`px-3 sm:px-4 py-2.5 border-b-2 flex items-center justify-between gap-3 flex-wrap ${
                    isDarkDesk
                        ? 'bg-[#1c1a18] border-stone-800 text-stone-200'
                        : 'bg-[#f7f3ea] border-stone-900 text-stone-900'
                }`}
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <BookOpen size={15} className="text-os-accent shrink-0" />
                    <span className="font-mono text-xs font-bold truncate max-w-[200px] sm:max-w-[300px]">
                        {activeChapter}
                    </span>
                    <span className="text-stone-400">·</span>
                    <span className="font-mono text-[11px] tabular-nums text-stone-500 whitespace-nowrap shrink-0">
                        {folioLabel}
                    </span>
                </div>

                {/* Single-line Control Cluster */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    {containerWidth >= 680 && (
                        <div
                            className={`inline-flex border text-[11px] font-mono ${
                                isDarkDesk ? 'border-stone-700' : 'border-stone-900'
                            }`}
                        >
                            <button
                                type="button"
                                onClick={() => setPreferredSpreadMode('double')}
                                className={`px-2 py-1 whitespace-nowrap shrink-0 transition-colors ${
                                    preferredSpreadMode === 'double'
                                        ? isDarkDesk
                                            ? 'bg-stone-100 text-stone-900 font-bold'
                                            : 'bg-stone-900 text-white font-bold'
                                        : 'hover:bg-stone-500/10'
                                }`}
                            >
                                Spread
                            </button>
                            <button
                                type="button"
                                onClick={() => setPreferredSpreadMode('single')}
                                className={`px-2 py-1 whitespace-nowrap shrink-0 border-l transition-colors ${
                                    isDarkDesk ? 'border-stone-700' : 'border-stone-900'
                                } ${
                                    preferredSpreadMode === 'single'
                                        ? isDarkDesk
                                            ? 'bg-stone-100 text-stone-900 font-bold'
                                            : 'bg-stone-900 text-white font-bold'
                                        : 'hover:bg-stone-500/10'
                                }`}
                            >
                                Single
                            </button>
                        </div>
                    )}

                    {/* Zoom Controls */}
                    <div
                        className={`inline-flex items-center border font-mono text-[11px] ${
                            isDarkDesk ? 'border-stone-700' : 'border-stone-900'
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() =>
                                setZoom(z => Math.max(0.75, Math.round((z - 0.15) * 100) / 100))
                            }
                            disabled={zoom <= 0.75}
                            title="Zoom Out"
                            className="p-1.5 hover:bg-stone-500/10 disabled:opacity-35"
                        >
                            <ZoomOut size={13} />
                        </button>
                        <span className="px-1.5 tabular-nums text-[10px] whitespace-nowrap">
                            {Math.round(zoom * 100)}%
                        </span>
                        <button
                            type="button"
                            onClick={() =>
                                setZoom(z => Math.min(1.45, Math.round((z + 0.15) * 100) / 100))
                            }
                            disabled={zoom >= 1.45}
                            title="Zoom In"
                            className="p-1.5 hover:bg-stone-500/10 disabled:opacity-35"
                        >
                            <ZoomIn size={13} />
                        </button>
                    </div>

                    {/* Desk Theme Toggle */}
                    <button
                        type="button"
                        onClick={() =>
                            setDeskTheme(prev => (prev === 'archival' ? 'studio-dark' : 'archival'))
                        }
                        title={
                            isDarkDesk ? 'Switch to Archival Desk' : 'Switch to Studio Dark Desk'
                        }
                        className={`p-1.5 border transition-colors ${
                            isDarkDesk
                                ? 'border-stone-700 hover:bg-stone-800'
                                : 'border-stone-900 hover:bg-stone-200/70'
                        }`}
                    >
                        {isDarkDesk ? <Sun size={13} /> : <Moon size={13} />}
                    </button>

                    {/* Thumbnail Filmstrip Toggle */}
                    <button
                        type="button"
                        onClick={() => setShowFilmstrip(v => !v)}
                        title="Toggle Page Filmstrip"
                        className={`inline-flex items-center gap-1 px-2 py-1 border font-mono text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                            showFilmstrip
                                ? 'bg-os-accent text-white border-os-accent font-bold'
                                : isDarkDesk
                                  ? 'border-stone-700 hover:bg-stone-800'
                                  : 'border-stone-900 hover:bg-stone-200/70'
                        }`}
                    >
                        <LayoutGrid size={12} />
                        <span className="hidden sm:inline">Pages</span>
                    </button>

                    {/* Fullscreen Toggle */}
                    <button
                        type="button"
                        onClick={() => setIsFullscreen(v => !v)}
                        title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen Reading Mode'}
                        className={`p-1.5 border transition-colors ${
                            isDarkDesk
                                ? 'border-stone-700 hover:bg-stone-800'
                                : 'border-stone-900 hover:bg-stone-200/70'
                        }`}
                    >
                        {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    </button>
                </div>
            </div>

            {/* Warm Gallery Studio Reading Desk Surface */}
            <div
                className="relative flex-1 min-h-[410px] overflow-auto flex items-center justify-center px-10 sm:px-16 py-8 sm:py-10"
                style={{
                    background: isDarkDesk
                        ? 'radial-gradient(ellipse at 50% 42%, #24211e 0%, #161412 64%, #0f0e0d 100%)'
                        : 'radial-gradient(ellipse at 50% 38%, #f4efe4 0%, #e7dfd0 62%, #dad0be 100%)',
                }}
            >
                {/* Previous Spread Button */}
                <button
                    type="button"
                    onClick={handlePrev}
                    disabled={!canGoPrev || Boolean(activeTurn?.isDragging)}
                    aria-label="Previous spread"
                    className={`absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-9 h-12 sm:w-10 sm:h-14 flex items-center justify-center border transition-all disabled:opacity-20 disabled:cursor-not-allowed ${
                        isDarkDesk
                            ? 'bg-[#211e1b]/90 border-stone-700 text-stone-100 hover:border-os-accent'
                            : 'bg-[#fdfaf5]/95 border-stone-900 text-stone-900 shadow-retro-sm hover:bg-stone-900 hover:text-white'
                    }`}
                >
                    <ChevronLeft size={18} />
                </button>

                {/* Centered Hardcover Leather Book */}
                <div className="my-auto">{renderBookStage()}</div>

                {/* Next Spread Button */}
                <button
                    type="button"
                    onClick={handleNext}
                    disabled={!canGoNext || Boolean(activeTurn?.isDragging)}
                    aria-label="Next spread"
                    className={`absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-9 h-12 sm:w-10 sm:h-14 flex items-center justify-center border transition-all disabled:opacity-20 disabled:cursor-not-allowed ${
                        isDarkDesk
                            ? 'bg-[#211e1b]/90 border-stone-700 text-stone-100 hover:border-os-accent'
                            : 'bg-[#fdfaf5]/95 border-stone-900 text-stone-900 shadow-retro-sm hover:bg-stone-900 hover:text-white'
                    }`}
                >
                    <ChevronRight size={18} />
                </button>
            </div>

            {/* Bottom Progress Scrubber & Optional Filmstrip */}
            <div
                className={`border-t-2 ${
                    isDarkDesk
                        ? 'bg-[#1c1a18] border-stone-800 text-stone-300'
                        : 'bg-[#f7f3ea] border-stone-900 text-stone-700'
                }`}
            >
                {showFilmstrip && (
                    <div
                        className={`px-3 py-2.5 border-b overflow-x-auto flex items-center gap-2.5 ${
                            isDarkDesk ? 'border-stone-800' : 'border-stone-300'
                        }`}
                    >
                        {pages.map((page, idx) => {
                            const isCurrent = displayedIndices.includes(idx);
                            return (
                                <button
                                    key={page.id}
                                    type="button"
                                    onClick={() =>
                                        goToSpread(findSpreadForPage(spreads, idx), false)
                                    }
                                    className={`shrink-0 w-24 text-left border-2 transition-all overflow-hidden ${
                                        isCurrent
                                            ? 'border-os-accent shadow-retro-sm'
                                            : isDarkDesk
                                              ? 'border-stone-700 opacity-75 hover:opacity-100'
                                              : 'border-stone-400 opacity-80 hover:opacity-100 hover:border-stone-900'
                                    }`}
                                >
                                    <div className="h-16 relative overflow-hidden pointer-events-none">
                                        <div
                                            className="origin-top-left"
                                            style={{
                                                width: 240,
                                                height: 160,
                                                transform: 'scale(0.38)',
                                            }}
                                        >
                                            <FlipbookPageSurface
                                                page={page}
                                                pageNumber={idx + 1}
                                                totalPages={pages.length}
                                                showPageNumbers={false}
                                                isActive={false}
                                                spineSide="none"
                                                coverMaterial={coverMaterial}
                                                coverVariant={idx === 0 ? 'front' : 'none'}
                                            />
                                        </div>
                                    </div>
                                    <div
                                        className={`px-1.5 py-1 flex items-center justify-between gap-1 font-mono text-[9px] ${
                                            isDarkDesk
                                                ? 'bg-stone-900 text-stone-300'
                                                : 'bg-white text-stone-700'
                                        }`}
                                    >
                                        <span className="truncate">
                                            {String(idx + 1).padStart(2, '0')} ·{' '}
                                            {page.chapterTitle || page.heading || page.kind}
                                        </span>
                                        {getPageBadgeIcon(page)}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="px-4 py-2 flex items-center justify-between gap-4 font-mono text-[10px]">
                    <span className="text-stone-500 hidden sm:inline">
                        Grab and drag any page edge to flip · Click margins or use ← / → keys · Drag inside 3D frames to orbit
                    </span>
                    <div className="flex items-center gap-2 ml-auto">
                        <span className="tabular-nums text-stone-500">
                            Spread {spreadIdx + 1} / {Math.max(1, spreads.length)}
                        </span>
                        <input
                            type="range"
                            min={0}
                            max={Math.max(0, spreads.length - 1)}
                            value={spreadIdx}
                            onChange={e => goToSpread(Number(e.target.value), false)}
                            aria-label="Flipbook spread scrubber"
                            className="w-28 sm:w-40 accent-os-accent cursor-pointer"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
