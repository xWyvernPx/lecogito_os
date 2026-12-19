import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { WindowDef, ContentItem } from '@/types';
import { useAuthStore } from '@/features/os/stores/auth-store';
import { useEventEditor } from './event-editor/hooks/use-event-editor';
import { EventEditorHeader } from './event-editor/components/EventEditorHeader';
import { CaseFileForm } from './event-editor/components/CaseFileForm';
import { EvidencePanel } from './event-editor/components/EvidencePanel';
import { CoordinatePicker } from './event-editor/components/CoordinatePicker';

interface EventEditorProps {
    win: WindowDef;
    contentItem: ContentItem;
    onCancel?: () => void;
    onSuccess?: () => void;
}

export const EventEditor: React.FC<EventEditorProps> = ({ win, contentItem, onCancel, onSuccess }) => {
    const user = useAuthStore(s => s.user);
    const isAdmin = user?.role === 'ADMIN';

    const editor = useEventEditor({ win, onCancel, onSuccess });
    const { values } = editor.form.state;
    const [published, setPublished] = useState(false);

    if (!isAdmin) {
        return (
            <div className="flex flex-col h-full bg-[#121212] items-center justify-center font-mono select-none">
                <div className="absolute inset-0 opacity-5 pointer-events-none bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.03)_2px,rgba(255,255,255,0.03)_4px)]" />
                <div className="relative border-2 border-red-800 bg-black/60 p-10 text-center shadow-[0_0_40px_rgba(220,38,38,0.3)] max-w-sm">
                    <div className="flex justify-center mb-4">
                        <div className="border-2 border-red-700 p-4 bg-red-950/40">
                            <Lock size={40} className="text-red-500" />
                        </div>
                    </div>
                    <h2 className="text-red-500 text-xl font-black uppercase tracking-widest mb-2">ACCESS DENIED</h2>
                    <p className="text-red-800 text-xs uppercase tracking-wider mb-4 border-t border-red-900 pt-4">
                        EVIDENCE_LOCKER.EXE
                    </p>
                    <p className="text-stone-500 text-xs leading-relaxed">
                        Clearance level <span className="text-red-500 font-bold">ADMIN</span> required to access the Evidence Locker.
                        <br />Your current clearance: <span className="text-stone-400 font-bold">{user?.role ?? 'NONE'}</span>
                    </p>
                    <div className="mt-6 text-[10px] text-red-900 font-mono">
                        ████████████████████
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[#e8e4d9] relative overflow-hidden font-sans">
            {/* Textures */}
            <div className="absolute inset-0 opacity-20 pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/cardboard-flat.png')]" />
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/dust.png')]" />

            <EventEditorHeader
                isPending={editor.isPending}
                onCancel={editor.handleCancel}
                onSubmit={editor.handleSubmit}
            />

            <div className="flex-1 overflow-y-auto p-8 relative z-10 scrollbar-hide">
                <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
                    <CaseFileForm
                        form={editor.form}
                        onOpenMapPicker={editor.handleOpenMapPicker}
                    />
                    <EvidencePanel
                        status={values.status}
                        setStatus={(s) => editor.form.setFieldValue('status', s)}
                        published={published}
                        setPublished={setPublished}
                        images={editor.images}
                        isDragging={editor.isDragging}
                        isUploading={editor.isUploading}
                        fileInputRef={editor.fileInputRef}
                        handleFileSelect={editor.handleFileSelect}
                        handleDragOver={editor.handleDragOver}
                        handleDragLeave={editor.handleDragLeave}
                        handleDrop={editor.handleDrop}
                        removeImage={editor.removeImage}
                        toggleHighlight={editor.toggleHighlight}
                        useImageGPS={editor.useImageGPS}
                        updateCaption={editor.updateCaption}
                    />
                </div>
            </div>

            {editor.isMapPickerOpen && (
                <CoordinatePicker
                    initial={{ lat: values.lat, lng: values.lng }}
                    onConfirm={editor.handleConfirmCoordinates}
                    onClose={editor.handleCloseMapPicker}
                />
            )}
        </div>
    );
};