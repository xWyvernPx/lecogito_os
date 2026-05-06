---
title: 'Custom Mouse Cursor Manager with Effects'
slug: 'custom-mouse-cursor-manager'
created: '2026-05-05'
status: 'in-progress'
baseline_commit: 'ae56fc84ec4e92dae7395813c1d4668b8e89265e'
stepsCompleted: [1, 2, 3, 4]
tech_stack: ['React 18.3', 'TypeScript 5.8', 'Zustand 5.x', 'Framer Motion 11.x', 'Tailwind CSS', 'idb-keyval', 'React Testing Library', 'Vitest']
files_to_modify: [
  'features/os/components/ContextMenu.tsx',
  'features/os/stores/cursor-store.ts (new)',
  'features/apps/CursorPicker.tsx (new)',
  'features/apps/registry.ts',
  'features/os/hooks/use-cursor-effect.ts (new)',
  'features/os/components/effects/CursorTrail.tsx (new)',
  'features/os/components/effects/ClickRipple.tsx (new)',
  'features/os/components/effects/IdleAnimation.tsx (new)',
  'types/cursor.ts (new)',
  'types/index.ts (add ContentType)',
  'App.tsx',
  'public/assets/cursors/ (new directory)'
]
---

# Tech-Spec: Custom Mouse Cursor Manager with Effects

**Created:** 2026-05-05

## Overview

### Problem Statement

The desktop context menu lacks the ability to customize the mouse cursor. Users cannot select from predefined cursor icons or apply visual effects to enhance the desktop experience. This limits personalization and visual polish.

### Solution

Add a new context menu item "Change Mouse Icon" that spawns a dedicated settings window. This window allows users to:
- Browse and select from static cursor presets (stored in `public/assets/cursors/`)
- Upload custom cursor files (.cur, .png, .gif, .ico)
- Preview selected cursor in real-time
- Apply and toggle visual effects (trail, click ripple, idle animation)
- Store all preferences in Zustand store persisted to IndexedDB

All cursor data (presets and user-uploaded cursors as base64) persists across sessions.

### Scope

**In Scope:**
- New "Change Mouse Icon" menu item in desktop context menu
- Dedicated Cursor Picker window component with:
  - Preset cursor browser/selector
  - File upload handler (drag-drop + file input)
  - Cursor preview area
  - Effect toggles (trail, click ripple, idle animation)
  - Per-cursor effect configuration
- Static cursor presets directory: `public/assets/cursors/`
- Zustand `cursor-store.ts` with idb-storage persistence
- CSS-based cursor application via `document.documentElement.style.cursor`
- Effect components: CursorTrail, ClickRipple, IdleAnimation
- Format support: .cur, .png, .gif, .ico

**Out of Scope:**
- Non-default cursor types (pointer, wait, text, etc.) — future enhancement
- Server-side cursor storage/sync
- Touch cursor variants
- Cursor size customization
- Custom effect parameter tuning (trail length, ripple intensity, etc.) — future enhancement

## Context for Development

### Codebase Patterns

**Context Menu Architecture:**
- Desktop context menu rendered via `features/os/components/ContextMenu.tsx` (line 8)
- Menu items defined as `DesktopItems()` sub-component with individual `MenuItem` elements
- Menu actions call `spawnWindow(id)` via `useOSStore()` and wrap with `handleAction()` which closes menu
- Pattern: `MenuItem label, icon, onClick={() => handleAction(() => spawnWindow(id))}`
- Reference: "Display Settings" menu item at line 58 in ContextMenu.tsx

**Window Spawning Pattern:**
- Facade: `useOSStore()` exports `spawnWindow(id, preset?)` (module-level, stable reference)
- Internally calls `useWindowStore.getState().spawnWindow(id, preset, currentWorkspace, viewport)`
- Window state stored in `window-store.ts` with `windows: WindowDef[]`
- On spawn: Creates new `WindowDef` with id, title, x/y/w/h, history, zIndex
- App content routing: Via `APP_REGISTRY` in `features/apps/registry.ts`
- Registry maps window id (e.g., `'display-settings'`) → `AppDefinition` with lazy-loaded component
- Component receives `AppProps { win: WindowDef, contentItem: ContentItem }`

**App Registry Pattern:**
- Each app is registered in `APP_REGISTRY` with:
  - `component`: lazy-loaded React component (using `loadApp()` helper for named exports)
  - `hideToolbar?: boolean` — if true, hides standard toolbar
  - `noPadding?: boolean` — if true, removes padding from content area
- Example: `'display-settings': { component: loadApp(() => import('./DisplaySettings'), 'DisplaySettings'), hideToolbar: true, noPadding: true }`
- Content rendered by `WindowContentRenderer` which looks up app in registry and renders it

**State Management & Persistence:**
- Split stores: `system-store`, `window-store`, `ui-store`, `user-store`, `desktop-store`, `filesystem-store`, `auth-store`
- Each store uses `persist((...), { name: 'storage-key', storage: createJSONStorage(() => idbStorage) })`
- `idbStorage` is a `StateStorage` adapter (idb-storage.ts) wrapping `idb-keyval` library
- Hydration pattern: Stores hydrate asynchronously; facade sets `_hasHydrated` flag when ready
- App checks `_hasHydrated` before rendering OS (line 120 in App.tsx)

**Effect Pattern (Framer Motion):**
- Global effects use `AnimatePresence` + `motion.div` or `motion.span`
- Initial/animate/exit props define transitions
- Example: `initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}`
- Portal pattern: Use `createPortal` to render effects outside DOM hierarchy (avoids layout shift)

**Cursor CSS Pattern:**
- Standard CSS cursor: `cursor: pointer | text | default | grab | wait`
- Custom URL: `cursor: url('/path/to.cur') offsetX offsetY, fallback-cursor`
- Applied globally: `document.documentElement.style.cursor = url_or_keyword`
- Works with .cur, .png, .gif, .ico formats (browsers auto-detect)

### Files to Reference

| File | Purpose |
| ---- | ------- |
| `features/os/components/ContextMenu.tsx` | Menu UI; add "Change Mouse Icon" item in DesktopItems() |
| `features/apps/registry.ts` | App registry; add 'cursor-picker' entry here |
| `features/apps/DisplaySettings.tsx` | Example app; reference component structure |
| `features/os/stores/window-store.ts` | Window state management; reference spawnWindow pattern |
| `features/os/stores/os-store.ts` | Facade; coordinate cursor-store integration here |
| `features/os/stores/idb-storage.ts` | IndexedDB adapter; reuse for cursor-store |
| `features/os/stores/ui-store.ts` | UI state pattern; reference for cursor-store structure |
| `types/index.ts` | Add cursor types, add 'cursor-picker' to ContentType |
| `App.tsx` | Mount effect components (CursorTrail, ClickRipple, IdleAnimation) |
| `vitest.config.ts`, `tests/setup.ts` | Test configuration; idb-keyval mock already in place |
| `public/assets/` | Directory for static cursor preset files |

### Technical Decisions

1. **Dedicated Window (Not Inline Menu):**
   - Chosen: `spawnWindow('cursor-picker')` → opens new window
   - Enables rich picker UI, preview, upload all in one component
   - Follows existing pattern (Display Settings, System Monitor, etc.)
   - Registered in `APP_REGISTRY` with lazy loading and hideToolbar/noPadding flags

2. **Cursor Storage Format:**
   - **Presets:** Static files in `public/assets/cursors/` (URLs: `/assets/cursors/arrow-default.cur`)
   - **User-uploaded:** Converted to base64 data URL, stored in IndexedDB
   - Data URL format: `data:image/x-cursor;base64,<base64string>` or appropriate MIME type
   - Stored in cursor-store persisted via idbStorage

3. **Cursor Store Architecture:**
   - Create `features/os/stores/cursor-store.ts` with split store pattern
   - State: `selectedCursor: string (id)`, `cursors: Record<id, CursorData>`, `effects: { trail, clickRipple, idle }`
   - Actions: `selectCursor(id)`, `addCursor(data)`, `toggleEffect(name)`, `removeCursor(id)`
   - Persist to: `designeros-cursor` key in IndexedDB via `idbStorage`
   - Export: `useCursorStore()` hook

4. **Effects Architecture:**
   - Three separate effect components: `CursorTrail`, `ClickRipple`, `IdleAnimation`
   - Each consumes `useCursorStore()` and checks `effects.trail|clickRipple|idle` boolean
   - Mount globally in `App.tsx` (not conditional; render logic handled internally)
   - Use Framer Motion `AnimatePresence` + `motion` elements for smooth animations
   - Use `createPortal` to avoid layout impact

5. **Cursor Application:**
   - Hook `use-cursor-effect.ts`: Reads `selectedCursor` from store, applies via `document.documentElement.style.cursor`
   - Call hook in App.tsx root component (or dedicated useEffect)
   - Format: `url('<static-path-or-data-url>') <offsetX> <offsetY>, auto`
   - Graceful fallback to `'auto'` on load error

6. **Facade Integration:**
   - Add cursor-store to `useOSStore()` facade for backward compatibility
   - Export: `selectedCursor`, `cursors`, `effects`, `selectCursor`, `addCursor`, `toggleEffect`, `removeCursor`
   - Coordinate with existing store actions (no side effects needed)

## Implementation Plan

### Tasks

**Phase 1: Types & Data Model**

1. **Create cursor types file**
   - File: `types/cursor.ts`
   - Action: Export types `CursorData`, `CursorEffects`, `CursorStore`
   - Details:
     ```typescript
     export type CursorFormat = 'cur' | 'png' | 'gif' | 'ico';
     export interface CursorData {
       id: string;
       name: string;
       url: string; // File path or data URL
       format: CursorFormat;
       uploadedAt?: number; // Unix timestamp for user uploads
       isPreset: boolean;
     }
     export interface CursorEffects {
       trail: boolean;
       clickRipple: boolean;
       idle: boolean;
     }
     export interface CursorStore { ... } // Inferred by Zustand
     ```

2. **Add cursor-picker to ContentType in types/index.ts**
   - File: `types/index.ts`
   - Action: Add `'cursor-picker'` to the `ContentType` union (line ~71)
   - Details: Change from `'display-settings' | 'system-monitor' | ...` to include `'cursor-picker'`

**Phase 2: Cursor Store**

3. **Create cursor store with Zustand + idb-storage**
   - File: `features/os/stores/cursor-store.ts`
   - Action: Create Zustand store with split store pattern
   - Details:
     - State: `selectedCursor: string`, `cursors: Record<string, CursorData>`, `effects: CursorEffects`
     - Actions:
       - `selectCursor(id: string)`: Update selected cursor ID
       - `addCursor(data: CursorData)`: Add preset or uploaded cursor
       - `removeCursor(id: string)`: Remove user-uploaded cursor (not presets)
       - `toggleEffect(effect: keyof CursorEffects)`: Toggle effect on/off
     - Persist: name `'designeros-cursor'`, storage via `idbStorage` from `idb-storage.ts`
     - Initialize with empty presets array; presets loaded separately
   - Notes: No `_hasHydrated` flag needed (not critical UI). Export `useCursorStore` hook with named export.

4. **Initialize preset cursors in cursor store**
   - File: `features/os/stores/cursor-store.ts` (same file, initialization logic)
   - Action: In store initialization, pre-populate cursors with preset data
   - Details:
     ```typescript
     const PRESET_CURSORS: CursorData[] = [
       { id: 'default-arrow', name: 'Default Arrow', url: '/assets/cursors/arrow-default.cur', format: 'cur', isPreset: true },
       { id: 'pointer-hand', name: 'Pointer Hand', url: '/assets/cursors/pointer-hand.gif', format: 'gif', isPreset: true },
       { id: 'digital-pointer', name: 'Digital Pointer', url: '/assets/cursors/digital-pointer.ico', format: 'ico', isPreset: true },
     ];
     // On first load, if no presets exist, populate them
     ```

**Phase 3: Context Menu Integration**

5. **Add "Change Mouse Icon" menu item to desktop context menu**
   - File: `features/os/components/ContextMenu.tsx`
   - Action: Add menu item in `DesktopItems()` component
   - Details:
     - Insert after line 53 (after "Restore Desktop Icons")
     - Add `<MenuDivider />` before the new item
     - Add `MenuItem` with:
       - label: "Change Mouse Icon"
       - icon: (use a cursor-related icon, e.g., from lucide-react; suggest `Edit2` or custom SVG)
       - onClick: `() => handleAction(() => spawnWindow('cursor-picker'))`

**Phase 4: Cursor Picker Window**

6. **Create CursorPicker component (main window)**
   - File: `features/apps/CursorPicker.tsx`
   - Action: Create full-featured picker window component
   - Details:
     - Layout: Two-panel (left: presets list, right: preview + effects + upload)
     - Tabs: "Presets" and "My Cursors"
     - Left panel (list):
       - Show all presets in "Presets" tab
       - Show user-uploaded cursors in "My Cursors" tab
       - Each item is clickable, shows name + (optional) thumbnail
       - Currently selected cursor highlighted
     - Right panel:
       - Preview area: Large box (200x200px) with `cursor: <selected>` applied
       - Effect toggles: Three checkboxes for trail, clickRipple, idle
       - Upload zone: Drag-drop + file input button
       - Delete button (only for user-uploaded, disabled for presets)
       - Apply/Select button (or auto-apply on click)
     - File upload:
       - Accept: `.cur`, `.png`, `.gif`, `.ico` only
       - Max size: 1 MB
       - On upload: Convert to base64 data URL, generate unique ID, store via `cursor-store.addCursor()`
       - Validation: Show error toast if format invalid or size exceeds 1 MB
     - Export: Named export `CursorPicker` component

7. **Register CursorPicker in app registry**
   - File: `features/apps/registry.ts`
   - Action: Add entry to `APP_REGISTRY`
   - Details:
     ```typescript
     'cursor-picker': {
       component: loadApp(() => import('./CursorPicker'), 'CursorPicker'),
       hideToolbar: true,
       noPadding: true
     }
     ```

**Phase 5: Cursor Application Hook**

8. **Create use-cursor-effect hook to apply cursor globally**
   - File: `features/os/hooks/use-cursor-effect.ts`
   - Action: Create hook that syncs selected cursor to DOM
   - Details:
     - Hook reads `useCursorStore()` to get `selectedCursor` and `cursors` data
     - In `useEffect`: Get cursor data, build CSS `cursor` string
     - Format: `cursor: url('<url>') 0 0, auto` (0 0 for offsets; can parameterize later)
     - Apply to: `document.documentElement.style.cursor`
     - Error handling: Wrap in try-catch; fallback to `'auto'` on error
     - No return value; pure side-effect hook
     - Export: Named export function

**Phase 6: Effect Components**

9. **Create CursorTrail effect component**
   - File: `features/os/components/effects/CursorTrail.tsx`
   - Action: Create effect that renders particles following cursor
   - Details:
     - Read `useCursorStore().effects.trail` boolean
     - Track mouse position via `mousemove` listener on document
     - Create particle div on interval (e.g., every 15ms) at cursor position
     - Use Framer Motion `motion.div` for particle animations
     - Each particle: Fades out + moves up over 600ms
     - Use `createPortal` to render to document.body
     - Clean up listeners on unmount
     - Conditionally render `<AnimatePresence>` only if `effects.trail` is true

10. **Create ClickRipple effect component**
    - File: `features/os/components/effects/ClickRipple.tsx`
    - Action: Create effect that renders ripple on mouse down
    - Details:
      - Read `useCursorStore().effects.clickRipple` boolean
      - Listen for `mousedown` on document
      - At click position, render expanding circle (ripple)
      - Animate: `scale: 0 → 1`, `opacity: 1 → 0` over 600ms
      - Use Framer Motion `motion.div`
      - Use `createPortal` to render to document.body
      - Remove ripple after animation completes (track key)
      - Conditionally render only if `effects.clickRipple` is true

11. **Create IdleAnimation effect component**
    - File: `features/os/components/effects/IdleAnimation.tsx`
    - Action: Create effect that animates cursor after inactivity
    - Details:
      - Read `useCursorStore().effects.idle` boolean
      - Track last mouse movement timestamp
      - After 3 seconds of no movement, inject CSS animation to `document.documentElement`
      - Animation: Wiggle or pulse (e.g., `@keyframes cursorWiggle: rotate -2deg → 2deg`)
      - On any mouse movement, remove animation and reset timer
      - Conditionally apply only if `effects.idle` is true
      - Use `document.documentElement.style` for injection

**Phase 7: App Integration**

12. **Mount effect components in App.tsx**
    - File: `App.tsx`
    - Action: Import and render effect components in root
    - Details:
      - Add imports: `import { CursorTrail } from './features/os/components/effects/CursorTrail';`
      - Add imports: `import { ClickRipple } from './features/os/components/effects/ClickRipple';`
      - Add imports: `import { IdleAnimation } from './features/os/components/effects/IdleAnimation';`
      - Add imports: `import { useCursorEffect } from './features/os/hooks/use-cursor-effect';`
      - In App component body: Call `useCursorEffect()` (effect hook for cursor application)
      - In JSX (after `<ShortcutsSheet />`): Render all three effect components at root level
      - Ensure they render inside the `!isLogin` check to avoid effects during login screen

13. **Integrate cursor store into useOSStore facade (optional but recommended)**
    - File: `features/os/stores/os-store.ts`
    - Action: Import and expose cursor-store state/actions in facade
    - Details:
      - Add import: `import { useCursorStore } from './cursor-store';`
      - In `useOSStore()` function, subscribe to cursor store
      - Export: `selectedCursor`, `cursors`, `effects`, `selectCursor`, `addCursor`, `toggleEffect`, `removeCursor`
      - This provides backward compatibility if other features need cursor control

**Phase 8: Static Assets**

14. **Create cursor presets directory and files**
    - File: `public/assets/cursors/`
    - Action: Create directory and add 3-5 sample preset cursor files
    - Details:
      - Create directory: `public/assets/cursors/`
      - Add files (obtain or create simple cursors):
        - `arrow-default.cur` (standard arrow, default Windows cursor)
        - `pointer-hand.gif` (hand pointer)
        - `digital-pointer.ico` (custom digital-style pointer)
      - (Optional) Create `manifest.json` with metadata if dynamic loading desired; for now hardcode in store

### Acceptance Criteria

**Feature: Desktop Context Menu Item**

- [ ] AC 1: Given the desktop context menu is open, when I view the menu items, then "Change Mouse Icon" is visible below "Restore Desktop Icons" with a divider above it
- [ ] AC 2: Given I click "Change Mouse Icon", when the menu closes, then a new window titled "cursor-picker" appears on screen
- [ ] AC 3: Given the context menu is open and I click another menu item after "Change Mouse Icon", then the menu closes correctly and that action executes

**Feature: Cursor Picker Window**

- [ ] AC 4: Given the cursor picker window is open, when I view the left panel, then I see at least 3 preset cursors listed in the "Presets" tab
- [ ] AC 5: Given I click on a preset cursor in the list, when the selection completes, then that cursor is highlighted and appears in the preview area on the right
- [ ] AC 6: Given a cursor is selected, when I hover over the preview area, then the actual mouse cursor changes to the selected cursor
- [ ] AC 7: Given the "My Cursors" tab is active and I have no uploaded cursors, when I view the tab, then a message appears (e.g., "No custom cursors yet")
- [ ] AC 8: Given the cursor picker window is open, when I view the effect toggles, then three checkboxes are visible for "Trail", "Click Ripple", and "Idle Animation"

**Feature: Cursor Upload & File Handling**

- [ ] AC 9: Given the upload zone is visible, when I drag a .cur file onto it, then the file is accepted and added to "My Cursors"
- [ ] AC 10: Given the file input button is visible, when I click it and select a .gif file, then the file is accepted and stored
- [ ] AC 11: Given I try to upload a .jpg file, when the upload completes, then an error toast appears saying "Invalid format (only .cur, .png, .gif, .ico allowed)"
- [ ] AC 12: Given I try to upload a file larger than 1 MB, when the upload is attempted, then an error appears: "File size exceeds 1 MB limit"
- [ ] AC 13: Given an uploaded cursor is stored, when I click the delete button next to it, then it is removed from "My Cursors" and the store

**Feature: Cursor Persistence**

- [ ] AC 14: Given I select a preset cursor and apply it, when I reload the page, then that cursor remains selected
- [ ] AC 15: Given I upload a custom cursor and select it, when I reload the page, then the custom cursor is still available in "My Cursors" with the base64 data URL intact
- [ ] AC 16: Given I have toggled effects on/off, when I reload the page, then the effect states are preserved (trail: on, ripple: off, idle: on, etc.)

**Feature: Cursor Application**

- [ ] AC 17: Given I select a preset cursor in the picker, when the selection is confirmed, then the cursor changes globally across all windows and the desktop
- [ ] AC 18: Given I select an uploaded cursor, when the selection is confirmed, then it renders correctly via the base64 data URL (no load errors in console)
- [ ] AC 19: Given a custom cursor fails to load (corrupted base64), when the cursor style is applied, then it falls back to `cursor: auto` gracefully

**Feature: Mouse Effects - Trail**

- [ ] AC 20: Given the Trail effect toggle is ON, when I move the cursor across the screen, then small animated particles follow the cursor and fade out
- [ ] AC 21: Given the Trail effect is initially OFF, when I click the toggle to ON, then particles immediately begin following the cursor
- [ ] AC 22: Given the Trail effect is ON, when I toggle it OFF, then no new particles are created and existing particles fade out naturally

**Feature: Mouse Effects - Click Ripple**

- [ ] AC 23: Given the Click Ripple effect is ON, when I click anywhere on the screen, then a ripple expands from the click point and fades out
- [ ] AC 24: Given the Click Ripple effect is initially OFF, when I click the toggle to ON, then ripples appear on the next click
- [ ] AC 25: Given the Click Ripple effect is ON, when I click multiple times rapidly, then a ripple animates for each click independently

**Feature: Mouse Effects - Idle Animation**

- [ ] AC 26: Given the Idle Animation effect is ON, when the cursor is stationary for 3+ seconds, then the cursor wiggles/pulses
- [ ] AC 27: Given the cursor is idle and wiggling, when I move the cursor, then the wiggle animation stops immediately and the cursor returns to normal
- [ ] AC 28: Given the Idle Animation effect is ON and the cursor becomes idle again, when 3+ seconds pass with no movement, then the wiggle resumes

**Feature: Effect Persistence & Interaction**

- [ ] AC 29: Given I toggle Trail ON, click Ripple OFF, and Idle ON, when I close the picker window, then those settings remain in effect globally
- [ ] AC 30: Given I have Trail ON and I select a different cursor, when the new cursor is applied, then Trail continues to follow the new cursor
- [ ] AC 31: Given all three effects are ON, when I interact with the desktop (click, move, idle), then all effects work without visual conflicts or performance degradation

## Additional Context

### Dependencies

**External Libraries (already in package.json):**
- `Zustand 5.x` — state management; reuse `idb-storage.ts` adapter
- `Framer Motion 11.x` — animations for effects
- `idb-keyval 6.2.1` — IndexedDB persistence
- `React 18.3` — component framework
- `TypeScript 5.8` — type safety
- `Tailwind CSS` — styling
- `Lucide React` — icons for menu items

**No new npm packages required.**

**Task Dependencies (order matters):**
1. Phase 1 (Types) — must complete before Phase 2, 4, 6
2. Phase 2 (Store) — depends on Phase 1; must complete before Phase 5, 7
3. Phase 3 (Context Menu) — depends on Phase 2
4. Phase 4 (Cursor Picker Window) — depends on Phase 2; must register in registry (Phase 7)
5. Phase 5 (Application Hook) — depends on Phase 2
6. Phase 6 (Effect Components) — depends on Phase 2, 5
7. Phase 7 (App Integration) — depends on Phase 2, 4, 5, 6
8. Phase 8 (Static Assets) — no dependencies; can run in parallel with other phases

### Testing Strategy

**Unit Tests (Vitest + React Testing Library):**

1. `cursor-store.ts`:
   - Test store initialization (presets loaded)
   - Test `selectCursor(id)` action updates state
   - Test `addCursor(data)` adds to cursors record
   - Test `removeCursor(id)` removes from store
   - Test `toggleEffect(effect)` toggles boolean
   - Test persistence (mocked idb-keyval)

2. `types/cursor.ts`:
   - Compile-time type checking; ensure no TypeScript errors

3. `use-cursor-effect.ts`:
   - Test hook reads store and builds cursor URL
   - Test `document.documentElement.style.cursor` is updated
   - Test fallback to `'auto'` on error
   - Test cleanup on unmount

4. `CursorPicker.tsx`:
   - Test preset cursors render in "Presets" tab
   - Test clicking preset updates store via `selectCursor()`
   - Test file upload input accepts .cur, .png, .gif, .ico
   - Test file validation rejects .jpg, .pdf, oversized files
   - Test "My Cursors" tab shows uploaded cursors
   - Test delete button removes cursor from store
   - Test effect toggles update store

5. `CursorTrail.tsx`:
   - Test component renders only if `effects.trail` is true
   - Test particles are created on mousemove
   - Test particles animate and clean up
   - Test no memory leaks (cleanup on unmount)

6. `ClickRipple.tsx`:
   - Test component renders only if `effects.clickRipple` is true
   - Test ripple appears on mousedown
   - Test ripple animates and removes after completion
   - Test multiple rapid clicks create multiple ripples

7. `IdleAnimation.tsx`:
   - Test animation starts after 3s of no mousemove
   - Test animation stops on mousemove
   - Test animation resets when idle again
   - Test conditional render based on `effects.idle`

**Integration Tests:**

1. Select preset → cursor changes globally
2. Upload file → appears in "My Cursors" → select it → cursor changes
3. Reload page → cursor selection persists
4. Toggle effects → persist across reload
5. All effects enabled → no visual conflicts or console errors
6. Context menu → spawn cursor picker → window appears + can interact

**Manual Testing:**

1. Open desktop context menu → verify "Change Mouse Icon" visible
2. Spawn cursor picker window → verify layout and functionality
3. Select different presets → verify cursor changes visually
4. Drag-drop cursor file → verify upload and storage
5. Close and reload page → verify state persisted
6. Enable all effects → move, click, idle → verify effects work smoothly
7. Check browser console for errors
8. Test on different browsers (Chrome, Firefox, Safari)

### Notes

**High-Risk Items:**

1. **Base64 Conversion:** File upload to base64 data URL can be memory-intensive for large files. Mitigated by 1 MB file size limit.
2. **IndexedDB Limits:** Browser IndexedDB storage limit varies (typically 50+ MB). Multiple large cursors could exceed limit. Document limitation in UI.
3. **Performance with Multiple Effects:** Three simultaneous animations (trail + ripple + idle) could impact performance on low-end devices. Monitor and optimize if needed.
4. **Cross-Browser Cursor Support:** Some custom cursor formats may not work in all browsers. Test `.cur`, `.gif`, `.png`, `.ico` across target browsers before shipping.

**Known Limitations:**

1. Cursor size customization not included (future enhancement)
2. Non-default cursor types (pointer, wait, text) not supported (future enhancement)
3. Custom effect parameters (trail length, ripple intensity) not configurable (future enhancement)
4. No server-side storage; all offline-first via IndexedDB
5. No cloud sync or sharing of cursors

**Future Considerations:**

1. Add more preset cursors or cursor packs from community
2. Allow users to rate/favorite cursors
3. Add custom effect parameter tuning UI
4. Support for cursor hotspots (offset X/Y)
5. Accessibility: ensure all interactions keyboard-navigable
6. Dark mode support for picker UI

**Browser Compatibility:**

- Target: Chrome, Firefox, Safari, Edge (latest versions)
- Requires: ES2022 support, IndexedDB, Blob API, CSS cursor property
- Fallback: `cursor: auto` if custom cursor fails

**Offline Functionality:**

- All cursor data stored in IndexedDB (offline)
- No server required for cursor selection or effects
- Presets bundled as static files in `public/assets/cursors/`



