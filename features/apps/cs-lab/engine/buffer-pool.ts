export type EvictionPolicy = 'lru' | 'clock';

export interface BufferFrame {
  frameId: number;
  pageId: string | null;
  dirty: boolean;
  refBit: boolean; // Clock second-chance bit
  lastUsed: number; // LRU timestamp counter
}

export interface BufferEvent {
  step: number;
  pageId: string;
  write: boolean;
  outcome: 'hit' | 'miss-empty' | 'evict';
  evictedPage: string | null;
  flushedDirty: boolean;
  scannedFrames: number[];
  explanation: string;
}

export interface BufferPoolState {
  policy: EvictionPolicy;
  capacity: number;
  frames: BufferFrame[];
  clockHand: number;
  tick: number;
  hits: number;
  misses: number;
  diskReads: number;
  dirtyFlushes: number;
  lastEvent: BufferEvent | null;
  history: BufferEvent[];
}

export const WORKLOAD_PRESETS: Record<string, { label: string; sequence: string[] }> = {
  hotset: {
    label: 'Hot Set (80/20)',
    sequence: ['P1', 'P2', 'P1', 'P3', 'P1', 'P4', 'P2', 'P5', 'P1', 'P2', 'P6', 'P1'],
  },
  scan: {
    label: 'Sequential Scan',
    sequence: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P1', 'P2', 'P3', 'P4'],
  },
  mixed: {
    label: 'Mixed OLTP',
    sequence: ['P1', 'P2', 'P3', 'P1', 'P4', 'P5', 'P2', 'P6', 'P1', 'P3', 'P7', 'P2'],
  },
};

export const DISK_PAGES = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'];

export function createBufferPoolState(
  policy: EvictionPolicy = 'clock',
  capacity = 4
): BufferPoolState {
  return {
    policy,
    capacity,
    frames: Array.from({ length: capacity }, (_, frameId) => ({
      frameId,
      pageId: null,
      dirty: false,
      refBit: false,
      lastUsed: 0,
    })),
    clockHand: 0,
    tick: 1,
    hits: 0,
    misses: 0,
    diskReads: 0,
    dirtyFlushes: 0,
    lastEvent: null,
    history: [],
  };
}

export function accessPage(
  state: BufferPoolState,
  pageId: string,
  write = false
): BufferPoolState {
  const frames = state.frames.map((f) => ({ ...f }));
  const hitIdx = frames.findIndex((f) => f.pageId === pageId);

  if (hitIdx !== -1) {
    frames[hitIdx].lastUsed = state.tick;
    frames[hitIdx].refBit = true;
    if (write) frames[hitIdx].dirty = true;

    const event: BufferEvent = {
      step: state.tick,
      pageId,
      write,
      outcome: 'hit',
      evictedPage: null,
      flushedDirty: false,
      scannedFrames: [hitIdx],
      explanation: `HIT: ${pageId} is already in Frame ${hitIdx}. ${state.policy === 'clock' ? 'Set R=1.' : 'Moved to most recently used.'}${write ? ' Marked page dirty.' : ''}`,
    };

    return {
      ...state,
      frames,
      tick: state.tick + 1,
      hits: state.hits + 1,
      lastEvent: event,
      history: [event, ...state.history].slice(0, 12),
    };
  }

  // Empty frame available
  const emptyIdx = frames.findIndex((f) => f.pageId === null);
  if (emptyIdx !== -1) {
    frames[emptyIdx] = {
      frameId: emptyIdx,
      pageId,
      dirty: write,
      refBit: true,
      lastUsed: state.tick,
    };

    const nextHand =
      state.policy === 'clock' ? (emptyIdx + 1) % state.capacity : state.clockHand;

    const event: BufferEvent = {
      step: state.tick,
      pageId,
      write,
      outcome: 'miss-empty',
      evictedPage: null,
      flushedDirty: false,
      scannedFrames: [emptyIdx],
      explanation: `MISS: Loaded ${pageId} from disk into empty Frame ${emptyIdx} (1 disk read).`,
    };

    return {
      ...state,
      frames,
      clockHand: nextHand,
      tick: state.tick + 1,
      misses: state.misses + 1,
      diskReads: state.diskReads + 1,
      lastEvent: event,
      history: [event, ...state.history].slice(0, 12),
    };
  }

  // Eviction required
  let victimIdx = 0;
  let nextHand = state.clockHand;
  const scannedFrames: number[] = [];

  if (state.policy === 'lru') {
    let oldestTick = Infinity;
    for (let i = 0; i < frames.length; i++) {
      scannedFrames.push(i);
      if (frames[i].lastUsed < oldestTick) {
        oldestTick = frames[i].lastUsed;
        victimIdx = i;
      }
    }
  } else {
    let hand = state.clockHand;
    let safety = 0;
    while (safety < state.capacity * 2 + 1) {
      scannedFrames.push(hand);
      if (!frames[hand].refBit) {
        victimIdx = hand;
        nextHand = (hand + 1) % state.capacity;
        break;
      }
      frames[hand].refBit = false; // second chance granted
      hand = (hand + 1) % state.capacity;
      safety += 1;
    }
  }

  const evicted = frames[victimIdx];
  const evictedPage = evicted.pageId;
  const flushedDirty = evicted.dirty;

  frames[victimIdx] = {
    frameId: victimIdx,
    pageId,
    dirty: write,
    refBit: true,
    lastUsed: state.tick,
  };

  const event: BufferEvent = {
    step: state.tick,
    pageId,
    write,
    outcome: 'evict',
    evictedPage,
    flushedDirty,
    scannedFrames,
    explanation:
      state.policy === 'lru'
        ? `EVICT: Frame ${victimIdx} (${evictedPage}) was least recently used.${flushedDirty ? ' Flushed dirty page to disk first (1 write).' : ''} Loaded ${pageId} (1 read).`
        : `EVICT: Clock hand cleared ${scannedFrames.length - 1} second-chance bit${scannedFrames.length - 1 === 1 ? '' : 's'} and picked Frame ${victimIdx} (${evictedPage}).${flushedDirty ? ' Flushed dirty page to disk first.' : ''} Loaded ${pageId}.`,
  };

  return {
    ...state,
    frames,
    clockHand: nextHand,
    tick: state.tick + 1,
    misses: state.misses + 1,
    diskReads: state.diskReads + 1,
    dirtyFlushes: state.dirtyFlushes + (flushedDirty ? 1 : 0),
    lastEvent: event,
    history: [event, ...state.history].slice(0, 12),
  };
}
