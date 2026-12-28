/**
 * Pure layout utility functions for window/icon positioning.
 * No DOM access — receive viewport dimensions as parameters.
 */
import type { DesktopIconDef, WidgetDef, WidgetType } from '@/types';

// --- Constants ---
export const TOP_BAR_HEIGHT = 36;
export const ICON_GRID_W = 100;
export const ICON_GRID_H = 120;
export const ICON_START_X = 20;
export const ICON_START_Y = 40;
export const ICON_BOTTOM_MARGIN = 100;
export const ICON_OVERLAP_THRESHOLD = 60;
export const SPAWN_OFFSET_MAX = 50;
export const VIEWPORT_PADDING = 20;

export interface ViewportDimensions {
    width: number;
    height: number;
}

/**
 * Clamp a window position within viewport bounds.
 */
export const clampPosition = (
    x: number,
    y: number,
    w: number,
    h: number,
    viewport: ViewportDimensions
) => {
    const maxX = Math.max(0, viewport.width - w);
    const maxY = Math.max(0, viewport.height - h - TOP_BAR_HEIGHT);
    return {
        x: Math.max(0, Math.min(x, maxX)),
        y: Math.max(0, Math.min(y, maxY)),
    };
};

/**
 * Calculate the initial position and size for a new window.
 */
export const calculateWindowPosition = (
    id: string,
    viewport: ViewportDimensions,
    preset?: { w?: number; h?: number }
) => {
    const isMobileWidth = viewport.width < 768;
    const isShortScreen = viewport.height < 600;
    const shouldMaximize = isMobileWidth || isShortScreen;

    const isProject = id.startsWith('project-');
    const isChatbot = id === 'chatbot';
    const isCSLab = id === 'cs-lab';

    let defaultW = preset?.w ?? (isCSLab ? 1180 : isProject ? 1100 : isChatbot ? 400 : 800);
    let defaultH = preset?.h ?? (isCSLab ? 760 : isProject ? 700 : isChatbot ? 550 : 600);

    // Clamp initial size to viewport
    defaultW = Math.min(defaultW, viewport.width - VIEWPORT_PADDING);
    defaultH = Math.min(defaultH, viewport.height - SPAWN_OFFSET_MAX);

    const maxX = Math.max(0, viewport.width - defaultW);
    const maxY = Math.max(0, viewport.height - defaultH - TOP_BAR_HEIGHT);

    const randomX = Math.floor(Math.random() * Math.min(SPAWN_OFFSET_MAX, maxX));
    const randomY = Math.floor(Math.random() * Math.min(SPAWN_OFFSET_MAX, maxY));

    let spawnX = SPAWN_OFFSET_MAX + randomX;
    let spawnY = SPAWN_OFFSET_MAX + randomY;

    if (isChatbot && !isMobileWidth && !isShortScreen) {
        spawnX = viewport.width - defaultW - VIEWPORT_PADDING;
        spawnY = viewport.height - defaultH - (TOP_BAR_HEIGHT + 4);
    } else if (shouldMaximize) {
        spawnX = 0;
        spawnY = 0;
    }

    const { x, y } = clampPosition(spawnX, spawnY, defaultW, defaultH, viewport);

    return { x, y, w: defaultW, h: defaultH, shouldMaximize };
};

// --- Compact Layout Constants (small screens) ---
export const COMPACT_BREAKPOINT = 640;
export const COMPACT_ICON_W = 80;
export const COMPACT_COL_STEP_MIN = 84;
export const COMPACT_ROW_STEP_MIN = 88;
export const COMPACT_PAD_X = 8;
export const COMPACT_PAD_Y = 12;
export const COMPACT_BOTTOM_MARGIN = 16;

const iconsOverlap = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.abs(a.x - b.x) < ICON_OVERLAP_THRESHOLD &&
    Math.abs(a.y - b.y) < ICON_OVERLAP_THRESHOLD;

const layoutCompactGrid = (
    icons: DesktopIconDef[],
    viewport: ViewportDimensions
): DesktopIconDef[] => {
    const isSmallWidth = viewport.width < COMPACT_BREAKPOINT;
    const iconW = isSmallWidth ? COMPACT_ICON_W : ICON_GRID_W;
    const minColStep = isSmallWidth ? COMPACT_COL_STEP_MIN : ICON_GRID_W;
    const availableW = Math.max(iconW, viewport.width - COMPACT_PAD_X * 2);

    const cols = Math.max(
        1,
        Math.floor((availableW + (minColStep - iconW)) / minColStep)
    );
    const colStep =
        cols === 1
            ? minColStep
            : Math.max(
                  minColStep,
                  Math.min(
                      ICON_GRID_W,
                      Math.floor((availableW - iconW) / (cols - 1))
                  )
              );

    const totalGridW = (cols - 1) * colStep + iconW;
    const startX = Math.max(
        COMPACT_PAD_X,
        Math.floor((viewport.width - totalGridW) / 2)
    );

    const rows = Math.max(1, Math.ceil(icons.length / cols));
    const usableH = Math.max(
        COMPACT_ROW_STEP_MIN,
        viewport.height - TOP_BAR_HEIGHT - COMPACT_BOTTOM_MARGIN - COMPACT_PAD_Y
    );
    const rowStep = Math.max(
        COMPACT_ROW_STEP_MIN,
        Math.min(ICON_GRID_H, Math.floor(usableH / rows))
    );

    const next = icons.map((icon, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        return {
            ...icon,
            x: startX + col * colStep,
            y: COMPACT_PAD_Y + row * rowStep,
        };
    });

    const changed = next.some(
        (icon, i) => icon.x !== icons[i].x || icon.y !== icons[i].y
    );
    return changed ? next : icons;
};

/**
 * Reposition icons that fall outside viewport bounds or overlap each other.
 * On small screens where the standard grid lacks enough slots, reflows all
 * icons into a compact responsive grid so none stack on top of each other.
 */
export const repositionIconsInViewport = (
    icons: DesktopIconDef[],
    viewport: ViewportDimensions
): DesktopIconDef[] => {
    const isSmallWidth = viewport.width < COMPACT_BREAKPOINT;
    const iconW = isSmallWidth ? COMPACT_ICON_W : ICON_GRID_W;
    const maxX = Math.max(0, viewport.width - iconW);
    const maxY = Math.max(
        0,
        viewport.height -
            (isSmallWidth
                ? TOP_BAR_HEIGHT + COMPACT_BOTTOM_MARGIN + COMPACT_ROW_STEP_MIN
                : ICON_BOTTOM_MARGIN)
    );

    const safeIcons: DesktopIconDef[] = [];
    const unsafeIcons: DesktopIconDef[] = [];

    for (const icon of icons) {
        const isOutOfBounds =
            icon.x < 0 || icon.y < 0 || icon.x > maxX || icon.y > maxY;
        const overlapsSafe = safeIcons.some(safe => iconsOverlap(safe, icon));

        if (isOutOfBounds || overlapsSafe) {
            unsafeIcons.push(icon);
        } else {
            safeIcons.push(icon);
        }
    }

    if (unsafeIcons.length === 0) return icons;

    const maxCols = Math.max(
        1,
        Math.floor((viewport.width - ICON_START_X) / ICON_GRID_W)
    );
    const maxRows = Math.max(
        1,
        Math.floor(
            (viewport.height - ICON_START_Y - ICON_BOTTOM_MARGIN) / ICON_GRID_H
        )
    );

    if (icons.length > maxCols * maxRows) {
        return layoutCompactGrid(icons, viewport);
    }

    const isOccupied = (
        testX: number,
        testY: number,
        placed: DesktopIconDef[]
    ) => {
        const all = [...safeIcons, ...placed];
        return all.some(icon => iconsOverlap(icon, { x: testX, y: testY }));
    };

    const fixedIcons: DesktopIconDef[] = [];

    for (const icon of unsafeIcons) {
        let found = false;
        for (let c = 0; c < maxCols; c++) {
            for (let r = 0; r < maxRows; r++) {
                const testX = ICON_START_X + c * ICON_GRID_W;
                const testY = ICON_START_Y + r * ICON_GRID_H;
                if (!isOccupied(testX, testY, fixedIcons)) {
                    fixedIcons.push({ ...icon, x: testX, y: testY });
                    found = true;
                    break;
                }
            }
            if (found) break;
        }
        if (!found) {
            // Safe icons prevented placing into standard grid slots; reflow cleanly
            return layoutCompactGrid(icons, viewport);
        }
    }

    return [...safeIcons, ...fixedIcons];
};

// --- Widget Layout Helpers ---
export const WIDGET_PADDING = 16;

export const getWidgetSize = (type: WidgetType): { w: number; h: number } => {
    switch (type) {
        case 'player':
            return { w: 320, h: 340 };
        case 'clock':
            return { w: 420, h: 180 };
        case 'kanban-timer':
            return { w: 208, h: 190 };
        default:
            return { w: 280, h: 200 };
    }
};

/**
 * Clamp a widget's top-left position inside the visible viewport below the top bar.
 */
export const clampWidgetPosition = (
    x: number,
    y: number,
    type: WidgetType,
    viewport: ViewportDimensions
) => {
    const size = getWidgetSize(type);
    const effectiveW = Math.min(size.w, Math.max(0, viewport.width - WIDGET_PADDING * 2));
    const effectiveH = Math.min(
        size.h,
        Math.max(0, viewport.height - TOP_BAR_HEIGHT - WIDGET_PADDING)
    );
    const minX = viewport.width > WIDGET_PADDING * 2 ? WIDGET_PADDING : 0;
    const minY = TOP_BAR_HEIGHT + (viewport.height > TOP_BAR_HEIGHT + WIDGET_PADDING * 2 ? 8 : 0);
    const maxX = Math.max(minX, viewport.width - effectiveW - (viewport.width > WIDGET_PADDING * 2 ? WIDGET_PADDING : 0));
    const maxY = Math.max(minY, viewport.height - effectiveH - (viewport.height > TOP_BAR_HEIGHT + WIDGET_PADDING * 2 ? WIDGET_PADDING : 0));

    return {
        x: Math.max(minX, Math.min(x, maxX)),
        y: Math.max(minY, Math.min(y, maxY)),
    };
};

/**
 * Reposition any widgets that fall outside the current viewport bounds.
 */
export const repositionWidgetsInViewport = (
    widgets: WidgetDef[],
    viewport: ViewportDimensions
): WidgetDef[] => {
    let changed = false;
    const next = widgets.map(widget => {
        const clamped = clampWidgetPosition(widget.x, widget.y, widget.type, viewport);
        if (clamped.x !== widget.x || clamped.y !== widget.y) {
            changed = true;
            return { ...widget, ...clamped };
        }
        return widget;
    });
    return changed ? next : widgets;
};
