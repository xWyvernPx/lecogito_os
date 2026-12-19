/**
 * IdleAnimation — injects a CSS wiggle animation on the cursor after 3 seconds
 * of mouse inactivity, and removes it when the mouse moves again.
 * Only active when `effects.idle` is enabled in the cursor store.
 *
 * Implementation note: browser CSS cursor animations are unreliable, so we
 * render a small overlay element that mimics the cursor position and
 * applies the wiggle via Framer Motion when idle, making it visually obvious.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useCursorStore } from '../../stores/cursor-store';

const IDLE_DELAY_MS = 3000;

export const IdleAnimation: React.FC = () => {
  const enabled = useCursorStore((s) => s.effects.idle);
  const [isIdle, setIsIdle] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleIdle = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setIsIdle(true), IDLE_DELAY_MS);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    setPos({ x: e.clientX, y: e.clientY });
    setIsIdle(false);
    scheduleIdle();
  }, [scheduleIdle]);

  useEffect(() => {
    if (!enabled) {
      setIsIdle(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }
    scheduleIdle();
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [enabled, handleMouseMove, scheduleIdle]);

  if (!enabled) return null;

  return createPortal(
    <AnimatePresence>
      {isIdle && (
        <motion.div
          key="idle-wiggle"
          className="pointer-events-none fixed z-[9999]"
          style={{ left: pos.x - 8, top: pos.y - 8 }}
          animate={{
            rotate: [0, -15, 15, -10, 10, -5, 5, 0],
          }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            repeatDelay: 1.5,
            ease: 'easeInOut',
          }}
          aria-hidden="true"
        >
          {/* Small dot that wiggles — visible regardless of custom cursor */}
          <span className="block w-4 h-4 rounded-full bg-os-accent opacity-70 border border-black shadow" />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
