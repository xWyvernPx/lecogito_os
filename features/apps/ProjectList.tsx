import React, { useState } from 'react';
import { Briefcase, Globe, Github, Plus } from 'lucide-react';
import { WindowDef } from '../../types';
import type { ProjectDto } from '../../types/api';
import { useProjectListLogic } from '../projects/hooks/use-project-view';
import { useOSStore } from '../os/stores/os-store';
import { RetroCard, RetroBadge, RetroButton, LoadingState, ErrorState } from '../../components/ui/retro-ui';
import { HighlightText } from '../../components/ui/text-utils';

const PROJECT_TYPE_OPTIONS: Array<{ label: string; value: ProjectDto['type'] | '' }> = [
    { label: 'All Types', value: '' },
    { label: 'Official', value: 'OFFICIAL' },
    { label: 'Side Project', value: 'SIDE_PROJECT' },
    { label: 'Open Source', value: 'OPEN_SOURCE' },
    { label: 'Closed Source', value: 'CLOSED_SOURCE' },
    { label: 'Internal', value: 'INTERNAL' },
    { label: 'Extension', value: 'EXTENSION' },
];

function isValidUrl(url?: string | null): boolean {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

interface ProjectListProps {
    win: WindowDef;
}

export const ProjectList: React.FC<ProjectListProps> = ({ win }) => {
    const { 
        projects, 
        totalProjects, 
        isLoading, 
        isError, 
        refetch, 
        navigateToDetail, 
        getProjectTypeColor 
    } = useProjectListLogic(win.id);

    const { currentUser, spawnWindow } = useOSStore();
    const isAdmin = currentUser?.type === 'admin';

    const [typeFilter, setTypeFilter] = useState<ProjectDto['type'] | ''>('');

    const searchQuery = ""; // Placeholder for future search integration

    const filteredProjects = typeFilter
        ? projects.filter(p => p.type === typeFilter)
        : projects;

    return (
        <div className="my-2 p-6">
            {/* Top toolbar: filter + admin actions */}
            <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-stone-500 uppercase">Filter:</span>
                    <select
                        value={typeFilter}
                        onChange={e => setTypeFilter(e.target.value as ProjectDto['type'] | '')}
                        className="bg-white border-2 border-stone-800 text-xs font-bold px-2 py-1 rounded-sm focus:outline-none focus:ring-1 focus:ring-os-accent shadow-retro-sm"
                    >
                        {PROJECT_TYPE_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>
                </div>
                {isAdmin && (
                    <RetroButton
                        variant="primary"
                        size="sm"
                        icon={<Plus size={14} />}
                        onClick={() => spawnWindow('project-editor', {
                            title: 'NEW_PROJECT.EXE',
                            content: [{ type: 'project-editor' }],
                        })}
                    >
                        New Project
                    </RetroButton>
                )}
            </div>

            {isLoading && <LoadingState message="FETCHING PROJECTS..." />}
            
            {isError && <ErrorState message="FAILED TO LOAD PROJECTS" onRetry={refetch} />}

            {!isLoading && !isError && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
                    {filteredProjects.map((proj) => (
                        <RetroCard 
                            key={proj.id} 
                            hoverEffect
                            onClick={() => navigateToDetail(proj.id, proj.name)}
                            className="flex flex-col h-full"
                        >
                            {/* Thumbnail Container */}
                            <div className="aspect-video w-full bg-stone-100 border-b-2 border-black overflow-hidden relative group">
                                {proj.thumbnailUrl ? (
                                    <img 
                                        src={proj.thumbnailUrl} 
                                        alt={proj.name} 
                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 gap-2">
                                        <Briefcase size={32} className="opacity-20" />
                                        <span className="text-[10px] font-bold opacity-40">NO PREVIEW</span>
                                    </div>
                                )}
                                
                                {/* Type Badge */}
                                {proj.type && (
                                    <div className="absolute top-2 right-2">
                                        <RetroBadge 
                                            label={proj.type.replace('_', ' ')} 
                                            colorClass={getProjectTypeColor(proj.type)} 
                                        />
                                    </div>
                                )}
                            </div>
                            
                            {/* Card Content */}
                            <div className="p-4 flex flex-col flex-1">
                                <h3 className="font-bold text-lg leading-tight mb-2 text-stone-900 group-hover:text-os-accent transition-colors">
                                    <HighlightText text={proj.name} query={searchQuery} />
                                </h3>
                                
                                <p className="text-xs text-stone-600 line-clamp-3 mb-4 flex-1 leading-relaxed">
                                    <HighlightText text={proj.description} query={searchQuery} />
                                </p>
                                
                                {/* Footer Links */}
                                <div className="flex gap-2 mt-auto pt-3 border-t border-dashed border-stone-200">
                                    {isValidUrl(proj.demoUrl) && (
                                        <RetroButton 
                                            variant="secondary" 
                                            size="sm" 
                                            className="flex-1"
                                            onClick={(e) => { e.stopPropagation(); window.open(proj.demoUrl, '_blank'); }}
                                            icon={<Globe size={12} />}
                                        >
                                            Live Demo
                                        </RetroButton>
                                    )}
                                    {isValidUrl(proj.sourceUrl) && (
                                        <RetroButton 
                                            variant="secondary" 
                                            size="sm"
                                            className="flex-1"
                                            onClick={(e) => { e.stopPropagation(); window.open(proj.sourceUrl, '_blank'); }}
                                            icon={<Github size={12} />}
                                        >
                                            Source
                                        </RetroButton>
                                    )}
                                </div>
                            </div>
                        </RetroCard>
                    ))}
                </div>
            )}
            
            <div className="mt-4 flex justify-between text-[10px] text-stone-400 font-mono border-t border-dashed border-stone-300 pt-2">
                <span>FETCHED from World's history</span>
                <span>{filteredProjects.length} / {totalProjects} ITEMS</span>
            </div>
        </div>
    );
};