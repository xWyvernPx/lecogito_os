/**
 * URL ↔ Window sync hook.
 *
 * - On mount: parses the current URL path and opens the matching window
 *   (deep linking). e.g. /blog/42 → opens blog window showing post 42.
 *
 * - On every render: when the active window (or its currentPath) changes,
 *   updates the browser URL via history.pushState so the address bar
 *   always reflects what the user is looking at.
 *
 * Serves at `/app/*` in production (nginx aliases /app → SPA dist).
 * In local dev (port 3001) paths are served from `/`.
 */

import { useEffect, useRef } from 'react';
import { useWindowStore } from '../stores/window-store';
import { useSystemStore } from '../stores/system-store';
import type { ContentItem } from '@/types';

// ---------------------------------------------------------------------------
// Route table
// ---------------------------------------------------------------------------

/** Window ID → URL slug */
export const WINDOW_ROUTES: Record<string, string> = {
    blog: 'blog',
    about: 'about',
    projects: 'projects',
    contact: 'contact',
    resume: 'resume',
    timeline: 'timeline',
    monitor: 'monitor',
    paint: 'paint',
    chatbot: 'chat',
    'kanban-board': 'kanban',
    'file-manager': 'files',
    'event-editor': 'events',
    'display-settings': 'settings',
};

/** URL slug → Window ID */
const ROUTE_WINDOWS: Record<string, string> = Object.fromEntries(
    Object.entries(WINDOW_ROUTES).map(([windowId, slug]) => [slug, windowId]),
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Returns the URL base path prefix.
 * In production the SPA is served under /app, in dev it's at the root.
 */
function getBase(): string {
    return window.location.pathname.startsWith('/app') ? '/app' : '';
}

/**
 * Build the canonical URL path for a window and optional sub-path.
 * Returns null for windows that have no route mapping.
 */
export function buildWindowPath(windowId: string, subPath?: string): string | null {
    const slug = WINDOW_ROUTES[windowId];
    if (!slug) return null;
    const base = getBase();
    return subPath ? `${base}/${slug}/${subPath}` : `${base}/${slug}`;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

type SpawnFn = (id: string, preset?: Partial<{ title: string; w: number; h: number; content: ContentItem[] }>) => void;

/**
 * Call once at the App root after spawnWindow is available.
 *
 * @param spawnWindow  The facade spawnWindow from useOSStore
 */
export function useWindowUrl(spawnWindow: SpawnFn) {
    const windows = useWindowStore(s => s.windows);
    const focusWindow = useWindowStore(s => s.focusWindow);
    const isReady = useSystemStore(s => s._hasHydrated);
    const didInit = useRef(false);

    // ── Deep-link on store hydration ────────────────────────────────────────
    // MUST wait for _hasHydrated: the window store is persisted to IndexedDB
    // (async), so calling spawnWindow before hydration would be overwritten.
    useEffect(() => {
        if (!isReady) return;
        if (didInit.current) return;
        didInit.current = true;

        const base = getBase();
        // Strip base, split into segments
        const rawPath = window.location.pathname.slice(base.length) || '/';
        const segments = rawPath.split('/').filter(Boolean); // ['blog', '42'] or ['kanban']

        if (segments.length === 0) return;

        const [slugPart, subPath] = segments;
        const windowId = ROUTE_WINDOWS[slugPart];
        if (!windowId) return;

        if (windowId === 'blog' && subPath) {
            // Deep link: open blog with a specific post
            spawnWindow('blog', { content: [{ type: 'blog-news', postId: subPath } as ContentItem] });
        } else if (windowId === 'timeline' && subPath) {
            // Deep link: open timeline with a specific node highlighted
            const nodeId = parseInt(subPath, 10);
            spawnWindow('timeline', { content: [{ type: 'conspiracy-map', nodeId: isNaN(nodeId) ? undefined : nodeId } as ContentItem] });
        } else {
            spawnWindow(windowId);
        }

        // Give the store a tick to register the window before focusing
        setTimeout(() => focusWindow(windowId), 0);
    }, [isReady]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Active window → URL ─────────────────────────────────────────────────
    useEffect(() => {
        if (!isReady) return;

        const active = windows.find(w => w.isActive && !w.isMinimized);

        if (!active) {
            // No active routable window: reset to base path
            const base = getBase();
            const basePath = base || '/';
            if (window.location.pathname !== basePath) {
                history.replaceState(null, '', basePath);
            }
            return;
        }

        const targetPath = buildWindowPath(active.id, active.currentPath ?? undefined);
        if (!targetPath) return; // Window has no route (e.g. welcome, system-overview)

        // Only push if meaningfully different to avoid polluting history
        if (window.location.pathname !== targetPath) {
            // Use replaceState for sub-path changes within the same window,
            // pushState when switching to a different window.
            const currentWindowId = (window.history.state as { windowId?: string } | null)?.windowId;
            if (currentWindowId === active.id) {
                history.replaceState({ windowId: active.id }, '', targetPath);
            } else {
                history.pushState({ windowId: active.id }, '', targetPath);
            }
        }
    }, [windows, isReady]);
}
