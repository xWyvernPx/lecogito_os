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

  // Handle auto-play on mount
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    // Set initial volume as percentage (0-1 range)
    audio.volume = globalVolume / 100;

    // Attempt auto-play with fallback for browser policy
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((error) => {
        // Browser blocked autoplay (common in Chrome/Firefox)
        // Audio will play on first user interaction
        console.debug('ASMR autoplay blocked by browser policy', error);
      });
    }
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
