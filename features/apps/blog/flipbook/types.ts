/**
 * Flipbook domain types, versioned JSON manifest serialization,
 * bounds clamping, and TOC / excerpt helpers.
 */

export type FlipbookAspectRatio = '3:4' | '16:9' | '4:3' | '1:1';
export type FlipbookTheme = 'archival' | 'studio-dark';
export type FlipbookSpreadMode = 'double' | 'single';
export type FlipbookCoverMaterial =
    | 'espresso-leather'
    | 'obsidian-leather'
    | 'oxblood-leather'
    | 'forest-leather'
    | 'saddle-tan';

export type Flipbook3DPresetId =
    | 'architectural-pavilion'
    | 'mechanical-gyroscope'
    | 'isometric-monolith';

export type FlipbookLightingPreset = 'studio' | 'warm-gallery' | 'blueprint';

export interface FlipbookVideoConfig {
    src: string;
    title?: string;
    subtitle?: string;
    poster?: string;
    loop?: boolean;
    muted?: boolean;
}

export interface Flipbook3DConfig {
    source: 'preset' | 'glb';
    presetId?: Flipbook3DPresetId;
    modelUrl?: string;
    title?: string;
    caption?: string;
    lighting?: FlipbookLightingPreset;
    autoRotate?: boolean;
    wireframe?: boolean;
    exploded?: boolean;
}

export interface FlipbookOverlay {
    id: string;
    type: 'video' | '3d';
    /** Normalized percentage coordinates (0–100) relative to host page */
    x: number;
    y: number;
    width: number;
    height: number;
    title?: string;
    video?: FlipbookVideoConfig;
    model3d?: Flipbook3DConfig;
}

export interface FlipbookIdmlBlock {
    id: string;
    kind: 'heading' | 'body' | 'caption' | 'image-slot';
    text?: string;
    imageUrl?: string;
    imageLabel?: string;
    /** Optional normalized layout box (0–100%) extracted from IDML GeometricBounds */
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

export type FlipbookPageKind =
    | 'image'
    | 'editorial'
    | 'idml-spread'
    | 'video-spread'
    | '3d-spread';

export interface FlipbookPage {
    id: string;
    kind: FlipbookPageKind;
    chapterTitle?: string;
    backgroundColor?: string;
    /** Rendered PDF page image, uploaded image slide, or background plate */
    imageUrl?: string;
    /** Editorial / cover text fields */
    kicker?: string;
    heading?: string;
    subtitle?: string;
    body?: string;
    folioNote?: string;
    /** Structured text & image slots parsed from InDesign .idml */
    idmlBlocks?: FlipbookIdmlBlock[];
    /** Full-page video spread config */
    video?: FlipbookVideoConfig;
    /** Full-page 3D showcase spread config */
    model3d?: Flipbook3DConfig;
    /** Pinned interactive media overlays on top of this page */
    overlays: FlipbookOverlay[];
}

export interface FlipbookSettings {
    aspectRatio: FlipbookAspectRatio;
    defaultSpreadMode: FlipbookSpreadMode;
    theme: FlipbookTheme;
    showPageNumbers: boolean;
    coverMaterial?: FlipbookCoverMaterial;
}

export interface FlipbookManifest {
    version: 1;
    subtitle?: string;
    settings: FlipbookSettings;
    pages: FlipbookPage[];
}

export const FLIPBOOK_ASPECT_RATIOS: Record<
    FlipbookAspectRatio,
    { label: string; ratio: number; cssAspect: string }
> = {
    '3:4': { label: 'Magazine (3:4)', ratio: 3 / 4, cssAspect: '3 / 4' },
    '4:3': { label: 'Monograph (4:3)', ratio: 4 / 3, cssAspect: '4 / 3' },
    '16:9': { label: 'Slide Deck (16:9)', ratio: 16 / 9, cssAspect: '16 / 9' },
    '1:1': { label: 'Square Lookbook (1:1)', ratio: 1, cssAspect: '1 / 1' },
};

export const FLIPBOOK_3D_PRESETS: Record<
    Flipbook3DPresetId,
    { label: string; subtitle: string }
> = {
    'architectural-pavilion': {
        label: 'Architectural Pavilion',
        subtitle: 'Stepped travertine plinth, colonnade & brass skylight core',
    },
    'mechanical-gyroscope': {
        label: 'Mechanical Gyroscope',
        subtitle: 'Precision gimbal rings with brushed brass rotor assembly',
    },
    'isometric-monolith': {
        label: 'Isometric Monolith',
        subtitle: 'Suspended crystalline prism with orbiting telemetry rings',
    },
};

export const FLIPBOOK_COVER_MATERIALS: Record<
    FlipbookCoverMaterial,
    {
        label: string;
        baseHex: string;
        deepHex: string;
        highlightHex: string;
        foilHex: string;
        foilMutedHex: string;
        stitchHex: string;
        ribbonHex: string;
    }
> = {
    'espresso-leather': {
        label: 'Espresso Calfskin',
        baseHex: '#2d1e17',
        deepHex: '#19100c',
        highlightHex: '#4b3327',
        foilHex: '#e6c98b',
        foilMutedHex: '#b99c67',
        stitchHex: 'rgba(230, 201, 139, 0.34)',
        ribbonHex: '#9f2b2b',
    },
    'obsidian-leather': {
        label: 'Obsidian Pebble',
        baseHex: '#1f2024',
        deepHex: '#111215',
        highlightHex: '#35373e',
        foilHex: '#e4dfd3',
        foilMutedHex: '#9c968b',
        stitchHex: 'rgba(228, 223, 211, 0.28)',
        ribbonHex: '#c85a32',
    },
    'oxblood-leather': {
        label: 'Oxblood Heritage',
        baseHex: '#4b1d22',
        deepHex: '#290d11',
        highlightHex: '#6c2b32',
        foilHex: '#ebd096',
        foilMutedHex: '#be9f67',
        stitchHex: 'rgba(235, 208, 150, 0.32)',
        ribbonHex: '#d4a657',
    },
    'forest-leather': {
        label: 'Forest Morocco',
        baseHex: '#193027',
        deepHex: '#0d1c16',
        highlightHex: '#294a3d',
        foilHex: '#e4c887',
        foilMutedHex: '#a7966c',
        stitchHex: 'rgba(228, 200, 135, 0.32)',
        ribbonHex: '#8d2a2a',
    },
    'saddle-tan': {
        label: 'Saddle Cognac',
        baseHex: '#734224',
        deepHex: '#4a2814',
        highlightHex: '#975b34',
        foilHex: '#f6e7c8',
        foilMutedHex: '#d5b789',
        stitchHex: 'rgba(246, 231, 200, 0.38)',
        ribbonHex: '#28362e',
    },
};

export const DEFAULT_FLIPBOOK_SETTINGS: FlipbookSettings = {
    aspectRatio: '3:4',
    defaultSpreadMode: 'double',
    theme: 'archival',
    showPageNumbers: true,
    coverMaterial: 'espresso-leather',
};

export function generateFlipbookId(prefix = 'fb'): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Clamp normalized overlay bounds (%) so frames always stay inside the page.
 */
export function clampOverlayBounds(bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
}): { x: number; y: number; width: number; height: number } {
    const width = Math.max(18, Math.min(100, Math.round(bounds.width * 10) / 10));
    const height = Math.max(16, Math.min(100, Math.round(bounds.height * 10) / 10));
    const x = Math.max(0, Math.min(100 - width, Math.round(bounds.x * 10) / 10));
    const y = Math.max(0, Math.min(100 - height, Math.round(bounds.y * 10) / 10));
    return { x, y, width, height };
}

export function createEmptyFlipbookManifest(): FlipbookManifest {
    return {
        version: 1,
        subtitle: 'Interactive Digital Publication',
        settings: { ...DEFAULT_FLIPBOOK_SETTINGS },
        pages: [
            {
                id: generateFlipbookId('page'),
                kind: 'editorial',
                chapterTitle: 'Cover',
                backgroundColor: '#f7f3ea',
                kicker: 'Issue 01 · Interactive Edition',
                heading: 'Untitled Flipbook',
                subtitle: 'Import a PDF, slide deck, or InDesign IDML package — or compose pages with embedded 3D & Video.',
                folioNote: 'Cogito OS Press',
                overlays: [],
            },
            {
                id: generateFlipbookId('page'),
                kind: 'editorial',
                chapterTitle: 'Introduction',
                backgroundColor: '#fdfaf5',
                kicker: 'Chapter 01',
                heading: 'Start Your Story',
                body: 'Use the left filmstrip to import PDF exports from InDesign, Keynote, or PowerPoint, add image spreads, or pin interactive 3D and video frames directly onto any page.',
                overlays: [],
            },
        ],
    };
}

export function serializeFlipbookManifest(manifest: FlipbookManifest): string {
    return JSON.stringify(manifest);
}

/**
 * Safely parse a serialized FlipbookManifest JSON string.
 * Returns null if the string is not a valid flipbook manifest.
 */
export function parseFlipbookManifest(raw: string | undefined): FlipbookManifest | null {
    if (!raw?.trim()) return null;
    try {
        const parsed = JSON.parse(raw) as Partial<FlipbookManifest>;
        if (
            !parsed ||
            typeof parsed !== 'object' ||
            parsed.version !== 1 ||
            !Array.isArray(parsed.pages)
        ) {
            return null;
        }
        const settings: FlipbookSettings = {
            aspectRatio:
                parsed.settings?.aspectRatio &&
                parsed.settings.aspectRatio in FLIPBOOK_ASPECT_RATIOS
                    ? parsed.settings.aspectRatio
                    : DEFAULT_FLIPBOOK_SETTINGS.aspectRatio,
            defaultSpreadMode:
                parsed.settings?.defaultSpreadMode === 'single' ? 'single' : 'double',
            theme:
                parsed.settings?.theme === 'studio-dark' ? 'studio-dark' : 'archival',
            showPageNumbers: parsed.settings?.showPageNumbers ?? true,
            coverMaterial:
                parsed.settings?.coverMaterial &&
                parsed.settings.coverMaterial in FLIPBOOK_COVER_MATERIALS
                    ? parsed.settings.coverMaterial
                    : DEFAULT_FLIPBOOK_SETTINGS.coverMaterial,
        };

        const pages: FlipbookPage[] = parsed.pages.map((p, index) => ({
            id: p?.id || `page_${index + 1}`,
            kind: p?.kind || 'editorial',
            chapterTitle: p?.chapterTitle,
            backgroundColor: p?.backgroundColor,
            imageUrl: p?.imageUrl,
            kicker: p?.kicker,
            heading: p?.heading,
            subtitle: p?.subtitle,
            body: p?.body,
            folioNote: p?.folioNote,
            idmlBlocks: Array.isArray(p?.idmlBlocks) ? p.idmlBlocks : undefined,
            video: p?.video,
            model3d: p?.model3d,
            overlays: Array.isArray(p?.overlays)
                ? p.overlays.map(ov => ({
                      ...ov,
                      ...clampOverlayBounds(ov),
                  }))
                : [],
        }));

        return {
            version: 1,
            subtitle: parsed.subtitle,
            settings,
            pages,
        };
    } catch {
        return null;
    }
}

/**
 * Extract chapter headings from a FlipbookManifest for BlogDetail's TOC sidebar.
 */
export function extractFlipbookHeadings(
    manifest: FlipbookManifest | null,
): Array<{ level: number; text: string; id: string; pageIndex: number }> {
    if (!manifest) return [];
    const items: Array<{ level: number; text: string; id: string; pageIndex: number }> = [];
    manifest.pages.forEach((page, pageIndex) => {
        const label =
            page.chapterTitle?.trim() ||
            page.heading?.trim() ||
            (page.kind === '3d-spread'
                ? page.model3d?.title || `3D Exhibit (p.${pageIndex + 1})`
                : page.kind === 'video-spread'
                  ? page.video?.title || `Video Feature (p.${pageIndex + 1})`
                  : '');
        if (label) {
            items.push({
                level: pageIndex === 0 ? 1 : 2,
                text: `${String(pageIndex + 1).padStart(2, '0')} · ${label}`,
                id: `flipbook-page-${pageIndex}`,
                pageIndex,
            });
        }
    });
    return items;
}

/**
 * Generate a clean human-readable excerpt for blog cards & search results.
 */
export function extractFlipbookExcerpt(
    manifest: FlipbookManifest | null,
    maxLen = 200,
): string {
    if (!manifest) return 'Interactive flipping book publication.';
    const pageCount = manifest.pages.length;
    const count3d =
        manifest.pages.filter(p => p.kind === '3d-spread').length +
        manifest.pages.reduce(
            (acc, p) => acc + p.overlays.filter(o => o.type === '3d').length,
            0,
        );
    const countVideo =
        manifest.pages.filter(p => p.kind === 'video-spread').length +
        manifest.pages.reduce(
            (acc, p) => acc + p.overlays.filter(o => o.type === 'video').length,
            0,
        );

    const parts: string[] = [`Interactive Flipbook · ${pageCount} pages`];
    if (count3d > 0) parts.push(`${count3d} 3D ${count3d === 1 ? 'exhibit' : 'exhibits'}`);
    if (countVideo > 0) parts.push(`${countVideo} ${countVideo === 1 ? 'video' : 'videos'}`);

    const summaryText =
        manifest.subtitle ||
        manifest.pages.find(p => p.subtitle)?.subtitle ||
        manifest.pages.find(p => p.body)?.body ||
        '';

    const combined = summaryText ? `${parts.join(' · ')} — ${summaryText}` : parts.join(' · ');
    return combined.length > maxLen ? `${combined.slice(0, maxLen)}…` : combined;
}
