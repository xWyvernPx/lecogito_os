import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowDown, Layers, Search, RotateCcw, Trash2, Zap } from 'lucide-react';
import {
  createInitialLsmState,
  lsmPut,
  lsmFlush,
  lsmCompact,
  lsmLookup,
  type LsmState,
  type SsTable,
} from '../engine/lsm';
import { DB_INTERNALS_LABS } from '../data/labs';
import {
  WorkbenchLayout,
  DeckSection,
  LabButton,
  LAB_THEME,
} from '../components/LabPrimitives';

const meta = DB_INTERNALS_LABS[2];
const BURST_KEYS = ['gamma', 'delta', 'theta', 'sigma', 'zeta', 'beta', 'mu', 'lambda', 'rho', 'phi'];

const SsTableCard: React.FC<{
  table: SsTable;
  bloomEnabled: boolean;
  traceStep?: { outcome: 'hit' | 'miss' | 'bloom-skip' | 'tombstone'; bloomProbe?: number[] };
}> = ({ table, bloomEnabled, traceStep }) => {
  const borderClass =
    traceStep?.outcome === 'hit'
      ? 'border-[#1E563B] bg-[#E1F0E5]'
      : traceStep?.outcome === 'bloom-skip'
        ? 'border-[#1E4D7B] bg-[#E2EEF8]'
        : traceStep?.outcome === 'tombstone'
          ? 'border-[#9A3412] bg-[#FDECE5]'
          : traceStep?.outcome === 'miss'
            ? 'border-[#9A5B06] bg-[#FBF0D9]'
            : 'border-[#2D2926] bg-[#FBF7F1]';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className={`rounded-lg border overflow-hidden ${borderClass}`}
    >
      <div className="px-2.5 py-1.5 border-b border-[#D8CBB8] flex items-center justify-between gap-2 bg-[#F2E8DA]/70">
        <span
          className="text-[11px] font-semibold text-[#1D1B18]"
          style={{ fontFamily: '"IBM Plex Mono", monospace' }}
        >
          {table.id}
        </span>
        <span
          className="text-[10px] text-[#5C554C] truncate"
          style={{ fontFamily: '"IBM Plex Mono", monospace' }}
        >
          [{table.minKey}..{table.maxKey}]
        </span>
      </div>

      {/* Entries */}
      <div className="p-2 flex flex-wrap gap-1">
        {table.entries.map((e) => (
          <span
            key={`${e.key}-${e.seq}`}
            className={`px-1.5 py-0.5 text-[10px] rounded border ${
              e.tombstone
                ? 'border-[#9A3412] bg-[#FDECE5] text-[#9A3412] line-through'
                : 'border-[#D8CBB8] bg-[#FAF3E9] text-[#1D1B18]'
            }`}
            style={{ fontFamily: '"IBM Plex Mono", monospace' }}
          >
            {e.tombstone ? `${e.key}:DEL` : `${e.key}=${e.value}`}
          </span>
        ))}
      </div>

      {/* Bloom Filter 16-bit strip */}
      {bloomEnabled && (
        <div className="px-2 pb-2">
          <div className="flex items-center justify-between text-[9.5px] text-[#7D7468] mb-1">
            <span>Bloom filter (16 bits)</span>
            {traceStep?.outcome === 'bloom-skip' && (
              <span className="font-semibold text-[#1E4D7B]">Skipped</span>
            )}
            {traceStep?.outcome === 'miss' && (
              <span className="font-semibold text-[#9A5B06]">False +</span>
            )}
          </div>
          <div className="grid grid-cols-16 gap-[2px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
            {table.bloomBits.map((bit, idx) => {
              const probed = traceStep?.bloomProbe?.includes(idx);
              return (
                <div
                  key={idx}
                  title={`Bit ${idx}: ${bit}`}
                  className={`h-2.5 rounded-[2px] border transition-colors ${
                    probed && bit === 0
                      ? 'bg-[#1E4D7B] border-[#1E4D7B]'
                      : probed && bit === 1
                        ? 'bg-[#9A3412] border-[#9A3412]'
                        : bit === 1
                          ? 'bg-[#5C554C] border-[#5C554C]'
                          : 'bg-[#FAF3E9] border-[#D8CBB8]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export const LSMTreeLab: React.FC = () => {
  const [state, setState] = useState<LsmState>(() => createInitialLsmState(4));
  const [keyInput, setKeyInput] = useState('delta');
  const [valInput, setValInput] = useState('99');
  const [burstIdx, setBurstIdx] = useState(0);

  const traceByTable = new Map(
    (state.lastTrace?.steps ?? [])
      .filter((s) => s.sstableId)
      .map((s) => [s.sstableId!, s])
  );

  const handleWrite = () => {
    setState((s) => lsmPut(s, keyInput, valInput, false));
  };

  const handleDelete = () => {
    setState((s) => lsmPut(s, keyInput, '', true));
  };

  const handleBurst = () => {
    setState((prev) => {
      let next = prev;
      for (let i = 0; i < 5; i++) {
        const k = BURST_KEYS[(burstIdx + i) % BURST_KEYS.length];
        const v = String((prev.seq + i) * 11 % 99 + 1);
        next = lsmPut(next, k, v, false);
      }
      return next;
    });
    setBurstIdx((i) => i + 5);
  };

  const handleLookup = () => {
    const trace = lsmLookup(state, keyInput);
    const summary = trace.found
      ? `Lookup "${trace.key}" returned "${trace.value}" with ${trace.diskReads} disk read${trace.diskReads === 1 ? '' : 's'} (${trace.skippedByBloom} skipped by Bloom filter).`
      : trace.deleted
        ? `Lookup "${trace.key}" hit a tombstone (deleted) after ${trace.diskReads} disk read${trace.diskReads === 1 ? '' : 's'}.`
        : `Lookup "${trace.key}" not found after ${trace.diskReads} disk read${trace.diskReads === 1 ? '' : 's'} (${trace.skippedByBloom} skipped by Bloom filter).`;
    setState((s) => ({ ...s, lastTrace: trace, lastMessage: summary }));
  };

  const handleThreshold = (val: number) => {
    setState((s) => ({
      ...s,
      flushThreshold: val,
      lastMessage: `Memtable flush threshold set to ${val} entries.`,
    }));
  };

  const tombstones =
    state.memtable.filter((e) => e.tombstone).length +
    [...state.l0, ...state.l1].reduce(
      (sum, t) => sum + t.entries.filter((e) => e.tombstone).length,
      0
    );

  const narrationTone = state.lastTrace
    ? state.lastTrace.found
      ? 'sage'
      : state.lastTrace.deleted
        ? 'accent'
        : 'slate'
    : 'default';

  return (
    <WorkbenchLayout
      metrics={[
        { label: 'Memtable', value: `${state.memtable.length} / ${state.flushThreshold}`, tone: 'amber' },
        { label: 'L0 SSTables', value: state.l0.length, tone: state.l0.length >= 3 ? 'accent' : 'default' },
        { label: 'Compactions', value: state.compactions, tone: 'sage' },
        {
          label: 'Last Lookup I/O',
          value: state.lastTrace ? `${state.lastTrace.diskReads} disk` : '—',
          tone: state.lastTrace?.diskReads === 0 ? 'sage' : 'slate',
        },
      ]}
      narration={state.lastMessage}
      narrationTone={narrationTone}
      stage={
        <div className="flex flex-col gap-3 max-w-[820px] mx-auto">
          {/* Tier 1: Memtable (RAM) */}
          <div className="rounded-lg border-2 border-[#2D2926] bg-[#FBF0D9] overflow-hidden">
            <div className="px-3 py-2 border-b border-[#DFC086] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1D1B18]">
                Memtable · Sorted RAM Buffer
              </span>
              <span
                className="text-[11px] text-[#7A4704] tabular-nums"
                style={{ fontFamily: '"IBM Plex Mono", monospace' }}
              >
                {state.memtable.length} / {state.flushThreshold} slots
              </span>
            </div>
            <div className="p-3 min-h-[54px] flex flex-wrap gap-1.5 items-center">
              {state.memtable.length === 0 ? (
                <span className="text-xs text-[#7A4704]">
                  Empty — next write starts a fresh sorted run in RAM.
                </span>
              ) : (
                <AnimatePresence initial={false}>
                  {state.memtable.map((e) => (
                    <motion.span
                      key={e.key}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`px-2 py-1 text-xs rounded border font-medium ${
                        e.tombstone
                          ? 'bg-[#FDECE5] border-[#9A3412] text-[#9A3412] line-through'
                          : 'bg-[#FBF7F1] border-[#2D2926] text-[#1D1B18]'
                      }`}
                      style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                    >
                      {e.tombstone ? `${e.key}:DEL` : `${e.key}=${e.value}`}
                    </motion.span>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-[11px] text-[#5C554C]">
            <ArrowDown size={13} />
            <span>Sequential flush when full (no random seeks)</span>
          </div>

          {/* Tier 2: Level 0 SSTables (Overlapping) */}
          <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1]/70 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#1D1B18]">
                Level 0 SSTables · Immutable Disk (newest left, may overlap)
              </span>
              <span
                className="text-[11px] text-[#7D7468] tabular-nums"
                style={{ fontFamily: '"IBM Plex Mono", monospace' }}
              >
                {state.l0.length} file{state.l0.length === 1 ? '' : 's'}
              </span>
            </div>
            {state.l0.length === 0 ? (
              <div className="py-3 text-center text-xs text-[#7D7468]">
                Clean — all L0 runs have been compacted down into Level 1.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {state.l0.map((t) => (
                  <SsTableCard
                    key={t.id}
                    table={t}
                    bloomEnabled={state.bloomEnabled}
                    traceStep={traceByTable.get(t.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 text-[11px] text-[#5C554C]">
            <ArrowDown size={13} />
            <span>Background compaction merges keys, keeps newest, drops tombstones</span>
          </div>

          {/* Tier 3: Level 1 SSTables (Non-overlapping) */}
          <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1]/70 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#1D1B18]">
                Level 1 SSTables · Compacted (non-overlapping sorted ranges)
              </span>
              <span
                className="text-[11px] text-[#7D7468] tabular-nums"
                style={{ fontFamily: '"IBM Plex Mono", monospace' }}
              >
                {state.l1.length} file{state.l1.length === 1 ? '' : 's'} · {tombstones} tombstone{tombstones === 1 ? '' : 's'}
              </span>
            </div>
            {state.l1.length === 0 ? (
              <div className="py-3 text-center text-xs text-[#7D7468]">
                No L1 runs yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {state.l1.map((t) => (
                  <SsTableCard
                    key={t.id}
                    table={t}
                    bloomEnabled={state.bloomEnabled}
                    traceStep={traceByTable.get(t.id)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Lookup Step Trace */}
          {state.lastTrace && (
            <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1] p-3">
              <div className="text-xs font-semibold text-[#1D1B18] mb-2">
                Read Path Trace for "{state.lastTrace.key}"
              </div>
              <div className="space-y-1">
                {state.lastTrace.steps.map((step, i) => (
                  <div
                    key={i}
                    className={`text-[11px] px-2 py-1 rounded flex items-center gap-2 ${
                      step.outcome === 'hit'
                        ? 'bg-[#E1F0E5] text-[#163F2B]'
                        : step.outcome === 'bloom-skip'
                          ? 'bg-[#E2EEF8] text-[#163A5E]'
                          : step.outcome === 'tombstone'
                            ? 'bg-[#FDECE5] text-[#7C2D12]'
                            : 'text-[#5C554C]'
                    }`}
                    style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                  >
                    <span className="font-semibold w-24 shrink-0 truncate">{step.target}</span>
                    <span>{step.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      }
      deck={
        <>
          <DeckSection title="Write, Delete, or Lookup">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-[#5C554C] flex flex-col gap-1">
                Key
                <input
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  className="px-2 py-1.5 text-xs rounded border border-[#D8CBB8] bg-[#FAF3E9] text-[#1D1B18] outline-none focus:border-[#2D2926]"
                  style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                />
              </label>
              <label className="text-[11px] text-[#5C554C] flex flex-col gap-1">
                Value
                <input
                  value={valInput}
                  onChange={(e) => setValInput(e.target.value)}
                  className="px-2 py-1.5 text-xs rounded border border-[#D8CBB8] bg-[#FAF3E9] text-[#1D1B18] outline-none focus:border-[#2D2926]"
                  style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <LabButton variant="primary" size="sm" onClick={handleWrite}>
                Write Key
              </LabButton>
              <LabButton size="sm" onClick={handleLookup}>
                <Search size={13} />
                Lookup
              </LabButton>
              <LabButton variant="danger" size="sm" onClick={handleDelete}>
                <Trash2 size={13} />
                Tombstone
              </LabButton>
            </div>
            <div className="flex flex-wrap gap-2 pt-1 border-t border-[#E7DDD0]">
              <LabButton size="sm" onClick={handleBurst}>
                <Zap size={13} />
                Burst +5 Writes
              </LabButton>
              <LabButton
                size="sm"
                onClick={() => setState((s) => lsmFlush(s))}
                disabled={state.memtable.length === 0}
              >
                Flush Now
              </LabButton>
              <LabButton
                size="sm"
                onClick={() => setState((s) => lsmCompact(s))}
                disabled={state.l0.length === 0}
              >
                <Layers size={13} />
                Compact L0→L1
              </LabButton>
            </div>
          </DeckSection>

          <DeckSection title="Tuning">
            <label className="text-xs text-[#1D1B18] flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span>Memtable Flush Threshold</span>
                <span className="tabular-nums font-semibold" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  {state.flushThreshold} keys
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={6}
                value={state.flushThreshold}
                onChange={(e) => handleThreshold(Number(e.target.value))}
                className="accent-[#9A3412] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-xs text-[#1D1B18] cursor-pointer pt-1">
              <span>Enable Bloom Filters on SSTables</span>
              <input
                type="checkbox"
                checked={state.bloomEnabled}
                onChange={(e) =>
                  setState((s) => ({
                    ...s,
                    bloomEnabled: e.target.checked,
                    lastMessage: e.target.checked
                      ? 'Bloom filters enabled: negative lookups skip SSTables without disk reads.'
                      : 'Bloom filters disabled: lookups must read every SSTable until found.',
                  }))
                }
                className="accent-[#9A3412] w-4 h-4 cursor-pointer"
              />
            </label>

            <LabButton
              size="sm"
              variant="ghost"
              onClick={() => setState(createInitialLsmState(state.flushThreshold))}
            >
              <RotateCcw size={13} />
              Reset Lab
            </LabButton>
          </DeckSection>

          <DeckSection title="Try It">
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#5C554C] leading-relaxed">
              {meta.tryIt.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ol>
          </DeckSection>

          <DeckSection title="Key Idea">
            <ul className="space-y-1.5 text-xs text-[#1D1B18] leading-relaxed">
              {meta.takeaways.map((t) => (
                <li key={t} className="flex gap-2">
                  <span style={{ color: LAB_THEME.accent }}>•</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </DeckSection>
        </>
      }
    />
  );
};
