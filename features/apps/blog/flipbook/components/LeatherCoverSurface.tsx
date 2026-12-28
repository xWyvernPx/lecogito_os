import React, { useState } from 'react';
import {
    FLIPBOOK_COVER_MATERIALS,
    type FlipbookCoverMaterial,
    type FlipbookPage,
} from '../types';
import { useResolvedFlipbookAsset } from '../store';

/**
 * Procedural full-grain pebbled leather texture encoded as an inline SVG data URI.
 * Zero external network calls, crisp at every DPI, blends naturally via overlay/soft-light.
 */
export const LEATHER_GRAIN_SVG_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.78' numOctaves='4' seed='11' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncR type='linear' slope='1.45' intercept='-0.22'/%3E%3CfeFuncG type='linear' slope='1.45' intercept='-0.22'/%3E%3CfeFuncB type='linear' slope='1.45' intercept='-0.22'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23g)' opacity='0.52'/%3E%3C/svg%3E")`;

/** Subtle fine-grain cotton paper fiber texture for interior pages */
export const PAPER_GRAIN_SVG_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='3' seed='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23p)' opacity='0.06'/%3E%3C/svg%3E")`;

export function getLeatherMaterial(material?: FlipbookCoverMaterial) {
    return (
        FLIPBOOK_COVER_MATERIALS[material ?? 'espresso-leather'] ??
        FLIPBOOK_COVER_MATERIALS['espresso-leather']
    );
}

interface LeatherCoverSurfaceProps {
    page: FlipbookPage;
    material?: FlipbookCoverMaterial;
    variant: 'front' | 'back';
    /** Optional subtle hint shown on closed cover */
    showOpenHint?: boolean;
}

/**
 * Hardcover Leather Book Cover (inspired by AI Studio Wrapped 2026 collector's edition).
 * Blends either editorial foil-debossed typography or imported PDF/image cover artwork
 * seamlessly into pebbled calfskin leather with raised spine ribbing and saddle-stitching.
 */
export const LeatherCoverSurface: React.FC<LeatherCoverSurfaceProps> = ({
    page,
    material = 'espresso-leather',
    variant,
    showOpenHint = false,
}) => {
    const palette = getLeatherMaterial(material);
    const { url: resolvedCoverImg } = useResolvedFlipbookAsset(page.imageUrl);
    const [imgFailed, setImgFailed] = useState(false);

    const hasCoverArtwork = Boolean(resolvedCoverImg && !imgFailed && page.kind === 'image');
    const isFront = variant === 'front';

    return (
        <div
            className="relative w-full h-full overflow-hidden select-none"
            style={{
                background: `radial-gradient(125% 110% at ${
                    isFront ? '28% 18%' : '72% 18%'
                }, ${palette.highlightHex} 0%, ${palette.baseHex} 46%, ${palette.deepHex} 100%)`,
                fontFamily: '"DM Sans", sans-serif',
            }}
        >
            {/* Full-grain leather pebble micro-relief */}
            <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                    backgroundImage: LEATHER_GRAIN_SVG_URI,
                    backgroundSize: '150px 150px',
                    mixBlendMode: 'overlay',
                    opacity: 0.72,
                }}
            />

            {/* Soft diagonal studio leather sheen */}
            <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                    background: isFront
                        ? 'linear-gradient(132deg, rgba(255,248,235,0.13) 0%, rgba(255,255,255,0.03) 34%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.28) 100%)'
                        : 'linear-gradient(228deg, rgba(255,248,235,0.11) 0%, rgba(255,255,255,0.02) 34%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.3) 100%)',
                }}
            />

            {/* Raised Bookbinder Spine & Deep Hinge Groove */}
            <div
                aria-hidden="true"
                className={`absolute inset-y-0 ${isFront ? 'left-0' : 'right-0'} w-7 sm:w-8 pointer-events-none z-20`}
                style={{
                    background: isFront
                        ? `linear-gradient(to right, rgba(0,0,0,0.45) 0%, rgba(255,245,230,0.12) 22%, rgba(0,0,0,0.12) 66%, rgba(0,0,0,0.52) 84%, rgba(255,240,210,0.14) 94%, transparent 100%)`
                        : `linear-gradient(to left, rgba(0,0,0,0.45) 0%, rgba(255,245,230,0.12) 22%, rgba(0,0,0,0.12) 66%, rgba(0,0,0,0.52) 84%, rgba(255,240,210,0.14) 94%, transparent 100%)`,
                }}
            >
                {/* Raised horizontal bookbinding spine bands */}
                {[18, 39, 61, 82].map(topPct => (
                    <div
                        key={topPct}
                        style={{
                            position: 'absolute',
                            top: `${topPct}%`,
                            left: 0,
                            right: 5,
                            height: 4,
                            background:
                                'linear-gradient(to bottom, rgba(255,245,230,0.18), rgba(0,0,0,0.45))',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.35)',
                        }}
                    />
                ))}
            </div>

            {/* Saddle-stitched Perimeter Border */}
            <div
                aria-hidden="true"
                className="absolute pointer-events-none z-10 rounded-[6px]"
                style={{
                    top: 10,
                    bottom: 10,
                    left: isFront ? 34 : 10,
                    right: isFront ? 10 : 34,
                    border: `1px dashed ${palette.stitchHex}`,
                    boxShadow: 'inset 0 1px 1px rgba(0,0,0,0.45)',
                }}
            />

            {/* Blind-debossed inner hairline rule */}
            <div
                aria-hidden="true"
                className="absolute pointer-events-none z-10 rounded-[3px]"
                style={{
                    top: 18,
                    bottom: 18,
                    left: isFront ? 42 : 18,
                    right: isFront ? 18 : 42,
                    border: '1px solid rgba(0,0,0,0.28)',
                    boxShadow: '0 1px 0 rgba(255,240,210,0.08)',
                }}
            />

            {/* Cover Content Layer */}
            {hasCoverArtwork ? (
                /* PDF / Image Cover cleanly recessed and blended into the leather cover plate */
                <div
                    className="relative z-10 w-full h-full flex items-center justify-center"
                    style={{
                        paddingTop: 26,
                        paddingBottom: 26,
                        paddingLeft: isFront ? 48 : 24,
                        paddingRight: isFront ? 24 : 48,
                    }}
                >
                    <div
                        className="relative w-full h-full overflow-hidden rounded-[3px]"
                        style={{
                            boxShadow:
                                'inset 0 2px 10px rgba(0,0,0,0.55), 0 1px 0 rgba(255,240,210,0.18)',
                            border: '1px solid rgba(0,0,0,0.5)',
                        }}
                    >
                        <img
                            src={resolvedCoverImg}
                            alt={page.chapterTitle || 'Flipbook Cover'}
                            referrerPolicy="no-referrer"
                            onError={() => setImgFailed(true)}
                            draggable={false}
                            className="w-full h-full object-cover"
                        />
                        {/* Subtle leather-grain blend over artwork so it feels printed into the cover */}
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                                backgroundImage: LEATHER_GRAIN_SVG_URI,
                                backgroundSize: '150px 150px',
                                mixBlendMode: 'soft-light',
                                opacity: 0.42,
                            }}
                        />
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                                boxShadow: 'inset 0 0 24px rgba(0,0,0,0.34)',
                            }}
                        />
                    </div>
                </div>
            ) : isFront ? (
                /* Foil-stamped & blind-debossed Luxury Collector's Cover */
                <div
                    className="relative z-10 w-full h-full flex flex-col justify-between"
                    style={{
                        paddingTop: 34,
                        paddingBottom: 30,
                        paddingLeft: 56,
                        paddingRight: 30,
                    }}
                >
                    {/* Top Edition Crest & Kicker */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <span
                                className="font-mono text-[9px] sm:text-[10px] tracking-[0.22em] uppercase"
                                style={{
                                    color: palette.foilMutedHex,
                                    textShadow: '0 1px 1px rgba(0,0,0,0.65)',
                                }}
                            >
                                {page.kicker || 'Collector Edition'}
                            </span>
                            {/* Debossed Brass Emblem Seal */}
                            <div
                                aria-hidden="true"
                                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                                style={{
                                    border: `1px solid ${palette.foilMutedHex}`,
                                    boxShadow:
                                        'inset 0 1px 3px rgba(0,0,0,0.6), 0 1px 0 rgba(255,240,210,0.14)',
                                }}
                            >
                                <div
                                    className="w-2.5 h-2.5 rotate-45"
                                    style={{
                                        border: `1px solid ${palette.foilHex}`,
                                    }}
                                />
                            </div>
                        </div>

                        {/* Gold-Foil Debossed Title */}
                        <div className="pt-4 sm:pt-6">
                            <h3
                                className="text-2xl sm:text-[34px] font-bold tracking-tight leading-[1.08] text-balance"
                                style={{
                                    fontFamily: '"Bricolage Grotesque", Georgia, serif',
                                    color: palette.foilHex,
                                    textShadow:
                                        '0 2px 3px rgba(0,0,0,0.72), 0 -1px 0 rgba(255,250,235,0.22)',
                                }}
                            >
                                {page.heading || page.chapterTitle || 'Interactive Monograph'}
                            </h3>

                            {/* Recessed Foil Rule */}
                            <div
                                className="mt-5 mb-4 h-px w-16"
                                style={{
                                    background: `linear-gradient(to right, ${palette.foilHex}, transparent)`,
                                    boxShadow: '0 1px 1px rgba(0,0,0,0.55)',
                                }}
                            />

                            {page.subtitle && (
                                <p
                                    className="text-xs sm:text-[13px] leading-relaxed max-w-[34ch]"
                                    style={{
                                        color: 'rgba(244, 236, 221, 0.8)',
                                        textShadow: '0 1px 2px rgba(0,0,0,0.55)',
                                    }}
                                >
                                    {page.subtitle}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Center Subtle Blind-Debossed Geometric Plate */}
                    <div
                        aria-hidden="true"
                        className="my-auto py-3 flex items-center gap-3 opacity-75"
                    >
                        <div
                            className="h-px flex-1"
                            style={{
                                background: 'rgba(0,0,0,0.38)',
                                boxShadow: '0 1px 0 rgba(255,240,210,0.1)',
                            }}
                        />
                        <div
                            className="w-12 h-12 rounded-full flex items-center justify-center"
                            style={{
                                background: 'rgba(0,0,0,0.18)',
                                border: `1px solid ${palette.stitchHex}`,
                                boxShadow:
                                    'inset 0 2px 5px rgba(0,0,0,0.55), 0 1px 0 rgba(255,240,210,0.12)',
                            }}
                        >
                            <div
                                className="w-6 h-6 rounded-full"
                                style={{
                                    border: `1px solid ${palette.foilMutedHex}`,
                                }}
                            />
                        </div>
                        <div
                            className="h-px flex-1"
                            style={{
                                background: 'rgba(0,0,0,0.38)',
                                boxShadow: '0 1px 0 rgba(255,240,210,0.1)',
                            }}
                        />
                    </div>

                    {/* Bottom Foil Colophon */}
                    <div
                        className="pt-3 flex items-center justify-between gap-2 font-mono text-[9px] sm:text-[10px]"
                        style={{
                            borderTop: `1px solid ${palette.stitchHex}`,
                            color: palette.foilMutedHex,
                            textShadow: '0 1px 1px rgba(0,0,0,0.65)',
                        }}
                    >
                        <span className="truncate">
                            {page.folioNote || 'Cogito OS Press'}
                        </span>
                        {showOpenHint && (
                            <span className="whitespace-nowrap shrink-0 opacity-85">
                                Drag edge to open →
                            </span>
                        )}
                    </div>
                </div>
            ) : (
                /* Back Leather Cover */
                <div
                    className="relative z-10 w-full h-full flex flex-col items-center justify-center text-center"
                    style={{
                        paddingTop: 36,
                        paddingBottom: 36,
                        paddingLeft: 32,
                        paddingRight: 52,
                    }}
                >
                    <div
                        className="w-14 h-14 rounded-full flex items-center justify-center mb-4"
                        style={{
                            background: 'rgba(0,0,0,0.2)',
                            border: `1px solid ${palette.stitchHex}`,
                            boxShadow:
                                'inset 0 2px 6px rgba(0,0,0,0.6), 0 1px 0 rgba(255,240,210,0.12)',
                        }}
                    >
                        <div
                            className="w-4 h-4 rotate-45"
                            style={{ border: `1px solid ${palette.foilMutedHex}` }}
                        />
                    </div>
                    <p
                        className="font-mono text-[10px] tracking-[0.2em] uppercase mb-1"
                        style={{
                            color: palette.foilHex,
                            textShadow: '0 1px 2px rgba(0,0,0,0.7)',
                        }}
                    >
                        {page.heading || 'Finis'}
                    </p>
                    <p
                        className="font-mono text-[9px] max-w-[26ch]"
                        style={{ color: palette.foilMutedHex }}
                    >
                        {page.folioNote || 'Bound in Cogito OS Interactive Press'}
                    </p>
                </div>
            )}

            {/* Hardcover Beveled Outer Edge Lighting */}
            <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-30"
                style={{
                    boxShadow: isFront
                        ? 'inset -2px 0 4px rgba(0,0,0,0.42), inset 0 2px 2px rgba(255,245,230,0.12), inset 0 -2px 4px rgba(0,0,0,0.45)'
                        : 'inset 2px 0 4px rgba(0,0,0,0.42), inset 0 2px 2px rgba(255,245,230,0.12), inset 0 -2px 4px rgba(0,0,0,0.45)',
                }}
            />
        </div>
    );
};
