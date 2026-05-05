/**
 * Audio store — global volume control for ASMR and music players.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from '@/features/os/stores/idb-storage';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AudioStoreState {
  globalVolume: number; // 0-100
  _hasHydrated: boolean;
}

export interface AudioActions {
  setGlobalVolume: (volume: number) => void;
  setHasHydrated: (val: boolean) => void;
}

export type AudioStore = AudioStoreState & AudioActions;

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useAudioStore = create<AudioStore>()(
  persist(
    (set) => ({
      // --- State ---
      globalVolume: 75,
      _hasHydrated: false,

      // --- Actions ---
      setGlobalVolume: (volume: number) =>
        set(() => ({
          globalVolume: Math.max(0, Math.min(100, volume)),
        })),

      setHasHydrated: (val: boolean) =>
        set(() => ({
          _hasHydrated: val,
        })),
    }),
    {
      name: 'audio-store',
      storage: createJSONStorage(() => idbStorage),
      onRehydrate: (state) => {
        state.setHasHydrated(true);
      },
    }
  )
);
