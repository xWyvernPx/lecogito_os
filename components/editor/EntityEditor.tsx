import React from 'react';
import { Image as ImageIcon, Upload, Trash2, Loader2 } from 'lucide-react';
import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import './editor.css';
import { BlockNoteView } from '@blocknote/mantine';
import type { AppBlockNoteEditor } from './schema';

interface EntityEditorProps {
    blocknote: AppBlockNoteEditor | null;
    title: string;
    setTitle: (t: string) => void;
    thumbnail: string | null;
    setThumbnail: (t: string | null) => void;
    isUploading: boolean;
    isDragging: boolean;
    fileInputRef: React.RefObject<HTMLInputElement>;
    mediaInputRef: React.RefObject<HTMLInputElement>;
    handleDragOver: (e: React.DragEvent) => void;
    handleDragLeave: (e: React.DragEvent) => void;
    handleDrop: (e: React.DragEvent) => void;
    handleThumbnailSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleMediaSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    toolbar?: React.ReactNode;
    titlePlaceholder?: string;
    /** Rendered inside BlockNoteView for suggestion menus or other extensions */
    children?: React.ReactNode;
}

export const EntityEditor: React.FC<EntityEditorProps> = ({
    blocknote,
    title,
    setTitle,
    thumbnail,
    setThumbnail,
    isUploading,
    isDragging,
    fileInputRef,
    mediaInputRef,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleThumbnailSelect,
    handleMediaSelect,
    toolbar,
    titlePlaceholder = 'Enter title...',
    children,
}) => {
    return (
        <>
            {/* Cover Image Upload */}
            <div
                className={`relative w-full aspect-[3/1] md:aspect-[4/1] bg-stone-100 border-b border-stone-200 group transition-colors ${
                    isDragging ? 'bg-orange-50 border-orange-300' : ''
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                {thumbnail ? (
                    <>
                        <img src={thumbnail} alt="Cover" className="w-full h-full object-cover" />
                        {isUploading && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center gap-2 text-white text-xs font-bold">
                                <Loader2 size={14} className="animate-spin" />
                                Uploading cover...
                            </div>
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="bg-white text-stone-900 px-3 py-1.5 rounded-sm text-xs font-bold flex items-center gap-2 shadow-lg"
                            >
                                <ImageIcon size={14} /> Change Cover
                            </button>
                            <button
                                onClick={() => setThumbnail(null)}
                                className="bg-red-500 text-white px-3 py-1.5 rounded-sm text-xs font-bold flex items-center gap-2 shadow-lg"
                            >
                                <Trash2 size={14} /> Remove
                            </button>
                        </div>
                    </>
                ) : (
                    <div
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer text-stone-400 hover:text-stone-600 hover:bg-stone-200/50 transition-colors"
                    >
                        <Upload size={32} className="mb-2 opacity-50" />
                        <p className="text-xs font-bold uppercase tracking-wider">Add Cover Image</p>
                        <p className="text-[10px] opacity-70 mt-1">Drag & drop or click to upload</p>
                    </div>
                )}
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleThumbnailSelect}
                    accept="image/*"
                    className="hidden"
                />
                <input
                    type="file"
                    ref={mediaInputRef}
                    onChange={handleMediaSelect}
                    accept="image/*,video/*,*/*"
                    multiple
                    className="hidden"
                />
            </div>

            {/* Title */}
            <div className="px-6 py-4 border-b border-stone-200 bg-white">
                <input
                    type="text"
                    placeholder={titlePlaceholder}
                    className="w-full text-3xl font-black text-stone-900 placeholder:text-stone-300 outline-none font-serif bg-transparent"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                />
            </div>

            {/* Toolbar slot */}
            {toolbar}

            {/* BlockNote view */}
            <div className="flex-1 relative">
                {blocknote && (
                    <BlockNoteView editor={blocknote} theme="light">
                        {children}
                    </BlockNoteView>
                )}
            </div>
        </>
    );
};
