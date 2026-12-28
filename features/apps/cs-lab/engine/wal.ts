export interface WalRecord {
  lsn: number;
  txId: number;
  kind: 'PUT' | 'DEL' | 'COMMIT' | 'CHECKPOINT';
  key?: string;
  value?: string;
  prevValue?: string | null;
  crc: string;
  synced: boolean;
}

export interface WalState {
  mode: 'wal' | 'naive';
  nextLsn: number;
  nextTxId: number;
  checkpointLsn: number;
  activeTxId: number | null;
  walDisk: WalRecord[];
  memtable: Record<string, string>;
  dirtyKeys: string[];
  dataDisk: Record<string, string>;
  expectedCommitted: Record<string, string>;
  crashed: boolean;
  lastFlow: 'idle' | 'write-wal' | 'write-mem' | 'commit' | 'checkpoint' | 'crash' | 'redo' | 'undo' | 'lost';
  lastMessage: string;
  recoverySteps: RecoveryStep[];
}

export interface RecoveryStep {
  lsn: number;
  action: 'skip' | 'redo' | 'undo' | 'noop';
  description: string;
}

const computeCrc = (payload: string): string => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
};

export function createInitialWalState(mode: 'wal' | 'naive' = 'wal'): WalState {
  const seed: Record<string, string> = {
    'acct:alice': '$500',
    'acct:bob': '$300',
  };
  return {
    mode,
    nextLsn: 1,
    nextTxId: 1,
    checkpointLsn: 0,
    activeTxId: null,
    walDisk: [],
    memtable: { ...seed },
    dirtyKeys: [],
    dataDisk: { ...seed },
    expectedCommitted: { ...seed },
    crashed: false,
    lastFlow: 'idle',
    lastMessage:
      mode === 'wal'
        ? 'Database is healthy. Writes append to the Write-Ahead Log before modifying pages in RAM.'
        : 'Naive mode skips the log and writes directly to RAM pages. A crash wipes uncommitted flushes.',
    recoverySteps: [],
  };
}

export function walPut(state: WalState, key: string, value: string): WalState {
  if (state.crashed) return state;
  const trimmedKey = key.trim();
  const trimmedVal = value.trim();
  if (!trimmedKey || !trimmedVal) return state;

  const txId = state.activeTxId ?? state.nextTxId;
  const isNewTx = state.activeTxId === null;
  const prevValue = Object.prototype.hasOwnProperty.call(state.memtable, trimmedKey)
    ? state.memtable[trimmedKey]
    : null;

  const nextMem = { ...state.memtable, [trimmedKey]: trimmedVal };
  const dirtyKeys = state.dirtyKeys.includes(trimmedKey)
    ? state.dirtyKeys
    : [...state.dirtyKeys, trimmedKey];

  if (state.mode === 'naive') {
    return {
      ...state,
      activeTxId: txId,
      nextTxId: isNewTx ? state.nextTxId + 1 : state.nextTxId,
      memtable: nextMem,
      dirtyKeys,
      lastFlow: 'write-mem',
      lastMessage: `Naive PUT ${trimmedKey}=${trimmedVal} modified RAM directly with no log record. If power fails now, this update vanishes.`,
      recoverySteps: [],
    };
  }

  const lsn = state.nextLsn;
  const record: WalRecord = {
    lsn,
    txId,
    kind: 'PUT',
    key: trimmedKey,
    value: trimmedVal,
    prevValue,
    crc: computeCrc(`${lsn}:${txId}:PUT:${trimmedKey}:${trimmedVal}`),
    synced: false,
  };

  return {
    ...state,
    nextLsn: lsn + 1,
    activeTxId: txId,
    nextTxId: isNewTx ? state.nextTxId + 1 : state.nextTxId,
    walDisk: [...state.walDisk, record],
    memtable: nextMem,
    dirtyKeys,
    lastFlow: 'write-wal',
    lastMessage: `Appended LSN ${lsn} (Tx #${txId} PUT ${trimmedKey}=${trimmedVal}) to WAL, then marked ${trimmedKey} dirty in RAM.`,
    recoverySteps: [],
  };
}

export function walDelete(state: WalState, key: string): WalState {
  if (state.crashed) return state;
  const trimmedKey = key.trim();
  if (!trimmedKey) return state;

  const txId = state.activeTxId ?? state.nextTxId;
  const isNewTx = state.activeTxId === null;
  const prevValue = Object.prototype.hasOwnProperty.call(state.memtable, trimmedKey)
    ? state.memtable[trimmedKey]
    : null;

  const nextMem = { ...state.memtable };
  delete nextMem[trimmedKey];
  const dirtyKeys = state.dirtyKeys.includes(trimmedKey)
    ? state.dirtyKeys
    : [...state.dirtyKeys, trimmedKey];

  if (state.mode === 'naive') {
    return {
      ...state,
      activeTxId: txId,
      nextTxId: isNewTx ? state.nextTxId + 1 : state.nextTxId,
      memtable: nextMem,
      dirtyKeys,
      lastFlow: 'write-mem',
      lastMessage: `Naive DEL ${trimmedKey} updated RAM only with no log record.`,
      recoverySteps: [],
    };
  }

  const lsn = state.nextLsn;
  const record: WalRecord = {
    lsn,
    txId,
    kind: 'DEL',
    key: trimmedKey,
    prevValue,
    crc: computeCrc(`${lsn}:${txId}:DEL:${trimmedKey}`),
    synced: false,
  };

  return {
    ...state,
    nextLsn: lsn + 1,
    activeTxId: txId,
    nextTxId: isNewTx ? state.nextTxId + 1 : state.nextTxId,
    walDisk: [...state.walDisk, record],
    memtable: nextMem,
    dirtyKeys,
    lastFlow: 'write-wal',
    lastMessage: `Appended LSN ${lsn} (Tx #${txId} DEL ${trimmedKey}) to WAL and removed key from RAM page.`,
    recoverySteps: [],
  };
}

export function walCommit(state: WalState): WalState {
  if (state.crashed || state.activeTxId === null) return state;
  const txId = state.activeTxId;

  if (state.mode === 'naive') {
    return {
      ...state,
      activeTxId: null,
      expectedCommitted: { ...state.memtable },
      lastFlow: 'commit',
      lastMessage: `Told client "COMMIT OK" for Tx #${txId}, but data pages are still sitting in volatile RAM.`,
    };
  }

  const lsn = state.nextLsn;
  const commitRecord: WalRecord = {
    lsn,
    txId,
    kind: 'COMMIT',
    crc: computeCrc(`${lsn}:${txId}:COMMIT`),
    synced: true,
  };
  const syncedWal = state.walDisk.map((r) =>
    r.txId === txId ? { ...r, synced: true } : r
  );

  return {
    ...state,
    nextLsn: lsn + 1,
    activeTxId: null,
    walDisk: [...syncedWal, commitRecord],
    expectedCommitted: { ...state.memtable },
    lastFlow: 'commit',
    lastMessage: `fsync flushed LSN ${lsn} (COMMIT Tx #${txId}) sequentially to disk. Data pages can stay in RAM until checkpoint.`,
  };
}

export function walCheckpoint(state: WalState): WalState {
  if (state.crashed) return state;
  if (state.mode === 'naive') {
    return {
      ...state,
      dataDisk: { ...state.memtable },
      dirtyKeys: [],
      lastFlow: 'checkpoint',
      lastMessage: 'Manually flushed dirty RAM pages to disk data files.',
    };
  }

  const lsn = state.nextLsn;
  const cpRecord: WalRecord = {
    lsn,
    txId: 0,
    kind: 'CHECKPOINT',
    crc: computeCrc(`${lsn}:CHECKPOINT`),
    synced: true,
  };

  return {
    ...state,
    nextLsn: lsn + 1,
    checkpointLsn: lsn,
    dataDisk: { ...state.memtable },
    dirtyKeys: [],
    walDisk: [...state.walDisk, cpRecord],
    lastFlow: 'checkpoint',
    lastMessage: `Checkpoint at LSN ${lsn}: all dirty RAM pages flushed to disk data files. Recovery only needs to replay after LSN ${lsn}.`,
  };
}

export function walCrash(state: WalState): WalState {
  if (state.crashed) return state;
  const hadDirty = state.dirtyKeys.length > 0;
  const lostData = !deepEqualRecords(state.dataDisk, state.expectedCommitted);

  return {
    ...state,
    memtable: {},
    dirtyKeys: [],
    activeTxId: null,
    crashed: true,
    lastFlow: state.mode === 'naive' && lostData ? 'lost' : 'crash',
    lastMessage:
      state.mode === 'naive'
        ? lostData
          ? 'Power lost! RAM is wiped and there is no WAL on disk — committed updates that were not flushed are permanently lost.'
          : 'Power lost! RAM is wiped, though all committed keys happened to be flushed to disk beforehand.'
        : hadDirty
          ? 'Power lost! RAM is wiped, but the WAL survived on disk. Click Recover to replay committed transactions.'
          : 'Power lost! RAM is wiped. All data pages were already clean on disk; Recover will verify the log.',
    recoverySteps: [],
  };
}

export function buildRecoveryPlan(state: WalState): {
  recoveredDisk: Record<string, string>;
  steps: RecoveryStep[];
} {
  const disk: Record<string, string> = { ...state.dataDisk };
  const committedTxs = new Set<number>();
  for (const r of state.walDisk) {
    if (r.kind === 'COMMIT') committedTxs.add(r.txId);
  }

  const steps: RecoveryStep[] = [];
  for (const r of state.walDisk) {
    if (r.lsn <= state.checkpointLsn) {
      steps.push({
        lsn: r.lsn,
        action: 'skip',
        description: `LSN ${r.lsn} is before checkpoint ${state.checkpointLsn} — already durable on disk.`,
      });
      continue;
    }
    if (r.kind === 'CHECKPOINT') {
      steps.push({
        lsn: r.lsn,
        action: 'noop',
        description: `Reached checkpoint marker at LSN ${r.lsn}.`,
      });
      continue;
    }
    if (r.kind === 'COMMIT') {
      steps.push({
        lsn: r.lsn,
        action: 'noop',
        description: `Tx #${r.txId} is confirmed committed (LSN ${r.lsn}).`,
      });
      continue;
    }
    if (committedTxs.has(r.txId)) {
      if (r.kind === 'PUT' && r.key && r.value !== undefined) {
        disk[r.key] = r.value;
        steps.push({
          lsn: r.lsn,
          action: 'redo',
          description: `REDO LSN ${r.lsn}: restored ${r.key}=${r.value} (Tx #${r.txId} committed).`,
        });
      } else if (r.kind === 'DEL' && r.key) {
        delete disk[r.key];
        steps.push({
          lsn: r.lsn,
          action: 'redo',
          description: `REDO LSN ${r.lsn}: re-deleted ${r.key} (Tx #${r.txId} committed).`,
        });
      }
    } else {
      if (r.key) {
        if (r.prevValue === null || r.prevValue === undefined) {
          delete disk[r.key];
        } else {
          disk[r.key] = r.prevValue;
        }
      }
      steps.push({
        lsn: r.lsn,
        action: 'undo',
        description: `UNDO LSN ${r.lsn}: discarded uncommitted Tx #${r.txId} change on ${r.key ?? ''}.`,
      });
    }
  }

  return { recoveredDisk: disk, steps };
}

export function walRecover(state: WalState): WalState {
  if (!state.crashed) return state;

  if (state.mode === 'naive') {
    const lost = !deepEqualRecords(state.dataDisk, state.expectedCommitted);
    return {
      ...state,
      crashed: false,
      memtable: { ...state.dataDisk },
      lastFlow: lost ? 'lost' : 'idle',
      lastMessage: lost
        ? 'Restarted from stale disk pages only. Without a WAL, uncheckpointed committed transactions are gone forever.'
        : 'Restarted from disk pages. No committed data was missing.',
      recoverySteps: [],
    };
  }

  const { recoveredDisk, steps } = buildRecoveryPlan(state);
  const redone = steps.filter((s) => s.action === 'redo').length;
  const undone = steps.filter((s) => s.action === 'undo').length;

  return {
    ...state,
    crashed: false,
    dataDisk: recoveredDisk,
    memtable: { ...recoveredDisk },
    dirtyKeys: [],
    lastFlow: 'redo',
    recoverySteps: steps,
    lastMessage: `Recovery complete: replayed ${redone} committed record${redone === 1 ? '' : 's'} (REDO) and rolled back ${undone} uncommitted record${undone === 1 ? '' : 's'} (UNDO).`,
  };
}

export function deepEqualRecords(
  a: Record<string, string>,
  b: Record<string, string>
): boolean {
  const keysA = Object.keys(a).sort();
  const keysB = Object.keys(b).sort();
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k, idx) => k === keysB[idx] && a[k] === b[k]);
}
