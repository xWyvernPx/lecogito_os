import React, { useState, useRef } from 'react';
import { Excalidraw, exportToBlob, MainMenu, WelcomeScreen } from '@excalidraw/excalidraw';
import "@excalidraw/excalidraw/index.css";
import { AnimationPanel, ExcalidrawFlowAnimationOverlay } from '../hooks/useExcalidrawAnimation';
import { useOSStore } from '@/features/os/stores/os-store';
import { AppProps } from '../../registry';
import { SaveToChroniclesModal } from '../../blog/components/SaveToChronicleModal';
import { useBlogEditor } from '../../blog/hooks/use-blog-editor';
import type { BlogDto } from '@/types/api';

export const ExcalidrawEditor: React.FC<AppProps> = ({ win, contentItem }) => {
    const { handleSave } = useBlogEditor(() => {}, undefined);
    const { spawnWindow } = useOSStore();
    const [excalidrawAPI, setExcalidrawAPI] = useState<any>(null);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

    // Initial data can be passed if we are opening a saved file
    const initialData = (() => {
        if (!contentItem.text) return null;
        try {
            const parsed = JSON.parse(contentItem.text);
            return {
                elements: parsed.elements || [],
                appState: {
                    ...(parsed.appState || {}),
                    collaborators: new Map()
                }
            };
        } catch (e) {
            return null;
        }
    })();

    const handleSaveAsBlogClick = () => {
        setIsSaveModalOpen(true);
    };

    const handleSaveAsBlogConfirm = (data: { title: string, category: string, excerpt: string }) => {
        if (!excalidrawAPI) return;
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const contentData = JSON.stringify({
            elements,
            appState: {
                viewBackgroundColor: appState.viewBackgroundColor,
            },
        });

        const newPost: Partial<BlogDto> = {
            title: data.title,
            description: data.excerpt,
            content: contentData,
            contentType: 'EXCALIDRAW',
            status: 'PUBLIC',
            published: true,
            thumbnailUrl: '',
        };

        handleSave('published', {
            ...newPost,
            categoryName: data.category,
        });
        setIsSaveModalOpen(false);
        spawnWindow('blog');
    };

    const handleSaveLocal = async () => {
        if (!excalidrawAPI) return;
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const files = excalidrawAPI.getFiles();
        
        const blob = await exportToBlob({
          elements,
          mimeType: "image/png",
          appState,
          files,
        });

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `diagram-${Date.now()}.png`;
        a.click();
    };

    return (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} className="excalidraw-wrapper">
            <style dangerouslySetInnerHTML={{__html: `
                .excalidraw-wrapper svg {
                    display: inline-block;
                }
                .excalidraw-wrapper img, .excalidraw-wrapper svg, .excalidraw-wrapper video, .excalidraw-wrapper canvas, .excalidraw-wrapper audio, .excalidraw-wrapper iframe, .excalidraw-wrapper embed, .excalidraw-wrapper object {
                    display: inline-block;
                    vertical-align: baseline;
                }
            `}} />
            <Excalidraw 
                excalidrawAPI={(api) => setExcalidrawAPI(api)}
                initialData={initialData}
                UIOptions={{
                  canvasActions: {
                     export: false,
                     saveAsImage: false
                  }
                }}
            >
                <WelcomeScreen />
                <MainMenu>
                    <MainMenu.Item onSelect={handleSaveLocal}>
                        Save to Local (PNG)
                    </MainMenu.Item>
                    <MainMenu.Item onSelect={handleSaveAsBlogClick}>
                        Save to Chronicles (Blog)
                    </MainMenu.Item>
                    <MainMenu.Item onSelect={() => excalidrawAPI?.toggleSidebar({ name: "animation" })}>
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
            />
        </div>
    );
};

export default ExcalidrawEditor;
