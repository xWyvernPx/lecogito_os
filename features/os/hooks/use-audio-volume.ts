/**
 * use-audio-volume — Hook for consuming global audio volume state.
 */
import { useAudioStore } from '@/lib/stores';

export const useAudioVolume = () => {
  const globalVolume = useAudioStore((state) => state.globalVolume);
  const setGlobalVolume = useAudioStore((state) => state.setGlobalVolume);

  return {
    globalVolume,
    setGlobalVolume,
  };
};
