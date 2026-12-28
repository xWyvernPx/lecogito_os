import React, { useState } from 'react';
import { useOSStore } from '../../os/stores/os-store';
import { clampPosition, TOP_BAR_HEIGHT } from '../../os/utils/layout';
import type { WindowDef } from '../../../types';
import { getAppDefinition } from '../../apps/registry';

interface DragPosition {
    x: number;
    y: number;
}

export const useWindowFrame = (win: WindowDef) => {
    const { focusWindow, closeWindow, updateWindow, spawnWindow, goBack, goForward, toggleMaximize } = useOSStore();
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [dragPosition, setDragPosition] = useState<DragPosition | null>(null);

    // Resolve current content from history
    const currentContent = win.history && win.history[win.historyIndex] ? win.history[win.historyIndex].content : [];

    // Check if the current view is a Registered App
    const primaryItem = currentContent.length > 0 ? currentContent[0] : null;
    const appDef = primaryItem ? getAppDefinition(primaryItem.type) : undefined;

    // Navigation State
    const canGoBack = win.historyIndex > 0;
    const canGoForward = win.history && win.historyIndex < win.history.length - 1;

    const toggleSearch = () => {
        if (isSearchOpen) {
            setIsSearchOpen(false);
            setSearchQuery(""); // Clear search on close
        } else {
            setIsSearchOpen(true);
        }
    };

    const handleTitleBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (win.isMaximized || e.button !== 0) return;
        // Don't start dragging when pressing window control buttons
        if ((e.target as HTMLElement).closest('button')) return;

        e.preventDefault();
        focusWindow(win.id);

        const startPointerX = e.clientX;
        const startPointerY = e.clientY;
        const startWinX = win.x;
        const startWinY = win.y;
        const winW = win.w;
        const winH = win.h;

        let latestPos = clampPosition(startWinX, startWinY, winW, winH, {
            width: window.innerWidth,
            height: window.innerHeight,
        });
        setDragPosition(latestPos);

        const onPointerMove = (moveEvent: PointerEvent) => {
            const dx = moveEvent.clientX - startPointerX;
            const dy = moveEvent.clientY - startPointerY;
            latestPos = clampPosition(startWinX + dx, startWinY + dy, winW, winH, {
                width: window.innerWidth,
                height: window.innerHeight,
            });
            setDragPosition(latestPos);
        };

        const finishDrag = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', finishDrag);
            document.removeEventListener('pointercancel', finishDrag);
            setDragPosition(null);
            updateWindow(win.id, { x: latestPos.x, y: latestPos.y });
        };

        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', finishDrag);
        document.addEventListener('pointercancel', finishDrag);
    };

    const handleResizePointerDown = (e: React.PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();

        const startX = e.clientX;
        const startY = e.clientY;
        const startW = win.w;
        const startH = win.h;
        const winX = win.x;
        const winY = win.y;

        const onPointerMove = (moveEvent: PointerEvent) => {
            const maxW = Math.max(300, window.innerWidth - Math.max(0, winX));
            const maxH = Math.max(200, window.innerHeight - TOP_BAR_HEIGHT - Math.max(0, winY));
            const newW = Math.min(maxW, Math.max(300, startW + (moveEvent.clientX - startX)));
            const newH = Math.min(maxH, Math.max(200, startH + (moveEvent.clientY - startY)));
            updateWindow(win.id, { w: newW, h: newH });
        };

        const onPointerUp = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
        };

        document.addEventListener('pointermove', onPointerMove);
        document.addEventListener('pointerup', onPointerUp);
    };

    const getWindowStyles = () => {
        if (win.isMaximized) {
            return {
                x: 0,
                y: 0,
                width: '100%',
                height: '100%',
                zIndex: win.zIndex + 50, // Ensure maximized window is above others but below overlays
            };
        }
        const posX = dragPosition ? dragPosition.x : win.x;
        const posY = dragPosition ? dragPosition.y : win.y;
        return {
            x: posX,
            y: posY,
            width: win.w,
            height: win.h,
            zIndex: win.zIndex,
        };
    };

    return {
        isDragging: dragPosition !== null,
        searchQuery,
        setSearchQuery,
        isSearchOpen,
        toggleSearch,
        currentContent,
        appDef,
        canGoBack,
        canGoForward,
        handleTitleBarPointerDown,
        handleResizePointerDown,
        getWindowStyles,
        actions: {
            focus: () => focusWindow(win.id),
            close: () => closeWindow(win.id),
            maximize: () => toggleMaximize(win.id),
            updatePosition: (x: number, y: number) => updateWindow(win.id, { x, y }),
            goBack: () => goBack(win.id),
            goForward: () => goForward(win.id),
            spawn: spawnWindow
        }
    };
};