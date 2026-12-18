import React, { useState, useMemo } from 'react';
import { Excalidraw, exportToBlob, MainMenu, WelcomeScreen } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { toast } from 'sonner';
import { AppProps } from './registry';
import { useOSStore } from '../os/stores/os-store';
import { useCreateBlog, useCategories, type BlogDto } from '@/services';
import { DEFAULT_SEARCH_REQUEST } from './blog/utils';
import { SaveToChroniclesModal } from './blog/SaveToChroniclesModal';
import {
    AnimationPanel,
    ExcalidrawFlowAnimationOverlay,
    EXCALIDRAW_WRAPPER_CSS,
    parseExcalidrawData,
} from './hooks/useExcalidrawAnimation';

export const ExcalidrawEditor: React.FC<AppProps> = ({ contentItem }) => {
    const { spawnWindow } = useOSStore();
    const { mutateAsync: createBlogAsync, isPending: isSaving } = useCreateBlog();
    const { data: categoriesData } = useCategories(DEFAULT_SEARCH_REQUEST);
    const [excalidrawAPI, setExcalidrawAPI] = useState<any>(null);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

    const initialData = useMemo(() => parseExcalidrawData(contentItem.text), [contentItem.text]);

    const handleSaveAsBlogConfirm = async (data: { title: string; category: string; excerpt: string }) => {
        if (!excalidrawAPI) return;
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const contentData = JSON.stringify({
            elements,
            appState: {
                viewBackgroundColor: appState.viewBackgroundColor,
            },
        });

        const selectedCategory = categoriesData?.rows?.find(c => c.name === data.category);

        const newBlog: Partial<BlogDto> = {
            title: data.title,
            description: data.excerpt || 'Interactive Excalidraw diagram',
            content: contentData,
            contentType: 'EXCALIDRAW',
            status: 'PUBLIC',
            published: true,
            category: selectedCategory,
        };

        try {
            await createBlogAsync(newBlog);
            toast.success('Diagram published to Chronicles!');
            setIsSaveModalOpen(false);
            spawnWindow('blog');
        } catch {
            toast.error('Failed to save diagram to Chronicles. Please try again.');
        }
    };

    const handleSaveLocal = async () => {
        if (!excalidrawAPI) return;
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const files = excalidrawAPI.getFiles();

        const blob = await exportToBlob({
            elements,
            mimeType: 'image/png',
            appState,
            files,
        });

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `diagram-${Date.now()}.png`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    return (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} className="excalidraw-wrapper">
            <style dangerouslySetInnerHTML={{ __html: EXCALIDRAW_WRAPPER_CSS }} />
            <Excalidraw
                excalidrawAPI={(api) => setExcalidrawAPI(api)}
                initialData={initialData}
                UIOptions={{
                    canvasActions: {
                        export: false,
                        saveAsImage: false,
                    },
                }}
            >
                <WelcomeScreen />
                <MainMenu>
                    <MainMenu.Item onSelect={handleSaveLocal}>
                        Save to Local (PNG)
                    </MainMenu.Item>
                    <MainMenu.Item onSelect={() => setIsSaveModalOpen(true)}>
                        Save to Chronicles (Blog)
                    </MainMenu.Item>
                    <MainMenu.Item onSelect={() => excalidrawAPI?.toggleSidebar({ name: 'animation' })}>
                        Arrow Animations
                    </MainMenu.Item>
                    <MainMenu.DefaultItems.ClearCanvas />
                    <MainMenu.DefaultItems.ChangeCanvasBackground />
                </MainMenu>
                <AnimationPanel excalidrawAPI={excalidrawAPI} />
            </Excalidraw>

            <ExcalidrawFlowAnimationOverlay excalidrawAPI={excalidrawAPI} />

            <SaveToChroniclesModal
                isOpen={isSaveModalOpen}
                onClose={() => setIsSaveModalOpen(false)}
                onSave={handleSaveAsBlogConfirm}
                isSaving={isSaving}
            />
        </div>
    );
};

export default ExcalidrawEditor;
