/**
 * Cursor store — selected cursor, user-uploaded cursors, and effect toggles.
 * Persisted to IndexedDB via idb-storage.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CursorData, CursorEffects, CursorStore } from '@/types';
import { idbStorage } from './idb-storage';

// ---------------------------------------------------------------------------
// Preset cursors (static files in public/assets/cursors/)
// ---------------------------------------------------------------------------

export const PRESET_CURSORS: CursorData[] = [
  {
    id: 'system-default',
    name: 'System Default',
    url: 'auto',
    format: 'cur',
    isPreset: true,
  },
  {
    id: 'arrow-default',
    name: 'Classic Arrow',
    url: '/assets/cursors/arrow-default.cur',
    format: 'cur',
    isPreset: true,
  },
  {
    id: 'pointer-hand',
    name: 'Pointer Hand',
    url: '/assets/cursors/pointer-hand.gif',
    format: 'gif',
    isPreset: true,
  },
  {
    id: 'digital-pointer',
    name: 'Digital Pointer',
    url: '/assets/cursors/digital-pointer.png',
    format: 'png',
    isPreset: true,
  },
];

const DEFAULT_EFFECTS: CursorEffects = {
  trail: false,
  clickRipple: false,
  idle: false,
};

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useCursorStore = create<CursorStore>()(
  persist(
    (set, get) => ({
      // --- State ---
      selectedCursor: 'system-default',
      cursors: PRESET_CURSORS.reduce<Record<string, CursorData>>((acc, c) => {
        acc[c.id] = c;
        return acc;
      }, {}),
      effects: DEFAULT_EFFECTS,

      // --- Actions ---

      selectCursor: (id) => {
        const { cursors } = get();
        if (cursors[id]) {
          set({ selectedCursor: id });
        }
      },

      addCursor: (data) =>
        set(state => ({
          cursors: { ...state.cursors, [data.id]: data },
        })),

      removeCursor: (id) =>
        set(state => {
          const cursor = state.cursors[id];
          // Prevent removing presets
          if (!cursor || cursor.isPreset) return state;
          const { [id]: _removed, ...remaining } = state.cursors;
          const selectedCursor =
            state.selectedCursor === id ? 'system-default' : state.selectedCursor;
          return { cursors: remaining, selectedCursor };
        }),

      toggleEffect: (effect) =>
        set(state => ({
          effects: {
            ...state.effects,
            [effect]: !state.effects[effect],
          },
        })),
    }),
    {
      name: 'designeros-cursor',
      storage: createJSONStorage(() => idbStorage),
      // Merge persisted cursors with current presets on rehydration so new
      // presets added in future code updates are always available.
      merge: (persisted, current) => {
        const p = persisted as Partial<CursorStore>;
        const presetMap = PRESET_CURSORS.reduce<Record<string, CursorData>>((acc, c) => {
          acc[c.id] = c;
          return acc;
        }, {});
        return {
          ...current,
          ...p,
          cursors: { ...presetMap, ...(p.cursors ?? {}) },
          effects: { ...DEFAULT_EFFECTS, ...(p.effects ?? {}) },
        };
      },
    }
  )
);
