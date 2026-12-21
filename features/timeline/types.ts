
export type EvidenceMediaType = 'image' | 'video';

export interface EvidenceImage {
  url: string;
  caption?: string;
  isHighlight?: boolean;
  mediaType?: EvidenceMediaType;
  contentType?: string;
  gps?: {
      lat: number;
      lng: number;
  };
}

const VIDEO_EXTENSION_RE = /\.(mp4|webm|ogg|mov|m4v|mkv)$/i;

/**
 * Determine whether an evidence item represents a video.
 * Checks explicit mediaType, MIME contentType, and URL extension (ignoring query/hash).
 */
export const isVideoEvidence = (
  item: Pick<EvidenceImage, 'url' | 'mediaType' | 'contentType'>,
): boolean => {
  if (item.mediaType === 'video') return true;
  if (item.contentType?.toLowerCase().startsWith('video/')) return true;
  const cleanUrl = (item.url || '').split(/[?#]/)[0];
  return VIDEO_EXTENSION_RE.test(cleanUrl);
};

export interface NodeData {
  id: number;
  title: string;
  year: string;
  // Artistic positions (Board Mode)
  boardX: number;
  boardY: number;
  // Geographic positions (Map Mode)
  lat: number;
  lng: number;
  
  color: string;
  note: string;
  description: string;
  images: EvidenceImage[];
  fullDate: string;
  location: string;
  status: 'CLASSIFIED' | 'DECLASSIFIED' | 'ONGOING' | 'SOLVED';
}

export interface Connection {
  from: number;
  to: number;
}