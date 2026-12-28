import React, { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { FlipbookCoverMaterial, FlipbookPage } from '../types';
import { useResolvedFlipbookAsset } from '../store';
import { Flipbook3DFrame } from './Flipbook3DFrame';
import { FlipbookVideoFrame } from './FlipbookVideoFrame';
import { LeatherCoverSurface, PAPER_GRAIN_SVG_URI } from './LeatherCoverSurface';

interface FlipbookPageSurfaceProps {
    page: FlipbookPage;
    pageNumber: number;
    totalPages: number;
    showPageNumbers: boolean;
    /** Mounts live WebGL/Video only when true */
    isActive: boolean;
    /** Used in Composer when overlays are rendered separately with drag/resize handles */
    hideOverlays?: boolean;
    /** Subtle spine side shading ('left' | 'right' | 'none') */
    spineSide?: 'left' | 'right' | 'none';
    /** Optional hardcover leather material when rendering cover pages */
    coverMaterial?: FlipbookCoverMaterial;
    /** Render page as leather-bound front cover */
    coverVariant?: 'front' | 'back' | 'none';
    /** Optional subtle open hint shown on closed cover */
    showCoverOpenHint?: boolean;
}

function isDarkHex(hex?: string): boolean {
    if (!hex || !hex.startsWith('#') || hex.length < 7) return false;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma < 110;
}

const ResolvedIdmlImage: React.FC<{ imageUrl?: string; label?: string }> = ({
    imageUrl,
    label,
}) => {
    const { url } = useResolvedFlipbookAsset(imageUrl);
    const [failed, setFailed] = useState(false);

    if (url && !failed) {
        return (
            <img
                src={url}
                alt={label || 'InDesign linked artwork'}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className="w-full h-36 object-cover border border-stone-300"
            />
        );
    }

    return (
        <div className="w-full py-5 px-3 bg-[#efe8da] border border-dashed border-stone-400 flex flex-col items-center justify-center text-center">
            <ImageIcon size={18} className="text-stone-500 mb-1" />
            <span className="font-mono text-[10px] font-bold text-stone-700 truncate max-w-full">
                {label || 'Linked InDesign Frame'}
            </span>
        </div>
    );
};

export const FlipbookPageSurface: React.FC<FlipbookPageSurfaceProps> = ({
    page,
    pageNumber,
    totalPages,
    showPageNumbers,
    isActive,
    hideOverlays = false,
    spineSide = 'none',
    coverMaterial = 'espresso-leather',
    coverVariant = 'none',
    showCoverOpenHint = false,
}) => {
    const { url: resolvedBgImage } = useResolvedFlipbookAsset(page.imageUrl);
    const [imgFailed, setImgFailed] = useState(false);

    // Render hardcover leather surface when displaying front or back cover
    if (coverVariant === 'front' || coverVariant === 'back') {
        return (
            <div className="relative w-full h-full overflow-hidden select-none">
                <LeatherCoverSurface
                    page={page}
                    material={coverMaterial}
                    variant={coverVariant}
                    showOpenHint={showCoverOpenHint}
                />
                {/* Allow pinned 3D/Video overlays even on cover if authored */}
                {!hideOverlays &&
                    page.overlays.map(overlay => (
                        <div
                            key={overlay.id}
                            style={{
                                position: 'absolute',
                                left: `${overlay.x}%`,
                                top: `${overlay.y}%`,
                                width: `${overlay.width}%`,
                                height: `${overlay.height}%`,
                                zIndex: 25,
                            }}
                        >
                            {overlay.type === '3d' && overlay.model3d && (
                                <Flipbook3DFrame
                                    config={{
                                        ...overlay.model3d,
                                        title: overlay.title || overlay.model3d.title,
                                    }}
                                    isActive={isActive}
                                    compact={true}
                                    className="shadow-retro-sm"
                                />
                            )}
                            {overlay.type === 'video' && overlay.video && (
                                <FlipbookVideoFrame
                                    config={{
                                        ...overlay.video,
                                        title: overlay.title || overlay.video.title,
                                    }}
                                    isActive={isActive}
                                    compact={true}
                                />
                            )}
                        </div>
                    ))}
            </div>
        );
    }

    const bgColor = page.backgroundColor || '#fdfaf5';
    const isDark = isDarkHex(bgColor) || page.kind === '3d-spread' || page.kind === 'video-spread';

    return (
        <div
            className="relative w-full h-full overflow-hidden select-none"
            style={{
                backgroundColor: bgColor,
                fontFamily: '"DM Sans", sans-serif',
            }}
        >
            {/* Subtle archival cotton paper fiber texture on light/editorial pages */}
            {!isDark && page.kind !== '3d-spread' && page.kind !== 'video-spread' && (
                <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none z-10"
                    style={{
                        backgroundImage: PAPER_GRAIN_SVG_URI,
                        backgroundSize: '140px 140px',
                    }}
                />
            )}
            {/* 1. Full-Page 3D Showcase Spread */}
            {page.kind === '3d-spread' && page.model3d && (
                <Flipbook3DFrame
                    config={page.model3d}
                    isActive={isActive}
                    compact={false}
                    className="border-0"
                />
            )}

            {/* 2. Full-Page Video Spread */}
            {page.kind === 'video-spread' && page.video && (
                <FlipbookVideoFrame
                    config={page.video}
                    isActive={isActive}
                    compact={false}
                />
            )}

            {/* 3. Rendered PDF / Uploaded Image Page */}
            {page.kind === 'image' && (
                <div className="w-full h-full flex items-center justify-center bg-[#f8f5ee]">
                    {resolvedBgImage && !imgFailed ? (
                        <img
                            src={resolvedBgImage}
                            alt={page.chapterTitle || `Page ${pageNumber}`}
                            referrerPolicy="no-referrer"
                            onError={() => setImgFailed(true)}
                            draggable={false}
                            className="w-full h-full object-contain"
                        />
                    ) : (
                        <div className="flex flex-col items-center justify-center p-6 text-center text-stone-500">
                            <ImageIcon size={28} className="mb-2 opacity-50" />
                            <span className="font-mono text-xs">
                                {page.folioNote || `Page ${pageNumber}`}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* 4. Editorial Cover / Monograph Text Page */}
            {page.kind === 'editorial' && (
                <div
                    className={`w-full h-full p-6 sm:p-8 flex flex-col justify-between ${
                        isDark ? 'text-[#f7f3ea]' : 'text-stone-900'
                    }`}
                >
                    <div>
                        {page.kicker && (
                            <p
                                className={`font-mono text-[10px] tracking-[0.18em] uppercase mb-3 ${
                                    isDark ? 'text-os-accent' : 'text-stone-500'
                                }`}
                            >
                                {page.kicker}
                            </p>
                        )}
                        {page.heading && (
                            <h3
                                className={`font-bold tracking-tight leading-[1.12] text-balance ${
                                    pageNumber === 1
                                        ? 'text-2xl sm:text-4xl mb-4'
                                        : 'text-xl sm:text-2xl mb-3'
                                }`}
                                style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
                            >
                                {page.heading}
                            </h3>
                        )}
                        {(page.heading || page.kicker) && (
                            <div
                                className={`h-px w-12 mb-4 ${
                                    isDark ? 'bg-os-accent/70' : 'bg-stone-800/30'
                                }`}
                            />
                        )}
                        {page.subtitle && (
                            <p
                                className={`text-xs sm:text-sm leading-relaxed mb-3 max-w-prose ${
                                    isDark ? 'text-stone-300' : 'text-stone-600'
                                }`}
                            >
                                {page.subtitle}
                            </p>
                        )}
                        {page.body && (
                            <p
                                className={`text-xs sm:text-[13px] leading-[1.7] max-w-prose whitespace-pre-line ${
                                    isDark ? 'text-stone-300' : 'text-stone-700'
                                }`}
                            >
                                {page.body}
                            </p>
                        )}
                    </div>

                    {page.folioNote && (
                        <div
                            className={`pt-3 border-t font-mono text-[10px] ${
                                isDark
                                    ? 'border-stone-700 text-stone-400'
                                    : 'border-stone-300/80 text-stone-500'
                            }`}
                        >
                            {page.folioNote}
                        </div>
                    )}
                </div>
            )}

            {/* 5. Reconstructed Adobe InDesign IDML Spread */}
            {page.kind === 'idml-spread' && (
                <div className="w-full h-full p-6 sm:p-7 flex flex-col justify-between text-stone-900 overflow-hidden">
                    <div className="space-y-3 overflow-hidden">
                        {page.kicker && (
                            <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-stone-500 border-b border-stone-300 pb-1.5">
                                {page.kicker}
                            </div>
                        )}
                        {(page.idmlBlocks || []).map(block => {
                            if (block.kind === 'heading') {
                                return (
                                    <h4
                                        key={block.id}
                                        className="text-lg sm:text-xl font-bold text-stone-900 leading-snug text-balance"
                                        style={{
                                            fontFamily: '"Bricolage Grotesque", sans-serif',
                                        }}
                                    >
                                        {block.text}
                                    </h4>
                                );
                            }
                            if (block.kind === 'caption') {
                                return (
                                    <p
                                        key={block.id}
                                        className="font-mono text-[10px] italic text-stone-500"
                                    >
                                        {block.text}
                                    </p>
                                );
                            }
                            if (block.kind === 'image-slot') {
                                return (
                                    <ResolvedIdmlImage
                                        key={block.id}
                                        imageUrl={block.imageUrl}
                                        label={block.imageLabel}
                                    />
                                );
                            }
                            return (
                                <p
                                    key={block.id}
                                    className="text-xs sm:text-[13px] leading-relaxed text-stone-700"
                                >
                                    {block.text}
                                </p>
                            );
                        })}
                    </div>
                    {page.folioNote && (
                        <div className="pt-2 border-t border-stone-300/70 font-mono text-[9px] text-stone-500 truncate">
                            {page.folioNote}
                        </div>
                    )}
                </div>
            )}

            {/* 6. Pinned Interactive Media Overlays (% coordinates) */}
            {!hideOverlays &&
                page.overlays.map(overlay => (
                    <div
                        key={overlay.id}
                        style={{
                            position: 'absolute',
                            left: `${overlay.x}%`,
                            top: `${overlay.y}%`,
                            width: `${overlay.width}%`,
                            height: `${overlay.height}%`,
                            zIndex: 15,
                        }}
                    >
                        {overlay.type === '3d' && overlay.model3d && (
                            <Flipbook3DFrame
                                config={{
                                    ...overlay.model3d,
                                    title: overlay.title || overlay.model3d.title,
                                }}
                                isActive={isActive}
                                compact={true}
                                className="shadow-retro-sm"
                            />
                        )}
                        {overlay.type === 'video' && overlay.video && (
                            <FlipbookVideoFrame
                                config={{
                                    ...overlay.video,
                                    title: overlay.title || overlay.video.title,
                                }}
                                isActive={isActive}
                                compact={true}
                            />
                        )}
                    </div>
                ))}

            {/* 7. Realistic Book Spine Gutter Valley & Page Curvature Lighting */}
            {spineSide === 'right' && (
                <div
                    aria-hidden="true"
                    className="absolute inset-y-0 right-0 w-12 pointer-events-none z-20"
                    style={{
                        background:
                            'linear-gradient(to left, rgba(20,16,12,0.28) 0%, rgba(20,16,12,0.12) 22%, rgba(255,252,245,0.16) 52%, transparent 100%)',
                    }}
                />
            )}
            {spineSide === 'left' && (
                <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-12 pointer-events-none z-20"
                    style={{
                        background:
                            'linear-gradient(to right, rgba(20,16,12,0.28) 0%, rgba(20,16,12,0.12) 22%, rgba(255,252,245,0.16) 52%, transparent 100%)',
                    }}
                />
            )}

            {/* 8. Folio Page Number */}
            {showPageNumbers && page.kind !== '3d-spread' && page.kind !== 'video-spread' && (
                <div
                    aria-hidden="true"
                    className={`absolute bottom-2.5 z-20 pointer-events-none font-mono text-[10px] tabular-nums ${
                        spineSide === 'right' ? 'left-4' : 'right-4'
                    } ${isDark ? 'text-stone-400' : 'text-stone-500'}`}
                >
                    {String(pageNumber).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
                </div>
            )}
        </div>
    );
};
