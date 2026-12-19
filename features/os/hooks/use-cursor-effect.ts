/**
 * Applies the active cursor selection to `document.documentElement`.
 * Call once in App.tsx (or any top-level component that persists across the
 * whole session).
 */
import { useEffect } from 'react';
import { useCursorStore } from '../stores/cursor-store';

export function useCursorEffect(): void {
  const { selectedCursor, cursors } = useCursorStore();

  useEffect(() => {
    const cursor = cursors[selectedCursor];
    if (!cursor) return;

    try {
      if (cursor.id === 'system-default' || cursor.url === 'auto') {
        document.documentElement.style.cursor = '';
      } else {
        document.documentElement.style.cursor = `url('${cursor.url}') 0 0, auto`;
      }
    } catch {
      // Fallback: reset to system default if the URL is invalid
      document.documentElement.style.cursor = 'auto';
    }

    return () => {
      document.documentElement.style.cursor = '';
    };
  }, [selectedCursor, cursors]);
}
