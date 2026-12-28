import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowUp,
    BookOpen,
    Box,
    Copy,
    Eye,
    FileText,
    Film,
    Move,
    Pencil,
    Plus,
    Sparkles,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import {
    FLIPBOOK_3D_PRESETS,
    FLIPBOOK_ASPECT_RATIOS,
    FLIPBOOK_COVER_MATERIALS,
    clampOverlayBounds,
    generateFlipbookId,
    type Flipbook3DConfig,
    type Flipbook3DPresetId,
    type FlipbookAspectRatio,
    type FlipbookCoverMaterial,
    type FlipbookLightingPreset,
    type FlipbookManifest,
    type FlipbookOverlay,
    type FlipbookPage,
    type FlipbookVideoConfig,
} from '../types';
import { createSampleFlipbookManifest } from '../sample-flipbook';
import {
    importFlipbookFiles,
    type AssetUploader,
    type ImportProgress,
} from '../importers';
import { saveLocalFlipbookAsset } from '../store';
import { FlipbookPageSurface } from './FlipbookPageSurface';
import { Flipbook3DFrame } from './Flipbook3DFrame';
import { FlipbookVideoFrame } from './FlipbookVideoFrame';
import { FlipbookReader } from './FlipbookReader';

export interface FlipbookComposerProps {
    manifest: FlipbookManifest;
    onChange: (next: FlipbookManifest) => void;
    title: string;
    setTitle: (title: string) => void;
    uploadFile?: (file: File) => Promise<{ url: string }>;
}

const PAPER_SWATCHES = [
    { label: 'Warm Paper', hex: '#fdfaf5' },
    { label: 'Archival Cream', hex: '#f7f3ea' },
    { label: 'Linen', hex: '#efe8da' },
    { label: 'Obsidian', hex: '#181715' },
    { label: 'Blueprint', hex: '#0d1522' },
];

const DEFAULT_DEMO_VIDEO_URL =
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4';

export const FlipbookComposer: React.FC<FlipbookComposerProps> = ({
    manifest,
    onChange,
    title,
    setTitle,
    uploadFile,
}) => {
    const [selectedPageIdx, setSelectedPageIdx] = useState(0);
    const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
    const [inspectorTab, setInspectorTab] = useState<'page' | 'book'>('page');
    const [isPreviewMode, setIsPreviewMode] = useState(false);

    // Import & upload feedback
    const [isDraggingFiles, setIsDraggingFiles] = useState(false);
    const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
    const [importNotice, setImportNotice] = useState<{
        tone: 'info' | 'warning' | 'error';
        message: string;
    } | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const canvasRef = useRef<HTMLDivElement>(null);

    // Drag / Resize session for pinned overlays
    const dragSessionRef = useRef<{
        overlayId: string;
        mode: 'move' | 'resize';
        startClientX: number;
        startClientY: number;
        origin: { x: number; y: number; width: number; height: number };
    } | null>(null);

    // Keep selected page index valid if pages are removed
    useEffect(() => {
        if (selectedPageIdx >= manifest.pages.length) {
            setSelectedPageIdx(Math.max(0, manifest.pages.length - 1));
            setSelectedOverlayId(null);
        }
    }, [manifest.pages.length, selectedPageIdx]);

    const currentPage: FlipbookPage | undefined = manifest.pages[selectedPageIdx];
    const selectedOverlay: FlipbookOverlay | undefined = currentPage?.overlays.find(
        ov => ov.id === selectedOverlayId,
    );

    // Store binary assets via backend uploadFile when available, falling back to local IndexedDB
    const storeAsset: AssetUploader = useCallback(
        async (blob, filename) => {
            if (uploadFile) {
                try {
                    const file =
                        blob instanceof File
                            ? blob
                            : new File([blob], filename, {
                                  type: blob.type || 'application/octet-stream',
                              });
                    const res = await uploadFile(file);
                    if (res?.url) return res.url;
                } catch {
                    // Gracefully fall back to local IndexedDB asset cache for sandbox testing
                }
            }
            return saveLocalFlipbookAsset(blob);
        },
        [uploadFile],
    );

    const updatePageAt = useCallback(
        (idx: number, updater: (page: FlipbookPage) => FlipbookPage) => {
            const nextPages = manifest.pages.map((p, i) => (i === idx ? updater(p) : p));
            onChange({ ...manifest, pages: nextPages });
        },
        [manifest, onChange],
    );

    const updateSelectedOverlay = useCallback(
        (updater: (ov: FlipbookOverlay) => FlipbookOverlay) => {
            if (!selectedOverlayId) return;
            updatePageAt(selectedPageIdx, page => ({
                ...page,
                overlays: page.overlays.map(ov =>
                    ov.id === selectedOverlayId
                        ? (() => {
                              const next = updater(ov);
                              return { ...next, ...clampOverlayBounds(next) };
                          })()
                        : ov,
                ),
            }));
        },
        [selectedOverlayId, selectedPageIdx, updatePageAt],
    );

    // Handle pointer move / up globally during overlay drag or resize
    useEffect(() => {
        const handlePointerMove = (e: PointerEvent) => {
            const session = dragSessionRef.current;
            const canvasEl = canvasRef.current;
            if (!session || !canvasEl) return;

            const rect = canvasEl.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            const dxPct = ((e.clientX - session.startClientX) / rect.width) * 100;
            const dyPct = ((e.clientY - session.startClientY) / rect.height) * 100;

            const nextBounds =
                session.mode === 'move'
                    ? clampOverlayBounds({
                          x: session.origin.x + dxPct,
                          y: session.origin.y + dyPct,
                          width: session.origin.width,
                          height: session.origin.height,
                      })
                    : clampOverlayBounds({
                          x: session.origin.x,
                          y: session.origin.y,
                          width: session.origin.width + dxPct,
                          height: session.origin.height + dyPct,
                      });

            updatePageAt(selectedPageIdx, page => ({
                ...page,
                overlays: page.overlays.map(ov =>
                    ov.id === session.overlayId ? { ...ov, ...nextBounds } : ov,
                ),
            }));
        };

        const handlePointerUp = () => {
            dragSessionRef.current = null;
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [selectedPageIdx, updatePageAt]);

    // Handle PDF / Image / IDML file ingestion
    const handleIngestFiles = async (fileList: FileList | File[]) => {
        setImportNotice(null);
        try {
            const result = await importFlipbookFiles(fileList, {
                storeAsset,
                onProgress: p => setImportProgress(p),
            });
            setImportProgress(null);

            if (result.pages.length > 0) {
                // If current manifest is just the default untouched starter pages, offer clean append
                const nextPages = [...manifest.pages, ...result.pages];
                onChange({
                    ...manifest,
                    settings: {
                        ...manifest.settings,
                        aspectRatio: result.detectedAspectRatio ?? manifest.settings.aspectRatio,
                    },
                    pages: nextPages,
                });
                setSelectedPageIdx(manifest.pages.length);
                setSelectedOverlayId(null);
            }

            if (result.warnings.length > 0) {
                setImportNotice({
                    tone: 'warning',
                    message: `${result.sourceSummary}. ${result.warnings[0]}`,
                });
            } else {
                setImportNotice({
                    tone: 'info',
                    message: result.sourceSummary,
                });
            }
        } catch (err) {
            setImportProgress(null);
            setImportNotice({
                tone: 'error',
                message: err instanceof Error ? err.message : 'Failed to import files.',
            });
        }
    };

    const handleAddPage = (kind: 'editorial' | '3d-spread' | 'video-spread') => {
        const nextNum = manifest.pages.length + 1;
        let newPage: FlipbookPage;
        if (kind === '3d-spread') {
            newPage = {
                id: generateFlipbookId('page'),
                kind: '3d-spread',
                chapterTitle: `3D Exhibit ${nextNum}`,
                backgroundColor: '#171614',
                model3d: {
                    source: 'preset',
                    presetId: 'mechanical-gyroscope',
                    title: `3D Specimen ${nextNum}`,
                    caption: 'Drag to orbit · Scroll to zoom',
                    lighting: 'warm-gallery',
                    autoRotate: true,
                    wireframe: false,
                    exploded: false,
                },
                overlays: [],
            };
        } else if (kind === 'video-spread') {
            newPage = {
                id: generateFlipbookId('page'),
                kind: 'video-spread',
                chapterTitle: `Video Feature ${nextNum}`,
                backgroundColor: '#141312',
                video: {
                    src: DEFAULT_DEMO_VIDEO_URL,
                    title: `Motion Study ${nextNum}`,
                    subtitle: 'Paste a video URL or upload an .mp4 / .webm clip in the inspector.',
                    loop: true,
                    muted: false,
                },
                overlays: [],
            };
        } else {
            newPage = {
                id: generateFlipbookId('page'),
                kind: 'editorial',
                chapterTitle: `Page ${nextNum}`,
                backgroundColor: '#fdfaf5',
                kicker: `Section ${String(nextNum).padStart(2, '0')}`,
                heading: `Editorial Page ${nextNum}`,
                body: 'Write notes, story copy, or pin interactive 3D and video frames onto this page.',
                overlays: [],
            };
        }

        const nextPages = [...manifest.pages, newPage];
        onChange({ ...manifest, pages: nextPages });
        setSelectedPageIdx(nextPages.length - 1);
        setSelectedOverlayId(null);
        setInspectorTab('page');
    };

    const handleMovePage = (idx: number, delta: -1 | 1) => {
        const target = idx + delta;
        if (target < 0 || target >= manifest.pages.length) return;
        const copy = [...manifest.pages];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        onChange({ ...manifest, pages: copy });
        setSelectedPageIdx(target);
    };

    const handleDuplicatePage = (idx: number) => {
        const src = manifest.pages[idx];
        if (!src) return;
        const clone: FlipbookPage = {
            ...src,
            id: generateFlipbookId('page'),
            chapterTitle: src.chapterTitle ? `${src.chapterTitle} (Copy)` : undefined,
            overlays: src.overlays.map(ov => ({ ...ov, id: generateFlipbookId('ov') })),
        };
        const copy = [...manifest.pages];
        copy.splice(idx + 1, 0, clone);
        onChange({ ...manifest, pages: copy });
        setSelectedPageIdx(idx + 1);
    };

    const handleDeletePage = (idx: number) => {
        if (manifest.pages.length <= 1) return;
        const nextPages = manifest.pages.filter((_, i) => i !== idx);
        onChange({ ...manifest, pages: nextPages });
        setSelectedPageIdx(Math.max(0, idx - 1));
        setSelectedOverlayId(null);
    };

    const handlePinOverlay = (type: '3d' | 'video') => {
        if (!currentPage) return;
        const offset = (currentPage.overlays.length % 4) * 5;
        const newOverlay: FlipbookOverlay =
            type === '3d'
                ? {
                      id: generateFlipbookId('ov3d'),
                      type: '3d',
                      ...clampOverlayBounds({
                          x: 12 + offset,
                          y: 44 + offset,
                          width: 56,
                          height: 44,
                      }),
                      title: 'Interactive 3D Inset',
                      model3d: {
                          source: 'preset',
                          presetId: 'architectural-pavilion',
                          title: 'Interactive 3D Inset',
                          lighting: 'studio',
                          autoRotate: true,
                          wireframe: false,
                          exploded: false,
                      },
                  }
                : {
                      id: generateFlipbookId('ovvid'),
                      type: 'video',
                      ...clampOverlayBounds({
                          x: 10 + offset,
                          y: 52 + offset,
                          width: 68,
                          height: 36,
                      }),
                      title: 'Pinned Video Frame',
                      video: {
                          src: DEFAULT_DEMO_VIDEO_URL,
                          title: 'Pinned Video Frame',
                          loop: true,
                          muted: true,
                      },
                  };

        updatePageAt(selectedPageIdx, page => ({
            ...page,
            overlays: [...page.overlays, newOverlay],
        }));
        setSelectedOverlayId(newOverlay.id);
    };

    const handleDeleteOverlay = (overlayId: string) => {
        updatePageAt(selectedPageIdx, page => ({
            ...page,
            overlays: page.overlays.filter(o => o.id !== overlayId),
        }));
        if (selectedOverlayId === overlayId) {
            setSelectedOverlayId(null);
        }
    };

    const handleUploadMediaFile = async (
        file: File,
        onUrl: (url: string) => void,
    ) => {
        try {
            setImportNotice({ tone: 'info', message: `Storing "${file.name}"…` });
            const url = await storeAsset(file, file.name);
            onUrl(url);
            setImportNotice({ tone: 'info', message: `Attached "${file.name}" to flipbook.` });
        } catch (err) {
            setImportNotice({
                tone: 'error',
                message: err instanceof Error ? err.message : `Failed to attach "${file.name}".`,
            });
        }
    };

    // Shared 3D config editor controls (used for both 3d-spread pages and 3D overlays)
    const render3DInspector = (
        cfg: Flipbook3DConfig,
        onUpdate: (patch: Partial<Flipbook3DConfig>) => void,
    ) => (
        <div className="space-y-3">
            <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                    3D Source
                </label>
                <div className="grid grid-cols-2 border border-stone-900 font-mono text-[11px]">
                    <button
                        type="button"
                        onClick={() => onUpdate({ source: 'preset' })}
                        className={`py-1.5 transition-colors ${
                            cfg.source === 'preset'
                                ? 'bg-stone-900 text-white font-bold'
                                : 'bg-white text-stone-700 hover:bg-stone-100'
                        }`}
                    >
                        Built-in Model
                    </button>
                    <button
                        type="button"
                        onClick={() => onUpdate({ source: 'glb' })}
                        className={`py-1.5 border-l border-stone-900 transition-colors ${
                            cfg.source === 'glb'
                                ? 'bg-stone-900 text-white font-bold'
                                : 'bg-white text-stone-700 hover:bg-stone-100'
                        }`}
                    >
                        Custom .GLB
                    </button>
                </div>
            </div>

            {cfg.source === 'preset' ? (
                <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                        Studio Specimen
                    </label>
                    <select
                        value={cfg.presetId || 'architectural-pavilion'}
                        onChange={e =>
                            onUpdate({ presetId: e.target.value as Flipbook3DPresetId })
                        }
                        className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono focus:outline-none focus:border-stone-900"
                    >
                        {(
                            Object.entries(FLIPBOOK_3D_PRESETS) as Array<
                                [Flipbook3DPresetId, { label: string; subtitle: string }]
                            >
                        ).map(([id, meta]) => (
                            <option key={id} value={id}>
                                {meta.label}
                            </option>
                        ))}
                    </select>
                </div>
            ) : (
                <div className="space-y-2">
                    <div>
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                            .GLB / .GLTF URL
                        </label>
                        <input
                            type="text"
                            value={cfg.modelUrl || ''}
                            onChange={e => onUpdate({ modelUrl: e.target.value })}
                            placeholder="https://.../model.glb"
                            className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono focus:outline-none focus:border-stone-900"
                        />
                    </div>
                    <label className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-dashed border-stone-500 bg-[#f7f3ea] hover:bg-stone-200/70 cursor-pointer font-mono text-[11px] font-bold text-stone-800">
                        <Upload size={12} />
                        Upload Local .GLB / .GLTF
                        <input
                            type="file"
                            accept=".glb,.gltf"
                            className="hidden"
                            onChange={e => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    void handleUploadMediaFile(file, url =>
                                        onUpdate({ source: 'glb', modelUrl: url }),
                                    );
                                }
                                e.target.value = '';
                            }}
                        />
                    </label>
                </div>
            )}

            <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                    Lighting Mood
                </label>
                <div className="grid grid-cols-3 border border-stone-400 font-mono text-[10px]">
                    {(['studio', 'warm-gallery', 'blueprint'] as FlipbookLightingPreset[]).map(
                        (preset, i) => (
                            <button
                                key={preset}
                                type="button"
                                onClick={() => onUpdate({ lighting: preset })}
                                className={`py-1.5 capitalize ${
                                    i > 0 ? 'border-l border-stone-400' : ''
                                } ${
                                    (cfg.lighting || 'studio') === preset
                                        ? 'bg-stone-900 text-white font-bold'
                                        : 'bg-white text-stone-700 hover:bg-stone-100'
                                }`}
                            >
                                {preset === 'warm-gallery' ? 'Warm' : preset}
                            </button>
                        ),
                    )}
                </div>
            </div>

            <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={cfg.autoRotate ?? true}
                        onChange={e => onUpdate({ autoRotate: e.target.checked })}
                        className="accent-os-accent"
                    />
                    Auto-rotate turntable
                </label>
                <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={cfg.exploded ?? false}
                        onChange={e => onUpdate({ exploded: e.target.checked })}
                        className="accent-os-accent"
                    />
                    Start in exploded view
                </label>
                <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={cfg.wireframe ?? false}
                        onChange={e => onUpdate({ wireframe: e.target.checked })}
                        className="accent-os-accent"
                    />
                    Wireframe inspection mode
                </label>
            </div>
        </div>
    );

    // Shared Video config editor controls
    const renderVideoInspector = (
        cfg: FlipbookVideoConfig,
        onUpdate: (patch: Partial<FlipbookVideoConfig>) => void,
    ) => (
        <div className="space-y-3">
            <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                    Video Source URL
                </label>
                <input
                    type="text"
                    value={cfg.src || ''}
                    onChange={e => onUpdate({ src: e.target.value })}
                    placeholder="https://.../clip.mp4"
                    className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono focus:outline-none focus:border-stone-900"
                />
            </div>

            <label className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-dashed border-stone-500 bg-[#f7f3ea] hover:bg-stone-200/70 cursor-pointer font-mono text-[11px] font-bold text-stone-800">
                <Upload size={12} />
                Upload Local Video (.mp4 / .webm)
                <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                    className="hidden"
                    onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                            void handleUploadMediaFile(file, url => onUpdate({ src: url }));
                        }
                        e.target.value = '';
                    }}
                />
            </label>

            <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                    Caption / Subtitle
                </label>
                <input
                    type="text"
                    value={cfg.subtitle || ''}
                    onChange={e => onUpdate({ subtitle: e.target.value })}
                    placeholder="Optional caption below video"
                    className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs focus:outline-none focus:border-stone-900"
                />
            </div>

            <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 text-xs text-stone-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={cfg.loop ?? true}
                        onChange={e => onUpdate({ loop: e.target.checked })}
                        className="accent-os-accent"
                    />
                    Loop
                </label>
                <label className="flex items-center gap-1.5 text-xs text-stone-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={cfg.muted ?? false}
                        onChange={e => onUpdate({ muted: e.target.checked })}
                        className="accent-os-accent"
                    />
                    Muted
                </label>
            </div>
        </div>
    );

    const aspectMeta =
        FLIPBOOK_ASPECT_RATIOS[manifest.settings.aspectRatio] ??
        FLIPBOOK_ASPECT_RATIOS['3:4'];

    return (
        <div className="h-full flex flex-col bg-[#f5f1e8] text-stone-900 overflow-hidden">
            {/* Top Studio Action Bar */}
            <div className="px-4 py-2.5 bg-[#fdfaf5] border-b-2 border-stone-900 flex items-center justify-between gap-3 flex-wrap shrink-0">
                <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                    <BookOpen size={16} className="text-os-accent shrink-0" />
                    <input
                        type="text"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Flipbook Publication Title…"
                        className="w-full max-w-md bg-transparent text-base font-bold text-stone-900 placeholder:text-stone-400 focus:outline-none border-b border-transparent focus:border-stone-900 pb-0.5"
                        style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
                    />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {!isPreviewMode && currentPage && (
                        <>
                            <button
                                type="button"
                                onClick={() => handlePinOverlay('3d')}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-stone-900 bg-white hover:bg-stone-900 hover:text-white font-mono text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors"
                            >
                                <Box size={13} />
                                Pin 3D Frame
                            </button>
                            <button
                                type="button"
                                onClick={() => handlePinOverlay('video')}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-stone-900 bg-white hover:bg-stone-900 hover:text-white font-mono text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors"
                            >
                                <Film size={13} />
                                Pin Video
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => setIsPreviewMode(v => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 border-2 border-stone-900 font-mono text-[11px] font-bold whitespace-nowrap shrink-0 transition-all ${
                            isPreviewMode
                                ? 'bg-stone-900 text-white'
                                : 'bg-os-accent text-white shadow-retro-sm hover:opacity-95'
                        }`}
                    >
                        {isPreviewMode ? (
                            <>
                                <Pencil size={13} />
                                Back to Studio
                            </>
                        ) : (
                            <>
                                <Eye size={13} />
                                Preview Book
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Import Progress / Warning Notice Strip */}
            {(importProgress || importNotice) && (
                <div
                    className={`px-4 py-2 border-b border-stone-300 flex items-center justify-between gap-3 text-xs font-mono shrink-0 ${
                        importNotice?.tone === 'error'
                            ? 'bg-red-50 text-red-800'
                            : importNotice?.tone === 'warning'
                              ? 'bg-amber-50 text-amber-900'
                              : 'bg-stone-100 text-stone-700'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        {importNotice?.tone === 'error' || importNotice?.tone === 'warning' ? (
                            <AlertTriangle size={14} className="shrink-0" />
                        ) : (
                            <Sparkles size={14} className="text-os-accent shrink-0" />
                        )}
                        <span className="truncate">
                            {importProgress
                                ? `${importProgress.message} (${importProgress.current}/${importProgress.total})`
                                : importNotice?.message}
                        </span>
                    </div>
                    {!importProgress && (
                        <button
                            type="button"
                            onClick={() => setImportNotice(null)}
                            className="p-0.5 hover:bg-black/10 shrink-0"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>
            )}

            {/* Main Area: Preview Mode OR 3-Column Studio */}
            {isPreviewMode ? (
                <div className="flex-1 overflow-auto p-4 sm:p-6">
                    <FlipbookReader manifest={manifest} title={title} />
                </div>
            ) : (
                <div className="flex-1 flex min-h-0 overflow-hidden">
                    {/* LEFT RAIL: Import Dropzone & Page Filmstrip */}
                    <aside className="w-60 xl:w-64 shrink-0 border-r-2 border-stone-900 bg-[#faf6ee] flex flex-col overflow-hidden">
                        {/* Dropzone */}
                        <div className="p-3 border-b border-stone-300 space-y-2 shrink-0">
                            <div
                                onDragOver={e => {
                                    e.preventDefault();
                                    setIsDraggingFiles(true);
                                }}
                                onDragLeave={() => setIsDraggingFiles(false)}
                                onDrop={e => {
                                    e.preventDefault();
                                    setIsDraggingFiles(false);
                                    if (e.dataTransfer.files?.length) {
                                        void handleIngestFiles(e.dataTransfer.files);
                                    }
                                }}
                                onClick={() => fileInputRef.current?.click()}
                                className={`p-3 border-2 border-dashed cursor-pointer text-center transition-colors ${
                                    isDraggingFiles
                                        ? 'border-os-accent bg-os-accent/10'
                                        : 'border-stone-500 bg-white hover:border-stone-900'
                                }`}
                            >
                                <Upload size={16} className="mx-auto mb-1 text-os-accent" />
                                <p className="font-mono text-[11px] font-bold text-stone-900">
                                    Import PDF / Slides / IDML
                                </p>
                                <p className="font-mono text-[9px] text-stone-500 mt-0.5">
                                    .pdf · .idml · .png · .jpg · .webp
                                </p>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    multiple
                                    accept=".pdf,.idml,.indd,image/*"
                                    className="hidden"
                                    onChange={e => {
                                        if (e.target.files?.length) {
                                            void handleIngestFiles(e.target.files);
                                        }
                                        e.target.value = '';
                                    }}
                                />
                            </div>

                            {/* Quick Page Adders */}
                            <div className="grid grid-cols-3 gap-1">
                                <button
                                    type="button"
                                    onClick={() => handleAddPage('editorial')}
                                    className="px-1.5 py-1.5 border border-stone-400 bg-white hover:border-stone-900 font-mono text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                                    title="Add Editorial Page"
                                >
                                    <Plus size={10} />
                                    Page
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleAddPage('3d-spread')}
                                    className="px-1.5 py-1.5 border border-stone-400 bg-white hover:border-stone-900 font-mono text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                                    title="Add Full-Page 3D Spread"
                                >
                                    <Box size={10} className="text-os-accent" />
                                    3D
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleAddPage('video-spread')}
                                    className="px-1.5 py-1.5 border border-stone-400 bg-white hover:border-stone-900 font-mono text-[10px] font-bold flex items-center justify-center gap-1 whitespace-nowrap"
                                    title="Add Full-Page Video Spread"
                                >
                                    <Film size={10} className="text-amber-700" />
                                    Video
                                </button>
                            </div>
                        </div>

                        {/* Page List */}
                        <div className="px-3 py-1.5 border-b border-stone-200 flex items-center justify-between font-mono text-[10px] text-stone-500 shrink-0">
                            <span className="uppercase tracking-wider">
                                Pages ({manifest.pages.length})
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    onChange(createSampleFlipbookManifest());
                                    if (!title || title === 'Untitled Flipbook') {
                                        setTitle('Interactive Architecture & Kinetic Press — Vol. 01');
                                    }
                                    setSelectedPageIdx(0);
                                    setSelectedOverlayId(null);
                                    setImportNotice({
                                        tone: 'info',
                                        message: 'Loaded 8-page flagship sample with 3D & Video spreads.',
                                    });
                                }}
                                className="text-os-accent hover:underline font-bold"
                            >
                                Load Sample
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                            {manifest.pages.map((page, idx) => {
                                const isSelected = idx === selectedPageIdx;
                                const has3d =
                                    page.kind === '3d-spread' ||
                                    page.overlays.some(o => o.type === '3d');
                                const hasVideo =
                                    page.kind === 'video-spread' ||
                                    page.overlays.some(o => o.type === 'video');

                                return (
                                    <div
                                        key={page.id}
                                        onClick={() => {
                                            setSelectedPageIdx(idx);
                                            setSelectedOverlayId(null);
                                        }}
                                        className={`group p-2 border cursor-pointer transition-all ${
                                            isSelected
                                                ? 'border-2 border-stone-900 bg-white shadow-retro-sm'
                                                : 'border-stone-300 bg-[#fdfaf5] hover:border-stone-600'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1.5">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="font-mono text-[10px] font-bold tabular-nums text-stone-500 shrink-0">
                                                    {String(idx + 1).padStart(2, '0')}
                                                </span>
                                                <span className="text-xs font-bold text-stone-800 truncate">
                                                    {page.chapterTitle || page.heading || page.kind}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {has3d && <Box size={11} className="text-os-accent" />}
                                                {hasVideo && (
                                                    <Film size={11} className="text-amber-700" />
                                                )}
                                                {!has3d && !hasVideo && (
                                                    <FileText size={11} className="text-stone-400" />
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-stone-500">
                                            <span className="truncate">
                                                {page.kind}
                                                {page.overlays.length > 0
                                                    ? ` · ${page.overlays.length} pinned`
                                                    : ''}
                                            </span>
                                            <div
                                                className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100"
                                                onClick={e => e.stopPropagation()}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => handleMovePage(idx, -1)}
                                                    disabled={idx === 0}
                                                    title="Move Up"
                                                    className="p-0.5 hover:bg-stone-200 disabled:opacity-30"
                                                >
                                                    <ArrowUp size={11} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleMovePage(idx, 1)}
                                                    disabled={idx === manifest.pages.length - 1}
                                                    title="Move Down"
                                                    className="p-0.5 hover:bg-stone-200 disabled:opacity-30"
                                                >
                                                    <ArrowDown size={11} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDuplicatePage(idx)}
                                                    title="Duplicate Page"
                                                    className="p-0.5 hover:bg-stone-200"
                                                >
                                                    <Copy size={11} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeletePage(idx)}
                                                    disabled={manifest.pages.length <= 1}
                                                    title="Delete Page"
                                                    className="p-0.5 hover:bg-red-100 hover:text-red-700 disabled:opacity-30"
                                                >
                                                    <Trash2 size={11} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </aside>

                    {/* CENTER STAGE: Visual Page Canvas with Draggable Overlays */}
                    <main
                        className="flex-1 min-w-0 overflow-auto p-6 flex flex-col items-center justify-center"
                        style={{
                            backgroundImage:
                                'radial-gradient(rgba(28,25,23,0.11) 1px, transparent 1px)',
                            backgroundSize: '18px 18px',
                        }}
                        onClick={() => setSelectedOverlayId(null)}
                    >
                        {currentPage && (
                            <div className="flex flex-col items-center gap-3 w-full max-w-[540px]">
                                <div className="w-full flex items-center justify-between font-mono text-[10px] text-stone-600">
                                    <span>
                                        Page {String(selectedPageIdx + 1).padStart(2, '0')} /{' '}
                                        {String(manifest.pages.length).padStart(2, '0')} ·{' '}
                                        {aspectMeta.label}
                                    </span>
                                    <span>
                                        {currentPage.overlays.length > 0
                                            ? 'Drag overlay header to move · Drag corner to resize'
                                            : 'Use Pin 3D Frame or Pin Video above to overlay media'}
                                    </span>
                                </div>

                                {/* Interactive Page Surface */}
                                <div
                                    ref={canvasRef}
                                    className="relative w-full border-2 border-stone-900 shadow-retro bg-[#fdfaf5] overflow-hidden"
                                    style={{
                                        aspectRatio: aspectMeta.cssAspect,
                                        maxHeight: 'calc(100vh - 250px)',
                                    }}
                                    onClick={e => {
                                        e.stopPropagation();
                                        setSelectedOverlayId(null);
                                    }}
                                >
                                    <FlipbookPageSurface
                                        page={currentPage}
                                        pageNumber={selectedPageIdx + 1}
                                        totalPages={manifest.pages.length}
                                        showPageNumbers={manifest.settings.showPageNumbers}
                                        coverMaterial={manifest.settings.coverMaterial}
                                        coverVariant={selectedPageIdx === 0 ? 'front' : 'none'}
                                        isActive={true}
                                        hideOverlays={true}
                                    />

                                    {/* Editable Draggable & Resizable Overlay Layer */}
                                    {currentPage.overlays.map(overlay => {
                                        const isOvSelected = overlay.id === selectedOverlayId;
                                        return (
                                            <div
                                                key={overlay.id}
                                                onClick={e => {
                                                    e.stopPropagation();
                                                    setSelectedOverlayId(overlay.id);
                                                }}
                                                style={{
                                                    position: 'absolute',
                                                    left: `${overlay.x}%`,
                                                    top: `${overlay.y}%`,
                                                    width: `${overlay.width}%`,
                                                    height: `${overlay.height}%`,
                                                    zIndex: isOvSelected ? 30 : 20,
                                                }}
                                                className={`group flex flex-col ${
                                                    isOvSelected
                                                        ? 'ring-2 ring-os-accent ring-offset-1'
                                                        : 'ring-1 ring-stone-900/50 hover:ring-os-accent'
                                                }`}
                                            >
                                                {/* Drag Handle Bar */}
                                                <div
                                                    onPointerDown={e => {
                                                        e.stopPropagation();
                                                        setSelectedOverlayId(overlay.id);
                                                        dragSessionRef.current = {
                                                            overlayId: overlay.id,
                                                            mode: 'move',
                                                            startClientX: e.clientX,
                                                            startClientY: e.clientY,
                                                            origin: {
                                                                x: overlay.x,
                                                                y: overlay.y,
                                                                width: overlay.width,
                                                                height: overlay.height,
                                                            },
                                                        };
                                                    }}
                                                    className={`px-2 py-1 flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing font-mono text-[9px] select-none shrink-0 ${
                                                        isOvSelected
                                                            ? 'bg-os-accent text-white font-bold'
                                                            : 'bg-stone-900/90 text-stone-100'
                                                    }`}
                                                >
                                                    <span className="flex items-center gap-1 truncate">
                                                        <Move size={10} className="shrink-0" />
                                                        {overlay.title ||
                                                            (overlay.type === '3d'
                                                                ? '3D Frame'
                                                                : 'Video Frame')}
                                                    </span>
                                                    <span className="tabular-nums opacity-80 shrink-0">
                                                        {Math.round(overlay.width)}×
                                                        {Math.round(overlay.height)}%
                                                    </span>
                                                </div>

                                                {/* Embedded Preview */}
                                                <div className="relative flex-1 min-h-0">
                                                    {overlay.type === '3d' && overlay.model3d && (
                                                        <Flipbook3DFrame
                                                            config={{
                                                                ...overlay.model3d,
                                                                title: undefined,
                                                            }}
                                                            isActive={isOvSelected}
                                                            compact={true}
                                                            className="border-0"
                                                        />
                                                    )}
                                                    {overlay.type === 'video' && overlay.video && (
                                                        <FlipbookVideoFrame
                                                            config={{
                                                                ...overlay.video,
                                                                title: undefined,
                                                            }}
                                                            isActive={isOvSelected}
                                                            compact={true}
                                                        />
                                                    )}
                                                </div>

                                                {/* Bottom-Right Resize Corner Handle */}
                                                <div
                                                    title="Drag to resize"
                                                    onPointerDown={e => {
                                                        e.stopPropagation();
                                                        setSelectedOverlayId(overlay.id);
                                                        dragSessionRef.current = {
                                                            overlayId: overlay.id,
                                                            mode: 'resize',
                                                            startClientX: e.clientX,
                                                            startClientY: e.clientY,
                                                            origin: {
                                                                x: overlay.x,
                                                                y: overlay.y,
                                                                width: overlay.width,
                                                                height: overlay.height,
                                                            },
                                                        };
                                                    }}
                                                    className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-os-accent border-2 border-white cursor-nwse-resize z-40"
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </main>

                    {/* RIGHT INSPECTOR: Overlay / Page / Book Properties */}
                    <aside className="w-72 xl:w-80 shrink-0 border-l-2 border-stone-900 bg-[#fdfaf5] flex flex-col overflow-hidden">
                        {selectedOverlay ? (
                            <>
                                <div className="px-4 py-2.5 border-b border-stone-300 flex items-center justify-between bg-[#f7f3ea] shrink-0">
                                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                                        {selectedOverlay.type === '3d' ? (
                                            <Box size={13} className="text-os-accent" />
                                        ) : (
                                            <Film size={13} className="text-amber-700" />
                                        )}
                                        {selectedOverlay.type === '3d'
                                            ? '3D Overlay Frame'
                                            : 'Video Overlay Frame'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteOverlay(selectedOverlay.id)}
                                        className="p-1 text-red-700 hover:bg-red-100"
                                        title="Remove Overlay"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    <div>
                                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                            Frame Label
                                        </label>
                                        <input
                                            type="text"
                                            value={selectedOverlay.title || ''}
                                            onChange={e =>
                                                updateSelectedOverlay(ov => ({
                                                    ...ov,
                                                    title: e.target.value,
                                                }))
                                            }
                                            className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs focus:outline-none focus:border-stone-900"
                                        />
                                    </div>

                                    {/* Numeric Position & Size (%) */}
                                    <div className="grid grid-cols-4 gap-1.5 font-mono">
                                        {(['x', 'y', 'width', 'height'] as const).map(key => (
                                            <div key={key}>
                                                <label className="block text-[9px] uppercase text-stone-500 mb-0.5">
                                                    {key === 'width'
                                                        ? 'W %'
                                                        : key === 'height'
                                                          ? 'H %'
                                                          : `${key.toUpperCase()} %`}
                                                </label>
                                                <input
                                                    type="number"
                                                    value={Math.round(selectedOverlay[key])}
                                                    onChange={e =>
                                                        updateSelectedOverlay(ov => ({
                                                            ...ov,
                                                            [key]: Number(e.target.value) || 0,
                                                        }))
                                                    }
                                                    className="w-full px-1.5 py-1 border border-stone-400 bg-white text-[11px] tabular-nums"
                                                />
                                            </div>
                                        ))}
                                    </div>

                                    {selectedOverlay.type === '3d' &&
                                        selectedOverlay.model3d &&
                                        render3DInspector(selectedOverlay.model3d, patch =>
                                            updateSelectedOverlay(ov => ({
                                                ...ov,
                                                model3d: { ...ov.model3d!, ...patch },
                                            })),
                                        )}

                                    {selectedOverlay.type === 'video' &&
                                        selectedOverlay.video &&
                                        renderVideoInspector(selectedOverlay.video, patch =>
                                            updateSelectedOverlay(ov => ({
                                                ...ov,
                                                video: { ...ov.video!, ...patch },
                                            })),
                                        )}

                                    <button
                                        type="button"
                                        onClick={() => setSelectedOverlayId(null)}
                                        className="w-full py-1.5 border border-stone-400 font-mono text-[11px] text-stone-600 hover:border-stone-900 hover:text-stone-900"
                                    >
                                        Done Editing Frame
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                {/* Page vs Book Inspector Tabs */}
                                <div className="grid grid-cols-2 border-b border-stone-300 font-mono text-[11px] shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setInspectorTab('page')}
                                        className={`py-2.5 font-bold uppercase tracking-wider ${
                                            inspectorTab === 'page'
                                                ? 'bg-stone-900 text-white'
                                                : 'bg-[#f7f3ea] text-stone-600 hover:text-stone-900'
                                        }`}
                                    >
                                        Page Settings
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setInspectorTab('book')}
                                        className={`py-2.5 font-bold uppercase tracking-wider border-l border-stone-300 ${
                                            inspectorTab === 'book'
                                                ? 'bg-stone-900 text-white'
                                                : 'bg-[#f7f3ea] text-stone-600 hover:text-stone-900'
                                        }`}
                                    >
                                        Book Setup
                                    </button>
                                </div>

                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    {inspectorTab === 'page' && currentPage ? (
                                        <>
                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                    Chapter / TOC Label
                                                </label>
                                                <input
                                                    type="text"
                                                    value={currentPage.chapterTitle || ''}
                                                    onChange={e =>
                                                        updatePageAt(selectedPageIdx, p => ({
                                                            ...p,
                                                            chapterTitle: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="Appears in Jump-To sidebar"
                                                    className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs focus:outline-none focus:border-stone-900"
                                                />
                                            </div>

                                            {/* Paper Background Swatches */}
                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1.5">
                                                    Page Stock
                                                </label>
                                                <div className="flex items-center gap-2">
                                                    {PAPER_SWATCHES.map(sw => (
                                                        <button
                                                            key={sw.hex}
                                                            type="button"
                                                            title={sw.label}
                                                            onClick={() =>
                                                                updatePageAt(selectedPageIdx, p => ({
                                                                    ...p,
                                                                    backgroundColor: sw.hex,
                                                                }))
                                                            }
                                                            style={{ backgroundColor: sw.hex }}
                                                            className={`w-6 h-6 border-2 ${
                                                                (currentPage.backgroundColor ||
                                                                    '#fdfaf5') === sw.hex
                                                                    ? 'border-os-accent scale-110'
                                                                    : 'border-stone-500'
                                                            }`}
                                                        />
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Kind-specific Page Fields */}
                                            {currentPage.kind === 'editorial' && (
                                                <div className="space-y-3 pt-1 border-t border-stone-200">
                                                    <div>
                                                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                            Kicker
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={currentPage.kicker || ''}
                                                            onChange={e =>
                                                                updatePageAt(selectedPageIdx, p => ({
                                                                    ...p,
                                                                    kicker: e.target.value,
                                                                }))
                                                            }
                                                            className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                            Heading
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={currentPage.heading || ''}
                                                            onChange={e =>
                                                                updatePageAt(selectedPageIdx, p => ({
                                                                    ...p,
                                                                    heading: e.target.value,
                                                                }))
                                                            }
                                                            className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-bold"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                            Subtitle
                                                        </label>
                                                        <textarea
                                                            rows={2}
                                                            value={currentPage.subtitle || ''}
                                                            onChange={e =>
                                                                updatePageAt(selectedPageIdx, p => ({
                                                                    ...p,
                                                                    subtitle: e.target.value,
                                                                }))
                                                            }
                                                            className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs resize-none"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                            Body Copy
                                                        </label>
                                                        <textarea
                                                            rows={5}
                                                            value={currentPage.body || ''}
                                                            onChange={e =>
                                                                updatePageAt(selectedPageIdx, p => ({
                                                                    ...p,
                                                                    body: e.target.value,
                                                                }))
                                                            }
                                                            className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs leading-relaxed"
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {currentPage.kind === 'image' && (
                                                <div className="space-y-2 pt-1 border-t border-stone-200">
                                                    <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500">
                                                        Page Plate Image
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={currentPage.imageUrl || ''}
                                                        onChange={e =>
                                                            updatePageAt(selectedPageIdx, p => ({
                                                                ...p,
                                                                imageUrl: e.target.value,
                                                            }))
                                                        }
                                                        placeholder="Image URL or idb:// asset"
                                                        className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono"
                                                    />
                                                    <label className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-dashed border-stone-500 bg-[#f7f3ea] hover:bg-stone-200/70 cursor-pointer font-mono text-[11px] font-bold">
                                                        <Upload size={12} />
                                                        Replace Page Image
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className="hidden"
                                                            onChange={e => {
                                                                const file = e.target.files?.[0];
                                                                if (file) {
                                                                    void handleUploadMediaFile(
                                                                        file,
                                                                        url =>
                                                                            updatePageAt(
                                                                                selectedPageIdx,
                                                                                p => ({
                                                                                    ...p,
                                                                                    imageUrl: url,
                                                                                }),
                                                                            ),
                                                                    );
                                                                }
                                                                e.target.value = '';
                                                            }}
                                                        />
                                                    </label>
                                                </div>
                                            )}

                                            {currentPage.kind === '3d-spread' &&
                                                currentPage.model3d && (
                                                    <div className="pt-2 border-t border-stone-200 space-y-3">
                                                        <div>
                                                            <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                                Exhibit Title
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={
                                                                    currentPage.model3d.title || ''
                                                                }
                                                                onChange={e =>
                                                                    updatePageAt(
                                                                        selectedPageIdx,
                                                                        p => ({
                                                                            ...p,
                                                                            model3d: {
                                                                                ...p.model3d!,
                                                                                title: e.target
                                                                                    .value,
                                                                            },
                                                                        }),
                                                                    )
                                                                }
                                                                className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs"
                                                            />
                                                        </div>
                                                        {render3DInspector(
                                                            currentPage.model3d,
                                                            patch =>
                                                                updatePageAt(
                                                                    selectedPageIdx,
                                                                    p => ({
                                                                        ...p,
                                                                        model3d: {
                                                                            ...p.model3d!,
                                                                            ...patch,
                                                                        },
                                                                    }),
                                                                ),
                                                        )}
                                                    </div>
                                                )}

                                            {currentPage.kind === 'video-spread' &&
                                                currentPage.video && (
                                                    <div className="pt-2 border-t border-stone-200 space-y-3">
                                                        <div>
                                                            <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                                Video Feature Title
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={
                                                                    currentPage.video.title || ''
                                                                }
                                                                onChange={e =>
                                                                    updatePageAt(
                                                                        selectedPageIdx,
                                                                        p => ({
                                                                            ...p,
                                                                            video: {
                                                                                ...p.video!,
                                                                                title: e.target
                                                                                    .value,
                                                                            },
                                                                        }),
                                                                    )
                                                                }
                                                                className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs"
                                                            />
                                                        </div>
                                                        {renderVideoInspector(
                                                            currentPage.video,
                                                            patch =>
                                                                updatePageAt(
                                                                    selectedPageIdx,
                                                                    p => ({
                                                                        ...p,
                                                                        video: {
                                                                            ...p.video!,
                                                                            ...patch,
                                                                        },
                                                                    }),
                                                                ),
                                                        )}
                                                    </div>
                                                )}

                                            <div className="pt-1 border-t border-stone-200">
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                    Folio Footer Note
                                                </label>
                                                <input
                                                    type="text"
                                                    value={currentPage.folioNote || ''}
                                                    onChange={e =>
                                                        updatePageAt(selectedPageIdx, p => ({
                                                            ...p,
                                                            folioNote: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="e.g. Cogito OS Press · Vol. 01"
                                                    className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono"
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <div className="space-y-4">
                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                    Publication Subtitle
                                                </label>
                                                <textarea
                                                    rows={2}
                                                    value={manifest.subtitle || ''}
                                                    onChange={e =>
                                                        onChange({
                                                            ...manifest,
                                                            subtitle: e.target.value,
                                                        })
                                                    }
                                                    className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs resize-none"
                                                />
                                            </div>

                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                    Page Aspect Ratio
                                                </label>
                                                <select
                                                    value={manifest.settings.aspectRatio}
                                                    onChange={e =>
                                                        onChange({
                                                            ...manifest,
                                                            settings: {
                                                                ...manifest.settings,
                                                                aspectRatio: e.target
                                                                    .value as FlipbookAspectRatio,
                                                            },
                                                        })
                                                    }
                                                    className="w-full px-2.5 py-1.5 border border-stone-400 bg-white text-xs font-mono"
                                                >
                                                    {(
                                                        Object.entries(
                                                            FLIPBOOK_ASPECT_RATIOS,
                                                        ) as Array<
                                                            [
                                                                FlipbookAspectRatio,
                                                                { label: string },
                                                            ]
                                                        >
                                                    ).map(([key, meta]) => (
                                                        <option key={key} value={key}>
                                                            {meta.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                    Default Layout
                                                </label>
                                                <div className="grid grid-cols-2 border border-stone-400 font-mono text-[11px]">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onChange({
                                                                ...manifest,
                                                                settings: {
                                                                    ...manifest.settings,
                                                                    defaultSpreadMode: 'double',
                                                                },
                                                            })
                                                        }
                                                        className={`py-1.5 ${
                                                            manifest.settings.defaultSpreadMode ===
                                                            'double'
                                                                ? 'bg-stone-900 text-white font-bold'
                                                                : 'bg-white text-stone-700'
                                                        }`}
                                                    >
                                                        Double Spread
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onChange({
                                                                ...manifest,
                                                                settings: {
                                                                    ...manifest.settings,
                                                                    defaultSpreadMode: 'single',
                                                                },
                                                            })
                                                        }
                                                        className={`py-1.5 border-l border-stone-400 ${
                                                            manifest.settings.defaultSpreadMode ===
                                                            'single'
                                                                ? 'bg-stone-900 text-white font-bold'
                                                                : 'bg-white text-stone-700'
                                                        }`}
                                                    >
                                                        Single Page
                                                    </button>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1">
                                                    Reading Desk Theme
                                                </label>
                                                <div className="grid grid-cols-2 border border-stone-400 font-mono text-[11px]">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onChange({
                                                                ...manifest,
                                                                settings: {
                                                                    ...manifest.settings,
                                                                    theme: 'archival',
                                                                },
                                                            })
                                                        }
                                                        className={`py-1.5 ${
                                                            manifest.settings.theme === 'archival'
                                                                ? 'bg-stone-900 text-white font-bold'
                                                                : 'bg-white text-stone-700'
                                                        }`}
                                                    >
                                                        Archival
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            onChange({
                                                                ...manifest,
                                                                settings: {
                                                                    ...manifest.settings,
                                                                    theme: 'studio-dark',
                                                                },
                                                            })
                                                        }
                                                        className={`py-1.5 border-l border-stone-400 ${
                                                            manifest.settings.theme ===
                                                            'studio-dark'
                                                                ? 'bg-stone-900 text-white font-bold'
                                                                : 'bg-white text-stone-700'
                                                        }`}
                                                    >
                                                        Studio Dark
                                                    </button>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-500 mb-1.5">
                                                    Leather Hardcover Binding
                                                </label>
                                                <div className="space-y-1.5">
                                                    {(
                                                        Object.entries(
                                                            FLIPBOOK_COVER_MATERIALS,
                                                        ) as Array<
                                                            [
                                                                FlipbookCoverMaterial,
                                                                (typeof FLIPBOOK_COVER_MATERIALS)[FlipbookCoverMaterial],
                                                            ]
                                                        >
                                                    ).map(([matKey, mat]) => {
                                                        const active =
                                                            (manifest.settings.coverMaterial ??
                                                                'espresso-leather') === matKey;
                                                        return (
                                                            <button
                                                                key={matKey}
                                                                type="button"
                                                                onClick={() =>
                                                                    onChange({
                                                                        ...manifest,
                                                                        settings: {
                                                                            ...manifest.settings,
                                                                            coverMaterial: matKey,
                                                                        },
                                                                    })
                                                                }
                                                                className={`w-full px-2.5 py-2 border flex items-center justify-between gap-2 text-left transition-colors ${
                                                                    active
                                                                        ? 'border-stone-900 bg-stone-900 text-white'
                                                                        : 'border-stone-300 bg-white text-stone-800 hover:border-stone-700'
                                                                }`}
                                                            >
                                                                <span className="flex items-center gap-2.5 min-w-0">
                                                                    <span
                                                                        className="w-5 h-5 shrink-0 border border-black/30 shadow-inner"
                                                                        style={{
                                                                            background: `linear-gradient(135deg, ${mat.highlightHex} 0%, ${mat.baseHex} 58%, ${mat.deepHex} 100%)`,
                                                                        }}
                                                                    />
                                                                    <span className="font-mono text-[11px] font-bold truncate">
                                                                        {mat.label}
                                                                    </span>
                                                                </span>
                                                                <span
                                                                    className="w-2.5 h-2.5 shrink-0 border border-black/25"
                                                                    title="Foil stamp accent"
                                                                    style={{
                                                                        backgroundColor:
                                                                            mat.foilHex,
                                                                    }}
                                                                />
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={manifest.settings.showPageNumbers}
                                                    onChange={e =>
                                                        onChange({
                                                            ...manifest,
                                                            settings: {
                                                                ...manifest.settings,
                                                                showPageNumbers: e.target.checked,
                                                            },
                                                        })
                                                    }
                                                    className="accent-os-accent"
                                                />
                                                Show folio page numbers
                                            </label>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </aside>
                </div>
            )}
        </div>
    );
};
