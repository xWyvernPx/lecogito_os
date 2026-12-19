/**
 * ClickRipple — renders an expanding ring on every mouse click.
 * Only active when `effects.clickRipple` is enabled in the cursor store.
 */
import React, { useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCursorStore } from '../../stores/cursor-store';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

let rippleCounter = 0;

export const ClickRipple: React.FC = () => {
  const enabled = useCursorStore((s) => s.effects.clickRipple);
  const [ripples, setRipples] = React.useState<Ripple[]>([]);

  const handleMouseDown = useCallback((e: MouseEvent) => {
    const id = ++rippleCounter;
    setRipples((prev) => [...prev, { id, x: e.clientX, y: e.clientY }]);

    // Remove after animation completes
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 700);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setRipples([]);
      return;
    }
    window.addEventListener('mousedown', handleMouseDown);
    return () => window.removeEventListener('mousedown', handleMouseDown);
  }, [enabled, handleMouseDown]);

  if (!enabled) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            initial={{ x: r.x - 16, y: r.y - 16, scale: 0, opacity: 1 }}
            animate={{ scale: 2.5, opacity: 0 }}
            exit={{}}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="absolute w-8 h-8 rounded-full border-2 border-os-accent"
            style={{ left: 0, top: 0 }}
          />
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};
