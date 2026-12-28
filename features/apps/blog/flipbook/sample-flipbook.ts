import type { BlogPost } from '../utils';
import {
    serializeFlipbookManifest,
    type FlipbookManifest,
} from './types';

export const SAMPLE_FLIPBOOK_ID = 'local-flipbook-sample-01';

/**
 * Built-in flagship sample Flipbook showcasing:
 *  - Editorial cover & essay spreads
 *  - Pinned interactive 3D overlay on an editorial page
 *  - Full-page Three.js 3D Exhibit spread
 *  - Pinned video overlay & full-page Video spread
 *  - Reconstructed InDesign IDML-style spread
 */
export function createSampleFlipbookManifest(): FlipbookManifest {
    return {
        version: 1,
        subtitle:
            'A tactile monograph exploring spatial UI, interactive 3D specimens, and motion studies embedded directly inside editorial spreads.',
        settings: {
            aspectRatio: '3:4',
            defaultSpreadMode: 'double',
            theme: 'archival',
            showPageNumbers: true,
            coverMaterial: 'espresso-leather',
        },
        pages: [
            {
                id: 'sample-p1-cover',
                kind: 'editorial',
                chapterTitle: 'Cover · Issue 01',
                backgroundColor: '#1f1d1a',
                kicker: 'COGITO PRESS · MONOGRAPH NO. 01',
                heading: 'Spatial Interfaces & Living Books',
                subtitle:
                    'Interactive print edition with live 3D specimens, embedded cinema frames, and responsive spread typography.',
                folioNote: 'Cogito Press · Drag edge to turn',
                overlays: [],
            },
            {
                id: 'sample-p2-essay',
                kind: 'editorial',
                chapterTitle: '01 · Beyond Static PDFs',
                backgroundColor: '#fdfaf5',
                kicker: 'Essay · Editorial Architecture',
                heading: 'Why Print Metaphors Still Matter',
                body: 'Flat scrolling strips documents of spatial memory. When ideas live on paired spreads, readers remember where a diagram sat on the page—top left, across the crease, beside a marginal note. By combining print-grade layout fidelity from InDesign and PDF exports with real-time WebGL and video layers, a document becomes an interactive exhibition space.',
                folioNote: 'Section I · Tactile Reading',
                overlays: [],
            },
            {
                id: 'sample-p3-pinned-3d',
                kind: 'editorial',
                chapterTitle: '02 · Pinned 3D Specimen',
                backgroundColor: '#f7f3ea',
                kicker: 'Interactive Margin Study',
                heading: 'Exhibit A: Architectural Pavilion',
                body: 'Drag directly inside the framed specimen below to orbit the stepped travertine pavilion. Overlays use normalized percentage coordinates so they remain locked to the magazine grid at every window size.',
                folioNote: 'Drag inside frame to orbit 3D model',
                overlays: [
                    {
                        id: 'ov-pavilion-01',
                        type: '3d',
                        x: 8,
                        y: 44,
                        width: 84,
                        height: 46,
                        title: 'Pavilion Maquette',
                        model3d: {
                            source: 'preset',
                            presetId: 'architectural-pavilion',
                            title: 'Pavilion Maquette',
                            caption: 'Travertine plinth · Brass skylight core',
                            lighting: 'warm-gallery',
                            autoRotate: true,
                            wireframe: false,
                            exploded: false,
                        },
                    },
                ],
            },
            {
                id: 'sample-p4-full-3d',
                kind: '3d-spread',
                chapterTitle: '03 · Full-Page 3D Gyroscope',
                backgroundColor: '#18181b',
                folioNote: 'Full-bleed Three.js studio stage',
                model3d: {
                    source: 'preset',
                    presetId: 'mechanical-gyroscope',
                    title: 'Precision Gimbal Gyroscope',
                    caption: 'Use the bottom dock to inspect exploded assembly, lighting rigs, or wireframe topology.',
                    lighting: 'studio',
                    autoRotate: true,
                    wireframe: false,
                    exploded: false,
                },
                overlays: [],
            },
            {
                id: 'sample-p5-idml',
                kind: 'idml-spread',
                chapterTitle: '04 · InDesign IDML Layout',
                backgroundColor: '#fdfaf5',
                kicker: 'IDML Package Preview',
                heading: 'Structured Editorial Frames',
                folioNote: 'Reconstructed from InDesign story frames',
                idmlBlocks: [
                    {
                        id: 'idml-h1',
                        kind: 'heading',
                        text: 'Bridging Desktop Publishing & Live Media',
                        x: 8,
                        y: 10,
                        width: 84,
                        height: 16,
                    },
                    {
                        id: 'idml-b1',
                        kind: 'body',
                        text: 'Export your magazine from Adobe InDesign as a high-resolution PDF for pixel-accurate artwork, or drop an .idml package to extract editable story columns and frame positions directly in the browser.',
                        x: 8,
                        y: 28,
                        width: 84,
                        height: 24,
                    },
                    {
                        id: 'idml-c1',
                        kind: 'caption',
                        text: 'Fig 2.1 — Pinned motion deck positioned over lower half of the spread.',
                        x: 8,
                        y: 54,
                        width: 84,
                        height: 8,
                    },
                ],
                overlays: [
                    {
                        id: 'ov-video-01',
                        type: 'video',
                        x: 8,
                        y: 62,
                        width: 84,
                        height: 30,
                        title: 'Motion Reel Study',
                        video: {
                            src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
                            title: 'Motion Study 01',
                            subtitle: 'Pinned Overlay Deck',
                            loop: true,
                            muted: true,
                        },
                    },
                ],
            },
            {
                id: 'sample-p6-full-video',
                kind: 'video-spread',
                chapterTitle: '05 · Full-Page Cinema Spread',
                backgroundColor: '#121212',
                folioNote: 'Auto-pauses when turning the page',
                video: {
                    src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
                    title: 'Botanical Motion Study',
                    subtitle: 'FULL-PAGE CINEMA PLATE · CC0 ARCHIVE',
                    loop: true,
                    muted: false,
                },
                overlays: [],
            },
            {
                id: 'sample-p7-monolith',
                kind: '3d-spread',
                chapterTitle: '06 · Blueprint 3D Monolith',
                backgroundColor: '#111827',
                folioNote: 'Blueprint studio lighting preset',
                model3d: {
                    source: 'preset',
                    presetId: 'isometric-monolith',
                    title: 'Isometric Data Monolith',
                    caption: 'Supports custom .GLB / .GLTF models uploaded from Blender or Spline.',
                    lighting: 'blueprint',
                    autoRotate: true,
                    wireframe: false,
                    exploded: false,
                },
                overlays: [],
            },
            {
                id: 'sample-p8-colophon',
                kind: 'editorial',
                chapterTitle: 'Colophon',
                backgroundColor: '#ede7db',
                kicker: 'Colophon · Test Lab Edition',
                heading: 'Build Your Own Issue',
                body: 'Click "Edit" in The Grand Archives or open The Scribe\'s Desk and switch to Flipbook Studio. Drop any PDF slide deck, image folder, or InDesign .idml archive—then pin custom videos or .glb 3D models onto any spread.',
                folioNote: 'Set in Bricolage Grotesque, DM Sans & Courier Prime',
                overlays: [],
            },
        ],
    };
}

export const SAMPLE_FLIPBOOK_POST: BlogPost = {
    id: SAMPLE_FLIPBOOK_ID,
    uuid: SAMPLE_FLIPBOOK_ID,
    title: 'Spatial Interfaces & Living Books — Issue 01',
    excerpt:
        'Interactive Flipbook · 8 pages · 3 3D exhibits · 2 videos — Test PDF/IDML layouts, pinned 3D models, and embedded cinema spreads.',
    date: 'Dec 27, 2026',
    category: 'Grimoires',
    author: 'Cogito Press',
    thumbnail: undefined,
    readTime: '8 pages',
    contentType: 'FLIPBOOK',
    content: serializeFlipbookManifest(createSampleFlipbookManifest()),
};
