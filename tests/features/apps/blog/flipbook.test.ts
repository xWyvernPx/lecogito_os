import { describe, expect, it, beforeEach } from 'vitest';
import JSZip from 'jszip';
import {
    clampOverlayBounds,
    createEmptyFlipbookManifest,
    extractFlipbookExcerpt,
    extractFlipbookHeadings,
    parseFlipbookManifest,
    serializeFlipbookManifest,
} from '@/features/apps/blog/flipbook/types';
import {
    SAMPLE_FLIPBOOK_ID,
    SAMPLE_FLIPBOOK_POST,
    createSampleFlipbookManifest,
} from '@/features/apps/blog/flipbook/sample-flipbook';
import {
    detectAspectRatioFromDimensions,
    importFlipbookFiles,
    importIdmlFile,
    parseIdmlXmlBundle,
} from '@/features/apps/blog/flipbook/importers';
import {
    BlogContentFacade,
    isFlipbookContentType,
} from '@/features/apps/blog/blog-content-facade';
import { useLocalFlipbookStore } from '@/features/apps/blog/flipbook/store';
import {
    computeDragFlipProgress,
    easeInOutCubic,
    easeOutCubic,
    shouldCommitFlip,
} from '@/features/apps/blog/flipbook/flip-physics';

describe('Flipbook Manifest & Serialization', () => {
    it('round-trips a FlipbookManifest and clamps out-of-range overlay bounds', () => {
        const manifest = createEmptyFlipbookManifest();
        manifest.pages[0].overlays.push({
            id: 'ov_oob',
            type: '3d',
            x: 92,
            y: -15,
            width: 40,
            height: 5,
            model3d: { source: 'preset', presetId: 'architectural-pavilion' },
        });

        const raw = serializeFlipbookManifest(manifest);
        const parsed = parseFlipbookManifest(raw);
        expect(parsed).not.toBeNull();
        expect(parsed!.version).toBe(1);
        expect(parsed!.pages).toHaveLength(2);

        const clamped = parsed!.pages[0].overlays[0];
        expect(clamped.width).toBe(40);
        expect(clamped.height).toBe(16); // min height clamp
        expect(clamped.x).toBe(60); // 100 - 40
        expect(clamped.y).toBe(0); // min y clamp
    });

    it('rejects malformed or non-flipbook JSON cleanly', () => {
        expect(parseFlipbookManifest('')).toBeNull();
        expect(parseFlipbookManifest('not json')).toBeNull();
        expect(parseFlipbookManifest(JSON.stringify({ version: 2, pages: [] }))).toBeNull();
        expect(parseFlipbookManifest(JSON.stringify([{ type: 'paragraph' }]))).toBeNull();
    });

    it('clamps overlay coordinates consistently', () => {
        expect(clampOverlayBounds({ x: -10, y: 120, width: 10, height: 150 })).toEqual({
            x: 0,
            y: 0,
            width: 18,
            height: 100,
        });
    });

    it('extracts chapter headings and human-readable media counts for excerpt', () => {
        const sample = createSampleFlipbookManifest();
        const headings = extractFlipbookHeadings(sample);
        expect(headings.length).toBe(sample.pages.length);
        expect(headings[0].id).toBe('flipbook-page-0');
        expect(headings[3].id).toBe('flipbook-page-3');

        const excerpt = extractFlipbookExcerpt(sample);
        expect(excerpt).toContain('Interactive Flipbook');
        expect(excerpt).toContain('8 pages');
        expect(excerpt).toContain('3D exhibits');
        expect(excerpt).toContain('videos');
    });

    it('persists leather coverMaterial and safely falls back for unknown values', () => {
        const manifest = createEmptyFlipbookManifest();
        manifest.settings.coverMaterial = 'oxblood-leather';

        const parsed = parseFlipbookManifest(serializeFlipbookManifest(manifest));
        expect(parsed?.settings.coverMaterial).toBe('oxblood-leather');

        const malformedMaterialJson = JSON.stringify({
            ...manifest,
            settings: { ...manifest.settings, coverMaterial: 'neon-plastic' },
        });
        const fallbackParsed = parseFlipbookManifest(malformedMaterialJson);
        expect(fallbackParsed?.settings.coverMaterial).toBe('espresso-leather');
    });
});

describe('BlogContentFacade FLIPBOOK integration', () => {
    it('detects FLIPBOOK content type and delegates excerpt & TOC headings', () => {
        expect(isFlipbookContentType('FLIPBOOK')).toBe(true);
        expect(isFlipbookContentType('flipbook')).toBe(true);
        expect(isFlipbookContentType('BLOCK')).toBe(false);

        const excerpt = BlogContentFacade.toExcerpt(
            SAMPLE_FLIPBOOK_POST.content ?? '',
            'FLIPBOOK',
        );
        expect(excerpt).toContain('Interactive Flipbook · 8 pages');

        const headings = BlogContentFacade.toHeadings(
            SAMPLE_FLIPBOOK_POST.content ?? '',
            'FLIPBOOK',
        );
        expect(headings.length).toBeGreaterThanOrEqual(6);
        expect(headings[0].id).toBe('flipbook-page-0');
    });
});

describe('Flipbook Importers (IDML & .indd guard)', () => {
    it('detects page aspect ratios accurately from dimensions', () => {
        expect(detectAspectRatioFromDimensions(1920, 1080)).toBe('16:9');
        expect(detectAspectRatioFromDimensions(1200, 900)).toBe('4:3');
        expect(detectAspectRatioFromDimensions(1000, 1000)).toBe('1:1');
        expect(detectAspectRatioFromDimensions(600, 800)).toBe('3:4');
    });

    it('parses an InDesign IDML XML bundle with spreads, stories, and linked image slots', () => {
        const result = parseIdmlXmlBundle({
            fileName: 'Architecture_Issue_04.idml',
            designmapXml: `<?xml version="1.0" encoding="UTF-8"?>
                <Document xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging">
                    <idPkg:Spread src="Spreads/Spread_u100.xml" />
                </Document>`,
            spreads: {
                'Spreads/Spread_u100.xml': `<?xml version="1.0" encoding="UTF-8"?>
                    <idPkg:Spread>
                        <Spread Self="u100">
                            <Page Self="u101" GeometricBounds="0 0 792 612" />
                            <TextFrame Self="u102" ParentStory="u200" />
                            <Rectangle Self="u103">
                                <Image Self="u104">
                                    <Link Self="u105" LinkResourceURI="file:/Assets/pavilion-hero.jpg" />
                                </Image>
                            </Rectangle>
                        </Spread>
                    </idPkg:Spread>`,
            },
            stories: {
                'Stories/Story_u200.xml': `<?xml version="1.0" encoding="UTF-8"?>
                    <idPkg:Story>
                        <Story Self="u200">
                            <ParagraphStyleRange>
                                <CharacterStyleRange>
                                    <Content>Spatial Typography in Print</Content>
                                </CharacterStyleRange>
                            </ParagraphStyleRange>
                            <ParagraphStyleRange>
                                <CharacterStyleRange>
                                    <Content>Editorial grids meet interactive WebGL models.</Content>
                                </CharacterStyleRange>
                            </ParagraphStyleRange>
                        </Story>
                    </idPkg:Story>`,
            },
        });

        expect(result.pages).toHaveLength(1);
        expect(result.detectedAspectRatio).toBe('3:4');
        expect(result.pages[0].kind).toBe('idml-spread');
        expect(result.pages[0].chapterTitle).toBe('Spatial Typography in Print');
        expect(result.pages[0].idmlBlocks?.map(b => b.kind)).toEqual([
            'heading',
            'body',
            'image-slot',
        ]);
        expect(result.pages[0].idmlBlocks?.[2].imageLabel).toBe('pavilion-hero.jpg');
    });

    it('unpacks and parses a real zipped .idml File', async () => {
        const zip = new JSZip();
        zip.file(
            'designmap.xml',
            `<Document xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging">
                <idPkg:Spread src="Spreads/Spread_1.xml" />
            </Document>`,
        );
        zip.file(
            'Spreads/Spread_1.xml',
            `<idPkg:Spread><Spread Self="s1"><Page Self="p1" GeometricBounds="0 0 600 800" /><TextFrame Self="tf1" ParentStory="st1" /></Spread></idPkg:Spread>`,
        );
        zip.file(
            'Stories/Story_1.xml',
            `<idPkg:Story><Story Self="st1"><ParagraphStyleRange><Content>Keynote Monograph</Content></ParagraphStyleRange></Story></idPkg:Story>`,
        );

        const uint8 = await zip.generateAsync({ type: 'uint8array' });
        const file = new File([uint8], 'monograph.idml', {
            type: 'application/vnd.adobe.indesign-idml-package',
        });

        const parsed = await importIdmlFile(file, {
            storeAsset: async (_blob, name) => `mock://${name}`,
        });
        expect(parsed.pages).toHaveLength(1);
        expect(parsed.detectedAspectRatio).toBe('4:3');
        expect(parsed.pages[0].heading).toBe('Keynote Monograph');
    });

    it('gives clear PDF / IDML export instructions when a binary .indd file is uploaded', async () => {
        const inddFile = new File(['binary'], 'magazine-final.indd', {
            type: 'application/octet-stream',
        });
        await expect(importFlipbookFiles([inddFile])).rejects.toThrow(
            /proprietary binary Adobe InDesign file.*Adobe PDF.*idml/i,
        );
    });
});

describe('Local Flipbook Sandbox Store', () => {
    beforeEach(() => {
        useLocalFlipbookStore.getState().resetSampleFlipbook();
    });

    it('includes the flagship sample flipbook and supports save/update/delete', () => {
        const initial = useLocalFlipbookStore.getState().localFlipbooks;
        expect(initial.some(p => p.id === SAMPLE_FLIPBOOK_ID)).toBe(true);

        const customPost = {
            ...SAMPLE_FLIPBOOK_POST,
            id: 'local-flipbook-test-99',
            uuid: 'local-flipbook-test-99',
            title: 'My Custom Test Flipbook',
        };

        useLocalFlipbookStore.getState().saveLocalFlipbook(customPost);
        expect(
            useLocalFlipbookStore
                .getState()
                .localFlipbooks.find(p => p.id === 'local-flipbook-test-99')?.title,
        ).toBe('My Custom Test Flipbook');

        // Update existing
        useLocalFlipbookStore.getState().saveLocalFlipbook({
            ...customPost,
            title: 'Updated Custom Test Flipbook',
        });
        expect(
            useLocalFlipbookStore
                .getState()
                .localFlipbooks.filter(p => p.id === 'local-flipbook-test-99'),
        ).toHaveLength(1);
        expect(
            useLocalFlipbookStore
                .getState()
                .localFlipbooks.find(p => p.id === 'local-flipbook-test-99')?.title,
        ).toBe('Updated Custom Test Flipbook');

        // Delete
        useLocalFlipbookStore.getState().deleteLocalFlipbook('local-flipbook-test-99');
        expect(
            useLocalFlipbookStore
                .getState()
                .localFlipbooks.find(p => p.id === 'local-flipbook-test-99'),
        ).toBeUndefined();
    });
});

describe('Issuu-Style Drag-to-Flip Physics', () => {
    it('starts at exact progress 0 on grab and maps cursor position smoothly to [0, 1] for next/prev drags', () => {
        const bookLeft = 100;
        const pageWidth = 400;
        const bookWidth = 800;

        // Grabbing right page near outer edge and dragging left ("next")
        const grabNextX = 860;
        expect(
            computeDragFlipProgress({
                pointerX: grabNextX,
                grabStartX: grabNextX,
                bookLeft,
                bookWidth,
                pageWidth,
                direction: 'next',
            }),
        ).toBe(0);

        const midNext = computeDragFlipProgress({
            pointerX: 500,
            grabStartX: grabNextX,
            bookLeft,
            bookWidth,
            pageWidth,
            direction: 'next',
        });
        expect(midNext).toBeGreaterThan(0.4);
        expect(midNext).toBeLessThan(0.6);

        // Dragging past left edge clamps at 1; dragging right of grab clamps at 0
        expect(
            computeDragFlipProgress({
                pointerX: 40,
                grabStartX: grabNextX,
                bookLeft,
                bookWidth,
                pageWidth,
                direction: 'next',
            }),
        ).toBe(1);
        expect(
            computeDragFlipProgress({
                pointerX: 960,
                grabStartX: grabNextX,
                bookLeft,
                bookWidth,
                pageWidth,
                direction: 'next',
            }),
        ).toBe(0);

        // Grabbing left page near outer edge and dragging right ("prev")
        const grabPrevX = 140;
        expect(
            computeDragFlipProgress({
                pointerX: grabPrevX,
                grabStartX: grabPrevX,
                bookLeft,
                bookWidth,
                pageWidth,
                direction: 'prev',
            }),
        ).toBe(0);

        expect(
            computeDragFlipProgress({
                pointerX: 950,
                grabStartX: grabPrevX,
                bookLeft,
                bookWidth,
                pageWidth,
                direction: 'prev',
            }),
        ).toBe(1);
    });

    it('commits flip past distance threshold, on fast flick, or quick edge click, and springs back otherwise', () => {
        // Past 34% commits even with zero velocity
        expect(
            shouldCommitFlip({ progress: 0.4, velocityPxPerMs: 0, direction: 'next' }),
        ).toBe(true);

        // Small slow drag springs back
        expect(
            shouldCommitFlip({ progress: 0.2, velocityPxPerMs: -0.1, direction: 'next' }),
        ).toBe(false);

        // Fast leftward flick commits 'next'
        expect(
            shouldCommitFlip({ progress: 0.14, velocityPxPerMs: -0.6, direction: 'next' }),
        ).toBe(true);

        // Fast rightward flick commits 'prev'
        expect(
            shouldCommitFlip({ progress: 0.14, velocityPxPerMs: 0.6, direction: 'prev' }),
        ).toBe(true);

        // Flick in the wrong direction does not commit a small drag
        expect(
            shouldCommitFlip({ progress: 0.2, velocityPxPerMs: 0.8, direction: 'next' }),
        ).toBe(false);

        // Quick click near edge commits immediately
        expect(
            shouldCommitFlip({
                progress: 0.01,
                velocityPxPerMs: 0,
                direction: 'next',
                wasQuickEdgeClick: true,
            }),
        ).toBe(true);
    });

    it('keeps easing curves monotonic and clamped to [0, 1]', () => {
        expect(easeOutCubic(-0.5)).toBe(0);
        expect(easeOutCubic(0)).toBe(0);
        expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
        expect(easeOutCubic(1)).toBe(1);
        expect(easeOutCubic(1.5)).toBe(1);

        expect(easeInOutCubic(0)).toBe(0);
        expect(easeInOutCubic(0.5)).toBe(0.5);
        expect(easeInOutCubic(1)).toBe(1);
    });
});
