export interface LsmEntry {
  key: string;
  value: string;
  tombstone?: boolean;
  seq: number;
}

export interface SsTable {
  id: string;
  level: 0 | 1;
  entries: LsmEntry[];
  minKey: string;
  maxKey: string;
  bloomBits: number[]; // length 16
}

export interface LsmLookupTrace {
  key: string;
  found: boolean;
  value: string | null;
  deleted?: boolean;
  diskReads: number;
  skippedByBloom: number;
  steps: {
    target: string;
    outcome: 'hit' | 'miss' | 'bloom-skip' | 'tombstone';
    detail: string;
    sstableId?: string;
    bloomProbe?: number[];
  }[];
}

export interface LsmState {
  memtable: LsmEntry[];
  l0: SsTable[];
  l1: SsTable[];
  flushThreshold: number;
  seq: number;
  tableSeq: number;
  bytesWritten: number;
  compactions: number;
  bloomEnabled: boolean;
  lastMessage: string;
  lastTrace: LsmLookupTrace | null;
}

const BLOOM_SIZE = 16;

export function bloomHashes(key: string): number[] {
  let h1 = 7;
  let h2 = 31;
  let h3 = 53;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h1 = (h1 * 17 + c) % BLOOM_SIZE;
    h2 = (h2 * 23 + c * 3) % BLOOM_SIZE;
    h3 = (h3 * 29 + c * 5) % BLOOM_SIZE;
  }
  return Array.from(new Set([h1, h2, h3]));
}

export function buildBloomBits(entries: LsmEntry[]): number[] {
  const bits = new Array<number>(BLOOM_SIZE).fill(0);
  for (const e of entries) {
    for (const pos of bloomHashes(e.key)) bits[pos] = 1;
  }
  return bits;
}

export function bloomMayContain(bits: number[], key: string): boolean {
  return bloomHashes(key).every((pos) => bits[pos] === 1);
}

function makeSsTable(id: string, level: 0 | 1, entries: LsmEntry[]): SsTable {
  const sorted = [...entries].sort((a, b) => a.key.localeCompare(b.key));
  return {
    id,
    level,
    entries: sorted,
    minKey: sorted[0]?.key ?? '',
    maxKey: sorted[sorted.length - 1]?.key ?? '',
    bloomBits: buildBloomBits(sorted),
  };
}

export function createInitialLsmState(flushThreshold = 4): LsmState {
  const initialL1 = makeSsTable('L1-1', 1, [
    { key: 'alpha', value: '10', seq: 1 },
    { key: 'delta', value: '40', seq: 2 },
    { key: 'kappa', value: '99', seq: 3 },
  ]);
  const initialL0 = makeSsTable('L0-2', 0, [
    { key: 'delta', value: '42', seq: 4 },
    { key: 'omega', value: '7', seq: 5 },
  ]);

  return {
    memtable: [{ key: 'beta', value: '20', seq: 6 }],
    l0: [initialL0],
    l1: [initialL1],
    flushThreshold,
    seq: 7,
    tableSeq: 3,
    bytesWritten: 0,
    compactions: 0,
    bloomEnabled: true,
    lastMessage:
      'Writes always land sequentially in the in-memory Memtable. When full, it flushes into an immutable L0 SSTable.',
    lastTrace: null,
  };
}

export function lsmPut(
  state: LsmState,
  key: string,
  value: string,
  tombstone = false
): LsmState {
  const k = key.trim().toLowerCase();
  if (!k) return state;

  const entry: LsmEntry = {
    key: k,
    value: tombstone ? '' : value.trim() || '1',
    tombstone,
    seq: state.seq,
  };

  const filtered = state.memtable.filter((e) => e.key !== k);
  const nextMem = [...filtered, entry].sort((a, b) => a.key.localeCompare(b.key));
  const nextState: LsmState = {
    ...state,
    memtable: nextMem,
    seq: state.seq + 1,
    bytesWritten: state.bytesWritten + k.length + entry.value.length + 8,
    lastMessage: tombstone
      ? `Wrote tombstone DEL(${k}) into Memtable — old SSTables stay immutable until compaction.`
      : `Appended ${k}=${entry.value} into sorted Memtable (${nextMem.length}/${state.flushThreshold}).`,
    lastTrace: null,
  };

  if (nextMem.length >= state.flushThreshold) {
    return lsmFlush(nextState, true);
  }
  return nextState;
}

export function lsmFlush(state: LsmState, fromAuto = false): LsmState {
  if (state.memtable.length === 0) return state;

  const tableId = `L0-${state.tableSeq}`;
  const table = makeSsTable(tableId, 0, state.memtable);
  const nextL0 = [table, ...state.l0]; // newest first

  return {
    ...state,
    memtable: [],
    l0: nextL0,
    tableSeq: state.tableSeq + 1,
    bytesWritten: state.bytesWritten + table.entries.length * 16,
    lastMessage: fromAuto
      ? `Memtable reached capacity and flushed sequentially to new immutable SSTable ${tableId}.`
      : `Manually flushed ${table.entries.length} entries to immutable SSTable ${tableId}.`,
    lastTrace: null,
  };
}

export function lsmCompact(state: LsmState): LsmState {
  if (state.l0.length === 0) {
    return {
      ...state,
      lastMessage: 'No L0 SSTables to compact right now. Write or flush more keys first.',
    };
  }

  // Merge newest-to-oldest so latest seq wins
  const merged = new Map<string, LsmEntry>();
  const allTables = [...state.l0, ...state.l1];
  for (const table of allTables) {
    for (const entry of table.entries) {
      const existing = merged.get(entry.key);
      if (!existing || entry.seq > existing.seq) {
        merged.set(entry.key, entry);
      }
    }
  }

  const droppedTombstones = Array.from(merged.values()).filter((e) => e.tombstone).length;
  const liveEntries = Array.from(merged.values())
    .filter((e) => !e.tombstone)
    .sort((a, b) => a.key.localeCompare(b.key));

  // Split into clean non-overlapping L1 runs (max 4 entries each)
  const chunkSize = 4;
  const nextL1: SsTable[] = [];
  let tSeq = state.tableSeq;
  for (let i = 0; i < liveEntries.length; i += chunkSize) {
    const slice = liveEntries.slice(i, i + chunkSize);
    nextL1.push(makeSsTable(`L1-${tSeq++}`, 1, slice));
  }

  const mergedCount = state.l0.length;
  return {
    ...state,
    l0: [],
    l1: nextL1,
    tableSeq: tSeq,
    compactions: state.compactions + 1,
    bytesWritten: state.bytesWritten + liveEntries.length * 16,
    lastMessage: `Compacted ${mergedCount} L0 SSTable${mergedCount === 1 ? '' : 's'} into ${nextL1.length} non-overlapping L1 run${nextL1.length === 1 ? '' : 's'} (reclaimed ${droppedTombstones} tombstone${droppedTombstones === 1 ? '' : 's'}).`,
    lastTrace: null,
  };
}

export function lsmLookup(state: LsmState, rawKey: string): LsmLookupTrace {
  const key = rawKey.trim().toLowerCase();
  const steps: LsmLookupTrace['steps'] = [];
  let diskReads = 0;
  let skippedByBloom = 0;

  const memHit = state.memtable.find((e) => e.key === key);
  if (memHit) {
    if (memHit.tombstone) {
      steps.push({
        target: 'Memtable (RAM)',
        outcome: 'tombstone',
        detail: `Found tombstone for "${key}" in RAM — stops immediately without touching disk.`,
      });
      return { key, found: false, value: null, deleted: true, diskReads: 0, skippedByBloom: 0, steps };
    }
    steps.push({
      target: 'Memtable (RAM)',
      outcome: 'hit',
      detail: `Hit "${key}=${memHit.value}" in Memtable (0 disk reads).`,
    });
    return { key, found: true, value: memHit.value, diskReads: 0, skippedByBloom: 0, steps };
  }
  steps.push({
    target: 'Memtable (RAM)',
    outcome: 'miss',
    detail: `"${key}" not in Memtable — checking L0 SSTables newest to oldest.`,
  });

  const probe = bloomHashes(key);

  for (const table of [...state.l0, ...state.l1]) {
    if (state.bloomEnabled && !bloomMayContain(table.bloomBits, key)) {
      skippedByBloom += 1;
      steps.push({
        target: table.id,
        outcome: 'bloom-skip',
        detail: `Bloom filter definitely rules out "${key}" — skipped disk read.`,
        sstableId: table.id,
        bloomProbe: probe,
      });
      continue;
    }

    diskReads += 1;
    const match = table.entries.find((e) => e.key === key);
    if (match) {
      if (match.tombstone) {
        steps.push({
          target: table.id,
          outcome: 'tombstone',
          detail: `Read ${table.id} (1 disk I/O): hit tombstone marker for "${key}" — key is deleted.`,
          sstableId: table.id,
          bloomProbe: probe,
        });
        return { key, found: false, value: null, deleted: true, diskReads, skippedByBloom, steps };
      }
      steps.push({
        target: table.id,
        outcome: 'hit',
        detail: `Read ${table.id} (1 disk I/O): found "${key}=${match.value}".`,
        sstableId: table.id,
        bloomProbe: probe,
      });
      return { key, found: true, value: match.value, diskReads, skippedByBloom, steps };
    }
    steps.push({
      target: table.id,
      outcome: 'miss',
      detail: state.bloomEnabled
        ? `Bloom false positive on ${table.id} — read disk, key not present.`
        : `Read ${table.id} (1 disk I/O) — key not present.`,
      sstableId: table.id,
      bloomProbe: probe,
    });
  }

  return { key, found: false, value: null, diskReads, skippedByBloom, steps };
}
