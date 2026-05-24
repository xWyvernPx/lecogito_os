/**
 * BackgroundASMR — Hidden background audio player for ASMR/ambient sounds.
 * Auto-plays on mount, loops indefinitely, respects global volume control.
 */
import React, { useRef, useEffect } from 'react';
import { useAudioVolume } from '@/features/os/hooks/use-audio-volume';
import { DEFAULT_ASMR } from '@/config/audio';

export const BackgroundASMR: React.FC = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const { globalVolume } = useAudioVolume();

  // Handle auto-play on mount, with retry on first user interaction
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    // Set initial volume as percentage (0-1 range)
    audio.volume = globalVolume / 100;

    const tryPlay = () => {
      audio.play().catch(() => {
        // Still blocked — silently ignore
      });
    };

    const handleInteraction = () => {
      tryPlay();
    };

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Browser blocked autoplay — retry on the next user gesture
        document.addEventListener('click', handleInteraction, { once: true });
        document.addEventListener('keydown', handleInteraction, { once: true });
        document.addEventListener('touchstart', handleInteraction, { once: true });
      });
    }

    return () => {
      document.removeEventListener('click', handleInteraction);
      document.removeEventListener('keydown', handleInteraction);
      document.removeEventListener('touchstart', handleInteraction);
    };
  }, []);

  // Update volume when global volume changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = globalVolume / 100;
    }
  }, [globalVolume]);

  return (
    <>
      <audio
        ref={audioRef}
        src={DEFAULT_ASMR.url}
        loop
        preload="auto"
        // Intentionally hidden - background audio only
      />
    </>
  );
};
