import React, { useState, useEffect } from 'react';
import {
    Save,
    Check,
    Loader2,
    Briefcase,
} from 'lucide-react';
import { toast } from 'sonner';
import { RetroButton } from '@/components/ui/retro-ui';
import { EntityEditor } from '@/components/editor/EntityEditor';
import { useEntityEditor } from '@/components/editor/use-entity-editor';
import { useCreateProject, useUpdateProject } from '@/services';
import { useProject } from '@/features/projects/hooks/use-projects';
import { useOSStore } from '@/features/os/stores/os-store';
import { BlogContentFacade } from '@/features/apps/blog/blog-content-facade';
import type { ProjectDto } from '@/types/api';
import type { WindowDef, ContentItem } from '@/types';

const PROJECT_TYPES: ProjectDto['type'][] = [
    'OFFICIAL',
    'SIDE_PROJECT',
    'OPEN_SOURCE',
    'CLOSED_SOURCE',
    'INTERNAL',
    'EXTENSION',
];

interface ProjectEditorProps {
    win: WindowDef;
    contentItem: ContentItem;
}

export const ProjectEditor: React.FC<ProjectEditorProps> = ({ win, contentItem }) => {
    const editProjectId = contentItem.editProjectId;
    const { closeWindow, currentUser } = useOSStore();
    const isAdmin = currentUser?.type === 'admin';

    // Guard: only admins may use the project editor
    if (!isAdmin) {
        return (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-stone-500 font-mono">
                <Briefcase size={32} className="opacity-20" />
                <p className="text-sm font-bold uppercase tracking-widest">Access Denied</p>
                <p className="text-xs opacity-60">Admin privileges required.</p>
            </div>
        );
    }

    // Pre-load existing project for edit mode
    const { data: existingResponse } = useProject(editProjectId);
    const existingProject = existingResponse?.data;

    const { mutateAsync: createProject } = useCreateProject();
    const { mutateAsync: updateProject } = useUpdateProject();

    // ── Entity editor (BlockNote + uploads + title + cover) ──────────────
    const editor = useEntityEditor({
        uploadPath: 'projects/',
        initialTitle: existingProject?.name,
        initialThumbnail: existingProject?.thumbnailUrl ?? null,
    });

    // ── Project-specific fields ──────────────────────────────────────────
    const [description, setDescription] = useState(existingProject?.description ?? '');
    const [demoUrl, setDemoUrl] = useState(existingProject?.demoUrl ?? '');
    const [sourceUrl, setSourceUrl] = useState(existingProject?.sourceUrl ?? '');
    const [projectType, setProjectType] = useState<ProjectDto['type']>(existingProject?.type ?? 'SIDE_PROJECT');
    const [published, setPublished] = useState(existingProject?.published ?? false);

    // Populate fields once existing project loads
    useEffect(() => {
        if (!existingProject) return;
        setDescription(existingProject.description ?? '');
        setDemoUrl(existingProject.demoUrl ?? '');
        setSourceUrl(existingProject.sourceUrl ?? '');
        setProjectType(existingProject.type ?? 'SIDE_PROJECT');
        setPublished(existingProject.published ?? false);

        // Hydrate BlockNote with existing rich content
        if (existingProject.detail && editor.blocknote) {
            BlogContentFacade.hydrate(editor.blocknote, existingProject.detail, 'BLOCK');
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [existingProject, editor.blocknote]);

    // ── Save ─────────────────────────────────────────────────────────────
    const handleSave = async (shouldPublish: boolean) => {
        if (editor.isUploading) {
            toast.warning('Image upload in progress', {
                description: 'Please wait for cover image upload to finish before saving.',
            });
            return;
        }

        if (!editor.title.trim()) {
            toast.warning('Please enter a project name.');
            return;
        }

        const serializedDetail = editor.blocknote ? BlogContentFacade.serialize(editor.blocknote) : '';

        const payload: Partial<ProjectDto> = {
            name: editor.title,
            description,
            detail: serializedDetail,
            thumbnailUrl: editor.thumbnail ?? '',
            demoUrl,
            sourceUrl,
            type: projectType,
            published: shouldPublish,
        };

        try {
            if (editProjectId && existingProject) {
                await updateProject({ id: existingProject.id, project: payload });
                toast.success('Project updated!');
            } else {
                await createProject(payload);
                toast.success('Project created!');
            }
            closeWindow(win.id);
        } catch {
            toast.error('Failed to save project. Please try again.');
        }
    };

    return (
        <div className="flex flex-col h-full bg-[#fdfdfd] relative">
            {/* Header bar */}
            <div className="h-14 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between px-4 shrink-0 shadow-sm">
                <div className="flex items-center gap-3">
                    <Briefcase size={20} className="text-os-accent" />
                    <h2 className="font-bold text-lg font-serif tracking-tight text-stone-900">
                        {editProjectId ? `Editing: ${editor.title || 'Project'}` : 'New Project'}
                    </h2>
                    <div className="h-6 w-px bg-stone-400 mx-2" />

                    {/* Type Selector */}
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-500 uppercase">Type:</span>
                        <select
                            value={projectType}
                            onChange={e => setProjectType(e.target.value as ProjectDto['type'])}
                            className="bg-white border border-stone-800 text-xs font-bold px-2 py-1 rounded-sm focus:outline-none focus:ring-1 focus:ring-os-accent"
                        >
                            {PROJECT_TYPES.map(t => (
                                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <RetroButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleSave(false)}
                        icon={<Save size={14} />}
                        disabled={editor.isUploading}
                    >
                        {editor.isUploading ? 'Uploading...' : 'Save Draft'}
                    </RetroButton>
                    <RetroButton
                        variant="primary"
                        size="sm"
                        onClick={() => handleSave(true)}
                        icon={editor.isUploading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                        disabled={editor.isUploading}
                    >
                        {editor.isUploading ? 'Wait' : 'Publish'}
                    </RetroButton>
                </div>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
                <EntityEditor
                    blocknote={editor.blocknote}
                    title={editor.title}
                    setTitle={editor.setTitle}
                    thumbnail={editor.thumbnail}
                    setThumbnail={editor.setThumbnail}
                    isUploading={editor.isUploading}
                    isDragging={editor.isDragging}
                    fileInputRef={editor.fileInputRef}
                    mediaInputRef={editor.mediaInputRef}
                    handleDragOver={editor.handleDragOver}
                    handleDragLeave={editor.handleDragLeave}
                    handleDrop={editor.handleDrop}
                    handleThumbnailSelect={editor.handleThumbnailSelect}
                    handleMediaSelect={editor.handleMediaSelect}
                    titlePlaceholder="Enter project name..."
                >
                    {/* no custom suggestion menus needed for projects */}
                </EntityEditor>

                {/* Project-specific metadata fields */}
                <div className="px-6 py-5 border-t border-stone-200 bg-stone-50 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Short Description</label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="A brief summary shown on the card..."
                            rows={3}
                            className="w-full text-sm text-stone-900 border border-stone-300 rounded-sm px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-os-accent resize-none"
                        />
                    </div>
                    <div className="flex flex-col gap-3">
                        <div>
                            <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Demo URL</label>
                            <input
                                type="url"
                                value={demoUrl}
                                onChange={e => setDemoUrl(e.target.value)}
                                placeholder="https://demo.example.com"
                                className="w-full text-sm text-stone-900 border border-stone-300 rounded-sm px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-os-accent"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Source URL</label>
                            <input
                                type="url"
                                value={sourceUrl}
                                onChange={e => setSourceUrl(e.target.value)}
                                placeholder="https://github.com/username/repo"
                                className="w-full text-sm text-stone-900 border border-stone-300 rounded-sm px-3 py-2 bg-white outline-none focus:ring-1 focus:ring-os-accent"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
