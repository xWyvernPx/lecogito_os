// Cursor customization types

export type CursorFormat = 'cur' | 'png' | 'gif' | 'ico';

export interface CursorData {
  id: string;
  name: string;
  /** File path (e.g. /assets/cursors/arrow-default.cur) or base64 data URL */
  url: string;
  format: CursorFormat;
  /** Unix timestamp; only set for user-uploaded cursors */
  uploadedAt?: number;
  isPreset: boolean;
}

export interface CursorEffects {
  trail: boolean;
  clickRipple: boolean;
  idle: boolean;
}

export interface CursorStoreState {
  /** ID of the currently active cursor */
  selectedCursor: string;
  /** All cursors keyed by ID (presets + uploaded) */
  cursors: Record<string, CursorData>;
  effects: CursorEffects;
}

export interface CursorStoreActions {
  selectCursor: (id: string) => void;
  addCursor: (data: CursorData) => void;
  removeCursor: (id: string) => void;
  toggleEffect: (effect: keyof CursorEffects) => void;
}

export type CursorStore = CursorStoreState & CursorStoreActions;
