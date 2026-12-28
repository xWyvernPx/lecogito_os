/**
 * Desktop store — icons, widgets, selection.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { DesktopIconDef, WidgetDef } from '@/types';
import { INITIAL_ICONS, INITIAL_WIDGETS } from '@/config/desktop';
import {
    repositionIconsInViewport,
    repositionWidgetsInViewport,
    clampWidgetPosition,
    type ViewportDimensions,
} from '../utils/layout';
import { idbStorage } from './idb-storage';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DesktopState {
    icons: DesktopIconDef[];
    widgets: WidgetDef[];
    selectedIconId: string | null;
}

export interface DesktopActions {
    selectIcon: (id: string | null) => void;
    moveIcon: (id: string, x: number, y: number) => void;
    removeIcon: (id: string) => void;
    repositionIcons: (viewport: ViewportDimensions) => void;
    sortIcons: () => void;
    resetDesktop: () => void;
    toggleWidget: (id: string) => void;
    moveWidget: (id: string, x: number, y: number) => void;
    addWidget: (widget: WidgetDef) => void;
    removeWidget: (id: string) => void;
    repositionWidgets: (viewport: ViewportDimensions) => void;
}

export type DesktopStore = DesktopState & DesktopActions;

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useDesktopStore = create<DesktopStore>()(
    persist(
        (set) => ({
            // --- State ---
            icons: INITIAL_ICONS,
            widgets: INITIAL_WIDGETS,
            selectedIconId: null,

            // --- Actions ---

            selectIcon: (id) => set({ selectedIconId: id }),

            moveIcon: (id, x, y) =>
                set(state => ({
                    icons: state.icons.map(icon =>
                        icon.id === id ? { ...icon, x, y } : icon
                    ),
                })),

            removeIcon: (id) =>
                set(state => ({
                    icons: state.icons.filter(icon => icon.id !== id),
                })),

            repositionIcons: (viewport) =>
                set(state => ({
                    icons: repositionIconsInViewport(state.icons, viewport),
                })),

            sortIcons: () =>
                set(state => ({
                    icons: [...state.icons].sort((a, b) =>
                        a.label.localeCompare(b.label)
                    ),
                })),

            resetDesktop: () =>
                set({ icons: INITIAL_ICONS }),

            toggleWidget: (id) =>
                set(state => ({
                    widgets: state.widgets.map(w => {
                        if (w.id !== id) return w;
                        const nextOpen = !w.isOpen;
                        if (nextOpen && typeof window !== 'undefined') {
                            const clamped = clampWidgetPosition(w.x, w.y, w.type, {
                                width: window.innerWidth,
                                height: window.innerHeight,
                            });
                            return { ...w, isOpen: true, ...clamped };
                        }
                        return { ...w, isOpen: nextOpen };
                    }),
                })),

            moveWidget: (id, x, y) =>
                set(state => ({
                    widgets: state.widgets.map(w => {
                        if (w.id !== id) return w;
                        if (typeof window !== 'undefined') {
                            const clamped = clampWidgetPosition(x, y, w.type, {
                                width: window.innerWidth,
                                height: window.innerHeight,
                            });
                            return { ...w, ...clamped };
                        }
                        return { ...w, x, y };
                    }),
                })),

            addWidget: (widget) =>
                set(state => {
                    const pos =
                        typeof window !== 'undefined'
                            ? clampWidgetPosition(widget.x, widget.y, widget.type, {
                                  width: window.innerWidth,
                                  height: window.innerHeight,
                              })
                            : { x: widget.x, y: widget.y };
                    return {
                        widgets: state.widgets.some(w => w.id === widget.id)
                            ? state.widgets.map(w =>
                                  w.id === widget.id
                                      ? { ...w, isOpen: true, ...clampWidgetPosition(w.x, w.y, w.type, { width: typeof window !== 'undefined' ? window.innerWidth : 1280, height: typeof window !== 'undefined' ? window.innerHeight : 800 }) }
                                      : w
                              )
                            : [...state.widgets, { ...widget, ...pos }],
                    };
                }),

            removeWidget: (id) =>
                set(state => ({
                    widgets: state.widgets.filter(w => w.id !== id),
                })),

            repositionWidgets: (viewport) =>
                set(state => ({
                    widgets: repositionWidgetsInViewport(state.widgets, viewport),
                })),
        }),
        {
            name: 'designeros-desktop',
            storage: createJSONStorage(() => idbStorage),
            partialize: state => ({
                icons: state.icons,
                widgets: state.widgets,
            }),
            onRehydrateStorage: () => state => {
                if (state && typeof window !== 'undefined') {
                    const viewport = {
                        width: window.innerWidth,
                        height: window.innerHeight,
                    };
                    state.repositionIcons(viewport);
                    state.repositionWidgets(viewport);
                }
            },
        }
    )
);
