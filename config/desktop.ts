
import { WindowDef, DesktopIconDef, WidgetDef } from '../types';
import { APP_PRESETS } from './apps';

// --- Initial Windows ---
export const INITIAL_WINDOWS: WindowDef[] = [
    {
        id: 'welcome',
        title: 'README.MD',
        x: 80, y: 80, w: 700, h: 500,
        zIndex: 10,
        isActive: false,
        isMinimized: false,
        isMaximized: false,
        workspace: 1,
        history: [{ title: 'README.MD', content: APP_PRESETS.welcome.content }],
        historyIndex: 0
    },
    {
        id: 'about',
        title: 'CHAR_SHEET.EXE',
        x: 120, y: 120, w: 800, h: 600,
        zIndex: 11,
        isActive: true,
        isMinimized: false,
        isMaximized: false,
        workspace: 1,
        history: [{ title: 'CHAR_SHEET.EXE', content: APP_PRESETS.about.content }],
        historyIndex: 0
    }
];

// --- Initial Icons ---
export const INITIAL_ICONS: DesktopIconDef[] = [
    { id: 'about', label: 'ABOUT.TXT', type: 'rickSanchez', x: 20, y: 40 },
    { id: 'resume', label: 'RESUME.PDF', type: 'nameTag', x: 20, y: 160 },
    { id: 'file-manager', label: 'COMPUTER', type: 'myComputer', x: 20, y: 280 },
    { id: 'trash', label: 'TRASH', type: 'trash', x: 20, y: 400 },
    
    { id: 'blog', label: 'CHRONICLES', type: 'journal', x: 120, y: 40 }, 
    { id: 'paint', label: 'PAINT.EXE', type: 'paint', x: 120, y: 160 }, 
    { id: 'contact', label: 'CONTACT', type: 'mail', x: 120, y: 280 },
    { id: 'projects', label: 'PROJECTS', type: 'trolley', x: 120, y: 400 }, 

    { id: 'timeline', label: 'TIMELINE', type: 'storybook', x: 220, y: 40 }, 
    { id: 'monitor', label: 'MONITOR', type: 'monitoring', x: 220, y: 160 },
        { id: 'excalidraw', label: 'DRAWING.EXE', type: 'file', x: 220, y: 280 },
    { id: 'event-editor', label: 'EVIDENCE_LOCKER', type: 'vault', x: 320, y: 40 },
    
    // New Kanban App Icon
    { id: 'kanban-board', label: 'FLOW', type: 'kanban', x: 320, y: 160 },
    { id: 'cs-lab', label: 'CS_LAB', type: 'lab', x: 320, y: 280 },
];

// --- Initial Widgets ---
const initialViewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
export const INITIAL_WIDGETS: WidgetDef[] = [
    { id: 'widget-clock', type: 'clock', x: Math.max(16, initialViewportW - 460), y: 48, isOpen: false },
    { id: 'widget-player', type: 'player', x: Math.max(16, initialViewportW - 344), y: 120, isOpen: true }
];
