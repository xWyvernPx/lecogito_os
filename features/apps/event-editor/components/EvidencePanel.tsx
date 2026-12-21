import React, { useState, useEffect } from 'react';
import {
    Camera,
    Plus,
    Trash2,
    Upload,
    Image as ImageIcon,
    Film,
    Play,
    X,
    Crosshair,
    RefreshCw,
    AlertCircle,
    Globe,
    Lock,
} from 'lucide-react';
import { isVideoEvidence, type NodeData } from '@/features/timeline/types';
import { RetroVideoPlayer } from '@/components/ui/RetroVideoPlayer';
import type { UploadableImage } from '../hooks/use-event-editor';

interface EvidencePanelProps {
    status: NodeData['status'];
    setStatus: (s: NodeData['status']) => void;
    published: boolean;
    setPublished: (v: boolean) => void;
    images: UploadableImage[];
    isDragging: boolean;
    isUploading: boolean;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    handleFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleDragOver: (e: React.DragEvent) => void;
    handleDragLeave: (e: React.DragEvent) => void;
    handleDrop: (e: React.DragEvent) => void;
    removeImage: (index: number) => void;
    toggleHighlight: (index: number) => void;
    useImageGPS: (index: number) => void;
    updateCaption: (index: number, caption: string) => void;
}

export const EvidencePanel: React.FC<EvidencePanelProps> = ({
    status, setStatus,
    published, setPublished,
    images,
    isDragging, isUploading,
    fileInputRef,
    handleFileSelect,
    handleDragOver, handleDragLeave, handleDrop,
    removeImage, toggleHighlight, useImageGPS, updateCaption,
}) => {
    const [previewVideo, setPreviewVideo] = useState<UploadableImage | null>(null);

    useEffect(() => {
        if (!previewVideo) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setPreviewVideo(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [previewVideo]);

    return (
        <div className="lg:col-span-4 space-y-10">

            {/* Classification Stamp */}
            <div className="bg-[#d6cbb5] p-6 border-2 border-stone-800 shadow-retro-sm rotate-[1deg]">
                <label className="block text-[10px] font-black text-stone-700 uppercase mb-4 tracking-widest border-b border-stone-400 pb-1">Security Clearance</label>
                <div className="grid grid-cols-1 gap-2">
                    {(['CLASSIFIED', 'DECLASSIFIED', 'ONGOING', 'SOLVED'] as const).map(s => (
                        <button
                            type="button"
                            key={s}
                            onClick={() => setStatus(s)}
                            className={`px-4 py-3 text-xs font-black border-2 transition-all tracking-tighter ${
                                status === s
                                ? s === 'CLASSIFIED' ? 'bg-red-600 border-red-900 text-white shadow-retro-sm scale-[1.02]' :
                                  s === 'SOLVED' ? 'bg-blue-600 border-blue-900 text-white shadow-retro-sm scale-[1.02]' :
                                  s === 'DECLASSIFIED' ? 'bg-emerald-700 border-emerald-900 text-white shadow-retro-sm scale-[1.02]' :
                                  'bg-amber-600 border-amber-900 text-white shadow-retro-sm scale-[1.02]'
                                : 'bg-[#e8e4d9]/50 border-stone-400 text-stone-500 hover:border-stone-600 hover:bg-[#e8e4d9]'
                            }`}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            {/* Visibility Toggle */}
            <div className="bg-[#d6cbb5] p-5 border-2 border-stone-800 shadow-retro-sm -rotate-[0.5deg]">
                <label className="block text-[10px] font-black text-stone-700 uppercase mb-3 tracking-widest border-b border-stone-400 pb-1">Visibility</label>
                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => setPublished(true)}
                        className={`flex flex-col items-center gap-1.5 px-3 py-4 text-xs font-black border-2 transition-all ${
                            published
                                ? 'bg-green-600 border-green-900 text-white shadow-retro-sm scale-[1.02]'
                                : 'bg-[#e8e4d9]/50 border-stone-400 text-stone-500 hover:border-stone-600 hover:bg-[#e8e4d9]'
                        }`}
                    >
                        <Globe size={16} />
                        <span className="text-[9px] tracking-widest">PUBLIC</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setPublished(false)}
                        className={`flex flex-col items-center gap-1.5 px-3 py-4 text-xs font-black border-2 transition-all ${
                            !published
                                ? 'bg-stone-900 border-black text-white shadow-retro-sm scale-[1.02]'
                                : 'bg-[#e8e4d9]/50 border-stone-400 text-stone-500 hover:border-stone-600 hover:bg-[#e8e4d9]'
                        }`}
                    >
                        <Lock size={16} />
                        <span className="text-[9px] tracking-widest">INTERNAL</span>
                    </button>
                </div>
                <p className="mt-2 text-[8px] font-bold text-stone-500 uppercase tracking-wider">
                    {published ? 'Visible on the public timeline' : 'Private — not visible publicly'}
                </p>
            </div>

            {/* Evidence Album Drop Zone */}
            <div
                className={`relative border-2 border-stone-800 bg-[#fdfaf5] p-6 shadow-retro-md transition-all flex flex-col min-h-[400px] ${isDragging ? 'bg-os-accent/10 border-os-accent border-dashed scale-[1.02]' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                <div className="flex items-center justify-between mb-6 border-b-2 border-stone-800 pb-2">
                    <div className="flex items-center gap-2">
                        <Camera size={16} />
                        <label className="text-xs font-black text-stone-900 uppercase tracking-tighter">Evidence Media</label>
                    </div>
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-1 text-[10px] font-black text-os-accent hover:text-stone-900 transition-colors uppercase"
                    >
                        <Plus size={14} strokeWidth={3} /> Upload
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={handleFileSelect}
                    />
                </div>

                <div className="flex-1 space-y-6">
                    {isUploading && images.every(img => img.uploadStatus !== 'uploading') && (
                        <div className="flex items-center justify-center gap-2 text-stone-500 py-4">
                            <RefreshCw size={16} className="animate-spin" />
                            <span className="text-[10px] font-black uppercase">Uploading to Storage...</span>
                        </div>
                    )}

                    {images.length === 0 && (
                        <div className={`border-2 border-dashed rounded h-48 flex flex-col items-center justify-center text-stone-400 transition-colors ${isDragging ? 'border-os-accent text-os-accent' : 'border-stone-300'}`}>
                            {isDragging ? (
                                <Upload size={40} className="animate-bounce" />
                            ) : (
                                <div className="flex items-center gap-2 opacity-20 mb-3">
                                    <ImageIcon size={34} />
                                    <Film size={34} />
                                </div>
                            )}
                            <span className="text-[10px] font-black uppercase text-center px-4">
                                {isDragging ? 'Release to attach evidence' : 'Drag & Drop photos or videos, or click Upload'}
                            </span>
                        </div>
                    )}

                    {images.map((img, idx) => {
                        const isVideo = isVideoEvidence({
                            url: img.previewUrl || img.url,
                            mediaType: img.mediaType,
                            contentType: img.contentType,
                        });
                        return (
                        <div key={idx} className="relative group animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="bg-white p-3 pb-10 border border-stone-300 shadow-md rotate-[1deg] hover:rotate-0 transition-transform group-hover:shadow-lg">
                                <div className="aspect-square bg-stone-100 overflow-hidden border border-stone-200 relative">
                                    {isVideo ? (
                                        <button
                                            type="button"
                                            onClick={() => setPreviewVideo(img)}
                                            aria-label={`Preview video ${img.caption || img.name || idx + 1}`}
                                            className="w-full h-full relative block bg-black group/vid"
                                        >
                                            <video
                                                src={img.previewUrl || img.url}
                                                muted
                                                playsInline
                                                preload="metadata"
                                                className="w-full h-full object-cover opacity-85 group-hover/vid:opacity-100 transition-opacity"
                                            />
                                            <span className="absolute inset-0 flex items-center justify-center">
                                                <span className="w-11 h-11 bg-os-accent text-white border-2 border-os-border shadow-retro-sm flex items-center justify-center group-hover/vid:scale-105 transition-transform">
                                                    <Play size={18} fill="currentColor" className="ml-0.5" />
                                                </span>
                                            </span>
                                            <span className="absolute bottom-1 left-1 bg-stone-900/90 text-os-accent border border-stone-700 text-[8px] font-black font-mono px-1.5 py-0.5 flex items-center gap-1">
                                                <Film size={9} /> VIDEO
                                            </span>
                                        </button>
                                    ) : (
                                        <img
                                            src={img.previewUrl || img.url}
                                            className="w-full h-full object-cover grayscale-[30%] hover:grayscale-0 transition-all duration-500"
                                            alt="evidence"
                                        />
                                    )}
                                    {img.uploadStatus === 'uploading' && (
                                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-1 pointer-events-none">
                                            <RefreshCw size={20} className="text-white animate-spin" />
                                            <span className="text-[8px] font-black text-white uppercase">Uploading...</span>
                                        </div>
                                    )}
                                    {img.uploadStatus === 'error' && (
                                        <div className="absolute inset-0 bg-red-900/70 flex flex-col items-center justify-center gap-1 pointer-events-none">
                                            <AlertCircle size={20} className="text-red-300" />
                                            <span className="text-[8px] font-black text-red-300 uppercase">Upload Failed</span>
                                        </div>
                                    )}
                                    {img.gps && img.uploadStatus === 'done' && (
                                        <div className="absolute top-1 right-1 bg-green-500 text-white text-[8px] font-black px-1 py-0.5 shadow-sm flex items-center gap-1 pointer-events-none">
                                            <Crosshair size={8} /> GPS
                                        </div>
                                    )}
                                    {img.uploadStatus === 'done' && (
                                        <div className="absolute top-1 left-1 bg-stone-900/70 text-green-400 text-[7px] font-black px-1 py-0.5 pointer-events-none">✓ STORED</div>
                                    )}
                                </div>

                                <div className="absolute bottom-2 left-3 right-3 flex flex-col">
                                    <input
                                        type="text"
                                        value={img.caption || ''}
                                        onChange={e => updateCaption(idx, e.target.value)}
                                        className="text-[10px] font-bold text-stone-600 outline-none border-b border-transparent focus:border-stone-200 w-full mb-1 font-mono uppercase bg-transparent"
                                        placeholder="Untitled Evidence"
                                    />
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleHighlight(idx)}
                                                className={`text-[8px] font-black px-1.5 py-0.5 rounded-sm border transition-all ${img.isHighlight ? 'bg-yellow-400 border-black text-black' : 'bg-stone-50 border-stone-200 text-stone-400'}`}
                                            >
                                                {img.isHighlight ? '★ KEY' : '☆ MARK'}
                                            </button>
                                            {img.gps && (
                                                <button
                                                    type="button"
                                                    onClick={() => useImageGPS(idx)}
                                                    className="text-[8px] font-black px-1.5 py-0.5 rounded-sm border border-stone-200 bg-stone-50 text-stone-500 hover:bg-green-50 hover:text-green-600 transition-colors"
                                                >
                                                    USE GPS
                                                </button>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeImage(idx)}
                                            aria-label={`Remove ${img.caption || img.name || 'evidence'}`}
                                            className="text-stone-300 hover:text-red-600 transition-colors"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-4 bg-stone-200/40 border border-stone-300/30 rotate-[-5deg] z-20 pointer-events-none" />
                        </div>
                        );
                    })}
                </div>
            </div>

            {/* Inline Video Evidence Preview Modal */}
            {previewVideo && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Evidence video preview"
                    className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPreviewVideo(null)}
                >
                    <div
                        className="w-full max-w-3xl bg-os-bg border-2 border-os-border shadow-retro-lg flex flex-col"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-3 py-2 bg-[#d6cbb5] border-b-2 border-os-border">
                            <span className="text-[11px] font-black font-mono uppercase tracking-wider text-stone-900 flex items-center gap-2">
                                <Film size={14} className="text-os-accent" />
                                {previewVideo.caption || previewVideo.name || 'Evidence Video'}
                            </span>
                            <button
                                type="button"
                                onClick={() => setPreviewVideo(null)}
                                aria-label="Close video preview"
                                className="w-7 h-7 flex items-center justify-center bg-os-window border-2 border-os-border shadow-retro-sm hover:bg-red-500 hover:text-white transition-colors"
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <RetroVideoPlayer
                            src={previewVideo.previewUrl || previewVideo.url}
                            title={previewVideo.caption || previewVideo.name || 'Evidence Video'}
                            subtitle="EVIDENCE PREVIEW"
                            autoPlay
                            className="w-full h-[60vh] max-h-[520px] border-0"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};
