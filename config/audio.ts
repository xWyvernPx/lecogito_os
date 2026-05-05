/**
 * Audio configuration — ASMR/ambient sound options.
 */

export interface AudioSource {
  id: string;
  name: string;
  url: string;
  type: 'external' | 'local';
}

export const ASMR_SOURCES: AudioSource[] = [
  {
    id: 'rain',
    name: 'Rain Ambience',
    url: 'https://cdn.pixabay.com/download/audio/2022/03/10/audio_828e99eaea.mp3',
    type: 'external',
  },
  {
    id: 'forest',
    name: 'Forest Stream',
    url: 'https://cdn.pixabay.com/download/audio/2022/12/27/audio_f0b7f99ed2.mp3',
    type: 'external',
  },
  {
    id: 'cafe',
    name: 'Café Ambience',
    url: 'https://cdn.pixabay.com/download/audio/2021/08/05/audio_2b44e84b17.mp3',
    type: 'external',
  },
  {
    id: 'ocean',
    name: 'Ocean Waves',
    url: 'https://cdn.pixabay.com/download/audio/2022/10/27/audio_d0e04e6d93.mp3',
    type: 'external',
  },
];

export const DEFAULT_ASMR = ASMR_SOURCES[0];
