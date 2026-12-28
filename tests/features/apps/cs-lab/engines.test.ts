import { describe, it, expect } from 'vitest';
import {
  createInitialWalState,
  walPut,
  walCommit,
  walCrash,
  walRecover,
  deepEqualRecords,
} from '@/features/apps/cs-lab/engine/wal';
import {
  buildBTreeFromKeys,
  insertKeyWithTrace,
  searchKeyWithTrace,
  computeBTreeMeta,
  getAllKeys,
} from '@/features/apps/cs-lab/engine/btree';
import {
  createInitialLsmState,
  lsmPut,
  lsmCompact,
  lsmLookup,
} from '@/features/apps/cs-lab/engine/lsm';
import {
  createBufferPoolState,
  accessPage,
} from '@/features/apps/cs-lab/engine/buffer-pool';

describe('CS Lab · Write-Ahead Log engine', () => {
  it('recovers committed writes and rolls back uncommitted writes after crash', () => {
    let state = createInitialWalState('wal');
    state = walPut(state, 'acct:carol', '$900');
    state = walCommit(state);
    state = walPut(state, 'acct:dave', '$100'); // uncommitted
    state = walCrash(state);

    expect(state.memtable).toEqual({});
    state = walRecover(state);

    expect(state.dataDisk['acct:carol']).toBe('$900');
    expect(state.dataDisk['acct:dave']).toBeUndefined();
    expect(deepEqualRecords(state.dataDisk, state.expectedCommitted)).toBe(true);
  });

  it('loses uncheckpointed committed writes in naive mode', () => {
    let state = createInitialWalState('naive');
    state = walPut(state, 'acct:carol', '$900');
    state = walCommit(state);
    state = walCrash(state);
    state = walRecover(state);

    expect(state.dataDisk['acct:carol']).toBeUndefined();
    expect(state.lastFlow).toBe('lost');
  });
});

describe('CS Lab · B-Tree engine', () => {
  it('splits pages and grows height while preserving sorted key order', () => {
    const keys = [10, 20, 5, 6, 12, 30, 7, 17, 25, 42, 3, 15];
    const root = buildBTreeFromKeys(keys, 3);
    const meta = computeBTreeMeta(root);

    expect(meta.totalKeys).toBe(keys.length);
    expect(meta.height).toBeGreaterThanOrEqual(2);
    expect(getAllKeys(root)).toEqual([...keys].sort((a, b) => a - b));
  });

  it('finds existing keys and traces disk page reads', () => {
    const root = buildBTreeFromKeys([10, 20, 30, 40, 50, 60, 70], 3);
    const hit = searchKeyWithTrace(root, 40);
    expect(hit[hit.length - 1].found).toBe(true);
    expect(hit[hit.length - 1].pageReads).toBeGreaterThanOrEqual(1);

    const miss = searchKeyWithTrace(root, 999);
    expect(miss[miss.length - 1].found).toBe(false);

    const { inserted } = insertKeyWithTrace(root, 40, 3);
    expect(inserted).toBe(false);
  });
});

describe('CS Lab · LSM-Tree engine', () => {
  it('auto-flushes memtable when full and reclaims tombstones during compaction', () => {
    let state = createInitialLsmState(3);
    state = lsmPut(state, 'delta', '', true); // tombstone
    state = lsmPut(state, 'zeta', '100');
    expect(state.l0.length).toBeGreaterThanOrEqual(2);

    const deletedTrace = lsmLookup(state, 'delta');
    expect(deletedTrace.found).toBe(false);
    expect(deletedTrace.deleted).toBe(true);

    const compacted = lsmCompact(state);
    expect(compacted.l0).toHaveLength(0);
    const postTrace = lsmLookup(compacted, 'delta');
    expect(postTrace.found).toBe(false);
  });
});

describe('CS Lab · Buffer Pool engine', () => {
  it('tracks hits, evictions, and dirty flushes for LRU and Clock', () => {
    for (const policy of ['lru', 'clock'] as const) {
      let pool = createBufferPoolState(policy, 2);
      pool = accessPage(pool, 'P1', true); // dirty
      pool = accessPage(pool, 'P2', false);
      pool = accessPage(pool, 'P1', false); // hit
      pool = accessPage(pool, 'P3', false); // evicts P2 (clean)
      pool = accessPage(pool, 'P4', false); // evicts P1 (dirty -> flush)

      expect(pool.hits).toBe(1);
      expect(pool.diskReads).toBe(4);
      expect(pool.dirtyFlushes).toBe(1);
    }
  });
});
