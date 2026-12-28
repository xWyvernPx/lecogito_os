/**
 * Client-side Flipbook Ingestion Pipeline:
 *  - PDF documents (exported from InDesign, Keynote, PowerPoint, Google Slides) via pdfjs-dist
 *  - Multi-image slide / magazine decks (PNG, JPG, WebP, GIF)
 *  - Adobe InDesign Markup Language (.idml) packages via JSZip + XML DOMParser
 */
import JSZip from 'jszip';
import {
    generateFlipbookId,
    type FlipbookAspectRatio,
    type FlipbookIdmlBlock,
    type FlipbookPage,
} from './types';
import { saveLocalFlipbookAsset } from './store';

export interface ImportProgress {
    stage: 'reading' | 'rendering' | 'storing';
    current: number;
    total: number;
    message: string;
}

export interface ImportResult {
    pages: FlipbookPage[];
    detectedAspectRatio?: FlipbookAspectRatio;
    warnings: string[];
    sourceSummary: string;
}

export type AssetUploader = (blob: Blob, filename: string) => Promise<string>;

const DEFAULT_STORE_ASSET: AssetUploader = async blob =>
    saveLocalFlipbookAsset(blob);

export function detectAspectRatioFromDimensions(
    width: number,
    height: number,
): FlipbookAspectRatio {
    if (!width || !height) return '3:4';
    const ratio = width / height;
    if (ratio >= 1.5) return '16:9';
    if (ratio >= 1.15) return '4:3';
    if (ratio >= 0.88) return '1:1';
    return '3:4';
}

function getExtension(name: string): string {
    const idx = name.lastIndexOf('.');
    return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function stripExtension(name: string): string {
    const idx = name.lastIndexOf('.');
    return idx >= 0 ? name.slice(0, idx) : name;
}

// ---------------------------------------------------------------------------
// 1. PDF Importer (pdfjs-dist)
// ---------------------------------------------------------------------------

export async function importPdfFile(
    file: File,
    options?: {
        storeAsset?: AssetUploader;
        onProgress?: (p: ImportProgress) => void;
        maxPages?: number;
    },
): Promise<ImportResult> {
    const storeAsset = options?.storeAsset ?? DEFAULT_STORE_ASSET;
    const maxPages = options?.maxPages ?? 60;

    options?.onProgress?.({
        stage: 'reading',
        current: 0,
        total: 1,
        message: `Opening ${file.name}…`,
    });

    const pdfjs = await import('pdfjs-dist');
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
            'pdfjs-dist/build/pdf.worker.min.mjs',
            import.meta.url,
        ).toString();
    }

    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const pdfDoc = await loadingTask.promise;

    const totalPages = Math.min(pdfDoc.numPages, maxPages);
    const warnings: string[] = [];
    if (pdfDoc.numPages > maxPages) {
        warnings.push(
            `Imported first ${maxPages} of ${pdfDoc.numPages} PDF pages to keep memory usage responsive.`,
        );
    }

    const pages: FlipbookPage[] = [];
    let detectedAspectRatio: FlipbookAspectRatio | undefined;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        options?.onProgress?.({
            stage: 'rendering',
            current: pageNum,
            total: totalPages,
            message: `Rendering PDF page ${pageNum} of ${totalPages}…`,
        });

        const pdfPage = await pdfDoc.getPage(pageNum);
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        if (pageNum === 1) {
            detectedAspectRatio = detectAspectRatioFromDimensions(
                baseViewport.width,
                baseViewport.height,
            );
        }

        // Aim for ~1200px wide crisp page rendering, bounded for fast memory performance
        const targetScale = Math.min(
            2,
            Math.max(1.2, 1200 / Math.max(baseViewport.width, 400)),
        );
        const viewport = pdfPage.getViewport({ scale: targetScale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Canvas 2D context unavailable for PDF rendering.');
        }

        await pdfPage.render({
            canvasContext: ctx,
            viewport,
            canvas,
        }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                b =>
                    b
                        ? resolve(b)
                        : reject(new Error(`Failed to encode PDF page ${pageNum}`)),
                'image/webp',
                0.88,
            );
        });

        options?.onProgress?.({
            stage: 'storing',
            current: pageNum,
            total: totalPages,
            message: `Saving page ${pageNum} of ${totalPages}…`,
        });

        const assetUrl = await storeAsset(
            blob,
            `${stripExtension(file.name)}-page-${pageNum}.webp`,
        );

        pages.push({
            id: generateFlipbookId('pdf'),
            kind: 'image',
            chapterTitle: pageNum === 1 ? stripExtension(file.name) : undefined,
            backgroundColor: '#fdfaf5',
            imageUrl: assetUrl,
            folioNote: `${file.name} · p.${pageNum}`,
            overlays: [],
        });

        // Release canvas backing memory promptly
        canvas.width = 0;
        canvas.height = 0;
    }

    await pdfDoc.destroy();

    return {
        pages,
        detectedAspectRatio,
        warnings,
        sourceSummary: `Imported ${pages.length} pages from PDF "${file.name}"`,
    };
}

// ---------------------------------------------------------------------------
// 2. Multi-Image Deck Importer
// ---------------------------------------------------------------------------

export async function importImageFiles(
    files: File[],
    options?: {
        storeAsset?: AssetUploader;
        onProgress?: (p: ImportProgress) => void;
    },
): Promise<ImportResult> {
    const storeAsset = options?.storeAsset ?? DEFAULT_STORE_ASSET;
    const sorted = [...files].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
    );

    const pages: FlipbookPage[] = [];
    for (let i = 0; i < sorted.length; i++) {
        const file = sorted[i];
        options?.onProgress?.({
            stage: 'storing',
            current: i + 1,
            total: sorted.length,
            message: `Importing image ${i + 1} of ${sorted.length}…`,
        });

        const assetUrl = await storeAsset(file, file.name);
        pages.push({
            id: generateFlipbookId('img'),
            kind: 'image',
            chapterTitle: stripExtension(file.name),
            backgroundColor: '#fdfaf5',
            imageUrl: assetUrl,
            folioNote: file.name,
            overlays: [],
        });
    }

    return {
        pages,
        warnings: [],
        sourceSummary: `Imported ${pages.length} image ${pages.length === 1 ? 'page' : 'pages'}`,
    };
}

// ---------------------------------------------------------------------------
// 3. Adobe InDesign IDML Parser (JSZip + XML DOMParser)
// ---------------------------------------------------------------------------

export interface IdmlXmlBundle {
    fileName: string;
    designmapXml?: string;
    spreads: Record<string, string>;
    stories: Record<string, string>;
    embeddedImages?: Record<string, string>;
}

function parseBounds(attr: string | null): [number, number, number, number] | null {
    if (!attr) return null;
    const nums = attr
        .trim()
        .split(/\s+/)
        .map(v => parseFloat(v));
    if (nums.length !== 4 || nums.some(n => Number.isNaN(n))) return null;
    // InDesign GeometricBounds order: [top, left, bottom, right]
    return [nums[0], nums[1], nums[2], nums[3]];
}

function parseXmlSafe(xmlString: string): Document {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length === 0) {
        return doc;
    }
    // Strip undeclared namespace prefixes (e.g. idPkg:Spread without xmlns:idPkg) and retry
    const sanitized = xmlString.replace(/<(\/?)[A-Za-z_][\w.-]*:/g, '<$1');
    return parser.parseFromString(sanitized, 'application/xml');
}

function extractStoryParagraphs(xmlString: string): { storyId: string; paragraphs: string[] } {
    const doc = parseXmlSafe(xmlString);
    const storyEl = Array.from(doc.getElementsByTagName('Story')).find(el =>
        el.hasAttribute('Self'),
    );
    const storyId = storyEl?.getAttribute('Self') || '';

    const paragraphs: string[] = [];
    const ranges = Array.from(doc.getElementsByTagName('ParagraphStyleRange'));

    if (ranges.length > 0) {
        for (const range of ranges) {
            const contents = Array.from(range.getElementsByTagName('Content'))
                .map(el => el.textContent ?? '')
                .join('')
                .replace(/\uFEFF/g, '')
                .trim();
            if (contents) {
                paragraphs.push(contents);
            }
        }
    } else {
        const contents = Array.from(doc.getElementsByTagName('Content'))
            .map(el => el.textContent ?? '')
            .join(' ')
            .replace(/\uFEFF/g, '')
            .trim();
        if (contents) paragraphs.push(contents);
    }

    return { storyId, paragraphs };
}

/**
 * Pure XML parser for an unpacked InDesign IDML bundle.
 * Reconstructs pages, editorial headings/body frames, and linked image slots.
 */
export function parseIdmlXmlBundle(bundle: IdmlXmlBundle): ImportResult {
    const warnings: string[] = [];

    // 1. Index all stories by Self ID
    const storyMap = new Map<string, string[]>();
    for (const xml of Object.values(bundle.stories)) {
        const { storyId, paragraphs } = extractStoryParagraphs(xml);
        if (storyId && paragraphs.length > 0) {
            storyMap.set(storyId, paragraphs);
        }
    }

    // 2. Determine spread processing order from designmap.xml (or filename sort)
    let orderedSpreadPaths: string[] = [];
    if (bundle.designmapXml) {
        const dmDoc = parseXmlSafe(bundle.designmapXml);
        const spreadTags = Array.from(dmDoc.getElementsByTagName('*')).filter(
            el => el.localName === 'Spread' && el.getAttribute('src'),
        );
        orderedSpreadPaths = spreadTags
            .map(el => el.getAttribute('src') || '')
            .filter(src => src && src in bundle.spreads);
    }
    if (orderedSpreadPaths.length === 0) {
        orderedSpreadPaths = Object.keys(bundle.spreads).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true }),
        );
    }

    const pages: FlipbookPage[] = [];
    let detectedAspectRatio: FlipbookAspectRatio | undefined;
    const usedStoryIds = new Set<string>();

    for (let sIdx = 0; sIdx < orderedSpreadPaths.length; sIdx++) {
        const spreadXml = bundle.spreads[orderedSpreadPaths[sIdx]];
        if (!spreadXml) continue;

        const doc = parseXmlSafe(spreadXml);
        const pageEls = Array.from(doc.getElementsByTagName('Page'));
        const textFrameEls = Array.from(doc.getElementsByTagName('TextFrame'));
        const linkEls = Array.from(doc.getElementsByTagName('Link'));

        // Measure first page aspect ratio if GeometricBounds are present
        if (!detectedAspectRatio && pageEls.length > 0) {
            const gb = parseBounds(pageEls[0].getAttribute('GeometricBounds'));
            if (gb) {
                const pageH = Math.abs(gb[2] - gb[0]);
                const pageW = Math.abs(gb[3] - gb[1]);
                detectedAspectRatio = detectAspectRatioFromDimensions(pageW, pageH);
            }
        }

        const blocks: FlipbookIdmlBlock[] = [];
        let firstHeading: string | undefined;

        for (const tf of textFrameEls) {
            const parentStory = tf.getAttribute('ParentStory');
            if (!parentStory) continue;
            const paragraphs = storyMap.get(parentStory);
            if (!paragraphs || paragraphs.length === 0) continue;
            usedStoryIds.add(parentStory);

            paragraphs.forEach((text, pIdx) => {
                const isHeading =
                    !firstHeading && pIdx === 0 && text.length <= 90;
                if (isHeading) {
                    firstHeading = text;
                }
                blocks.push({
                    id: generateFlipbookId('idml_txt'),
                    kind: isHeading ? 'heading' : 'body',
                    text,
                });
            });
        }

        for (const link of linkEls) {
            const rawUri = link.getAttribute('LinkResourceURI') || '';
            const decoded = decodeURIComponent(rawUri);
            const fileName = decoded.split(/[\\/]/).pop() || 'Linked Artwork';
            const embeddedUrl = bundle.embeddedImages?.[fileName.toLowerCase()];
            blocks.push({
                id: generateFlipbookId('idml_img'),
                kind: 'image-slot',
                imageUrl: embeddedUrl,
                imageLabel: fileName,
            });
        }

        if (blocks.length > 0 || pageEls.length > 0) {
            const spreadNum = pages.length + 1;
            pages.push({
                id: generateFlipbookId('idml'),
                kind: 'idml-spread',
                chapterTitle: firstHeading || `IDML Spread ${spreadNum}`,
                backgroundColor: '#fdfaf5',
                kicker: `${stripExtension(bundle.fileName)} · Spread ${spreadNum}`,
                heading: firstHeading || `Spread ${spreadNum}`,
                folioNote: `Parsed from ${bundle.fileName}`,
                idmlBlocks:
                    blocks.length > 0
                        ? blocks
                        : [
                              {
                                  id: generateFlipbookId('idml_empty'),
                                  kind: 'caption',
                                  text: 'Empty layout spread from IDML package — pin a 3D model, video, or image here.',
                              },
                          ],
                overlays: [],
            });
        }
    }

    // Fallback: if stories existed that were not referenced via TextFrame elements, collect them
    const orphanParagraphs: string[] = [];
    for (const [storyId, paragraphs] of storyMap.entries()) {
        if (!usedStoryIds.has(storyId)) {
            orphanParagraphs.push(...paragraphs);
        }
    }
    if (pages.length === 0 && orphanParagraphs.length > 0) {
        const chunkSize = 4;
        for (let i = 0; i < orphanParagraphs.length; i += chunkSize) {
            const chunk = orphanParagraphs.slice(i, i + chunkSize);
            const heading = chunk[0].length <= 90 ? chunk[0] : `Story Page ${pages.length + 1}`;
            pages.push({
                id: generateFlipbookId('idml'),
                kind: 'idml-spread',
                chapterTitle: heading,
                backgroundColor: '#fdfaf5',
                kicker: stripExtension(bundle.fileName),
                heading,
                folioNote: `Parsed from ${bundle.fileName}`,
                idmlBlocks: chunk.map((text, idx) => ({
                    id: generateFlipbookId('idml_txt'),
                    kind: idx === 0 && text.length <= 90 ? 'heading' : 'body',
                    text,
                })),
                overlays: [],
            });
        }
    }

    if (pages.length === 0) {
        warnings.push(
            'No readable spreads or story frames were found in this IDML archive. For exact visual fidelity, export your document as a PDF from InDesign.',
        );
    } else {
        warnings.push(
            'IDML basic parser extracts text stories, spread order, and linked image slots. For pixel-exact fonts and vector artwork, export a PDF from InDesign.',
        );
    }

    return {
        pages,
        detectedAspectRatio: detectedAspectRatio ?? '3:4',
        warnings,
        sourceSummary: `Parsed ${pages.length} ${pages.length === 1 ? 'spread' : 'spreads'} from InDesign IDML "${bundle.fileName}"`,
    };
}

export async function importIdmlFile(
    file: File,
    options?: {
        storeAsset?: AssetUploader;
        onProgress?: (p: ImportProgress) => void;
    },
): Promise<ImportResult> {
    const storeAsset = options?.storeAsset ?? DEFAULT_STORE_ASSET;

    options?.onProgress?.({
        stage: 'reading',
        current: 0,
        total: 1,
        message: `Unpacking InDesign IDML "${file.name}"…`,
    });

    const zip = await JSZip.loadAsync(file);
    let designmapXml: string | undefined;
    const spreads: Record<string, string> = {};
    const stories: Record<string, string> = {};
    const embeddedImages: Record<string, string> = {};

    const entries = Object.values(zip.files).filter(f => !f.dir);
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const lower = entry.name.toLowerCase();

        if (lower === 'designmap.xml') {
            designmapXml = await entry.async('string');
        } else if (lower.startsWith('spreads/') && lower.endsWith('.xml')) {
            spreads[entry.name] = await entry.async('string');
        } else if (lower.startsWith('stories/') && lower.endsWith('.xml')) {
            stories[entry.name] = await entry.async('string');
        } else if (/\.(png|jpe?g|webp|gif)$/i.test(lower)) {
            const blob = await entry.async('blob');
            const baseName = entry.name.split('/').pop()?.toLowerCase();
            if (baseName) {
                embeddedImages[baseName] = await storeAsset(blob, baseName);
            }
        }
    }

    options?.onProgress?.({
        stage: 'rendering',
        current: 1,
        total: 1,
        message: 'Reconstructing spreads & story frames…',
    });

    return parseIdmlXmlBundle({
        fileName: file.name,
        designmapXml,
        spreads,
        stories,
        embeddedImages,
    });
}

// ---------------------------------------------------------------------------
// 4. Unified Entry Point with .indd Guard
// ---------------------------------------------------------------------------

export async function importFlipbookFiles(
    fileList: FileList | File[],
    options?: {
        storeAsset?: AssetUploader;
        onProgress?: (p: ImportProgress) => void;
    },
): Promise<ImportResult> {
    const files = Array.from(fileList);
    if (files.length === 0) {
        throw new Error('No files selected.');
    }

    const inddFile = files.find(f => getExtension(f.name) === 'indd');
    if (inddFile) {
        throw new Error(
            `"${inddFile.name}" is a proprietary binary Adobe InDesign file. Export it from InDesign via File → Export as Adobe PDF (Print/Interactive) for exact visual fidelity, or as InDesign Markup (.idml) to import structured spreads directly.`,
        );
    }

    const pdfFile = files.find(
        f => f.type === 'application/pdf' || getExtension(f.name) === 'pdf',
    );
    if (pdfFile) {
        return importPdfFile(pdfFile, options);
    }

    const idmlFile = files.find(f => getExtension(f.name) === 'idml');
    if (idmlFile) {
        return importIdmlFile(idmlFile, options);
    }

    const imageFiles = files.filter(
        f =>
            f.type.startsWith('image/') ||
            ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(getExtension(f.name)),
    );
    if (imageFiles.length > 0) {
        return importImageFiles(imageFiles, options);
    }

    throw new Error(
        'Unsupported file type. Import a PDF (from InDesign, Keynote, PowerPoint, or Slides), an InDesign .idml package, or image files (PNG/JPG/WebP).',
    );
}
