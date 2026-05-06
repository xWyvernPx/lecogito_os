/**
 * CursorTrail — renders sparkle particles that follow the cursor.
 * Only active when `effects.trail` is enabled in the cursor store.
 * Uses React Portal so particles render above all other UI.
 */
import React, { useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCursorStore } from '../../stores/cursor-store';

interface Particle {
  id: number;
  x: number;
  y: number;
}

let particleCounter = 0;

export const CursorTrail: React.FC = () => {
  const enabled = useCursorStore((s) => s.effects.trail);
  const [particles, setParticles] = React.useState<Particle[]>([]);
  const lastAddedAt = useRef(0);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const now = Date.now();
    // Throttle: max one particle every 40 ms to avoid DOM thrash
    if (now - lastAddedAt.current < 40) return;
    lastAddedAt.current = now;

    const id = ++particleCounter;
    setParticles((prev) => [...prev, { id, x: e.clientX, y: e.clientY }]);

    // Auto-remove after 700 ms
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 700);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setParticles([]);
      return;
    }
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [enabled, handleMouseMove]);

  if (!enabled) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      <AnimatePresence>
        {particles.map((p) => (
          <motion.span
            key={p.id}
            initial={{ x: p.x - 4, y: p.y - 4, scale: 1, opacity: 0.8 }}
            animate={{ y: p.y - 20, scale: 0, opacity: 0 }}
            exit={{}}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="absolute w-2 h-2 rounded-full bg-os-accent border border-black"
            style={{ left: 0, top: 0 }}
          />
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};
