import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, RotateCcw, HardDrive, ShieldCheck, ArrowRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  createInitialWalState,
  walPut,
  walDelete,
  walCommit,
  walCheckpoint,
  walCrash,
  walRecover,
  deepEqualRecords,
  type WalState,
} from '../engine/wal';
import { DB_INTERNALS_LABS } from '../data/labs';
import {
  WorkbenchLayout,
  DeckSection,
  LabButton,
  SegmentedControl,
  LAB_THEME,
} from '../components/LabPrimitives';

const meta = DB_INTERNALS_LABS[0];

const KeyValueRows: React.FC<{
  data: Record<string, string>;
  dirtyKeys?: string[];
  emptyLabel: string;
  crashed?: boolean;
}> = ({ data, dirtyKeys = [], emptyLabel, crashed = false }) => {
  const keys = Object.keys(data).sort();
  if (crashed) {
    return (
      <div className="py-5 text-center text-xs text-[#9A3412] font-medium">
        Power lost — volatile memory cleared
      </div>
    );
  }
  if (keys.length === 0) {
    return <div className="py-4 text-center text-xs text-[#7D7468]">{emptyLabel}</div>;
  }
  return (
    <div className="divide-y divide-[#E7DDD0]">
      {keys.map((k) => {
        const isDirty = dirtyKeys.includes(k);
        return (
          <div
            key={k}
            className={`flex items-center justify-between px-2.5 py-1.5 text-xs ${
              isDirty ? 'bg-[#FBF0D9]' : ''
            }`}
            style={{ fontFamily: '"IBM Plex Mono", monospace' }}
          >
            <span className="text-[#1D1B18] truncate pr-2">{k}</span>
            <span className="flex items-center gap-2 shrink-0 tabular-nums">
              <span className="font-semibold text-[#1D1B18]">{data[k]}</span>
              {isDirty && (
                <span className="text-[10px] font-sans font-medium text-[#9A5B06]">dirty</span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const WriteAheadLogLab: React.FC = () => {
  const [state, setState] = useState<WalState>(() => createInitialWalState('wal'));
  const [keyInput, setKeyInput] = useState('acct:carol');
  const [valInput, setValInput] = useState('$250');

  const isConsistent = useMemo(
    () => deepEqualRecords(state.dataDisk, state.expectedCommitted),
    [state.dataDisk, state.expectedCommitted]
  );

  const switchMode = (mode: 'wal' | 'naive') => {
    setState(createInitialWalState(mode));
  };

  const handlePut = (k = keyInput, v = valInput) => {
    setState((s) => walPut(s, k, v));
  };

  const handleTransferPreset = () => {
    setState((s) => {
      if (s.crashed) return s;
      const alice = Number((s.memtable['acct:alice'] ?? '$500').replace('$', '')) || 500;
      const bob = Number((s.memtable['acct:bob'] ?? '$300').replace('$', '')) || 300;
      let next = walPut(s, 'acct:alice', `$${Math.max(0, alice - 100)}`);
      next = walPut(next, 'acct:bob', `$${bob + 100}`);
      return next;
    });
  };

  const narrationTone = state.crashed
    ? 'accent'
    : state.lastFlow === 'lost'
      ? 'accent'
      : state.lastFlow === 'commit' || state.lastFlow === 'redo'
        ? 'sage'
        : state.lastFlow === 'checkpoint'
          ? 'slate'
          : state.lastFlow === 'write-wal' || state.lastFlow === 'write-mem'
            ? 'amber'
            : 'default';

  const arrowActive = (id: 'wal' | 'mem' | 'disk') => {
    if (state.crashed) return false;
    if (id === 'wal') return state.lastFlow === 'write-wal' || state.lastFlow === 'commit' || state.lastFlow === 'checkpoint';
    if (id === 'mem') return state.lastFlow === 'write-wal' || state.lastFlow === 'write-mem';
    return state.lastFlow === 'checkpoint' || state.lastFlow === 'redo';
  };

  const integrityLabel = state.crashed
    ? 'Offline'
    : isConsistent
      ? 'Durable'
      : state.lastFlow === 'lost'
        ? 'Data lost'
        : `${state.dirtyKeys.length} pending`;

  const integrityTone = state.crashed
    ? 'accent'
    : isConsistent
      ? 'sage'
      : state.lastFlow === 'lost'
        ? 'accent'
        : 'amber';

  return (
    <WorkbenchLayout
      metrics={[
        { label: 'Mode', value: state.mode === 'wal' ? 'WAL On' : 'Naive' },
        { label: 'Next LSN', value: state.mode === 'wal' ? state.nextLsn : '—' },
        { label: 'Checkpoint LSN', value: state.mode === 'wal' ? state.checkpointLsn : '—', tone: 'slate' },
        { label: 'On-disk State', value: integrityLabel, tone: integrityTone },
      ]}
      narration={
        <div className="flex items-start gap-2">
          {state.crashed || state.lastFlow === 'lost' ? (
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
          )}
          <span>{state.lastMessage}</span>
        </div>
      }
      narrationTone={narrationTone}
      stage={
        <div className="flex flex-col gap-4 max-w-[820px] mx-auto">
          {/* Interactive Write Path Flow Diagram */}
          <svg
            viewBox="0 0 760 118"
            className="w-full h-auto overflow-visible"
            aria-label="Database write path diagram"
          >
            <defs>
              <marker id="wal-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#5C554C" />
              </marker>
              <marker id="wal-arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#9A3412" />
              </marker>
              <marker id="wal-arrow-sage" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E563B" />
              </marker>
            </defs>

            {/* Step 1: Client node */}
            <rect x="10" y="34" width="128" height="50" rx="8" fill="#FBF7F1" stroke="#2D2926" strokeWidth="1.8" />
            <text x="74" y="55" textAnchor="middle" fill="#1D1B18" fontSize="12" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
              Client
            </text>
            <text x="74" y="72" textAnchor="middle" fill="#5C554C" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              {state.activeTxId ? `Tx #${state.activeTxId} open` : 'No active Tx'}
            </text>

            {/* Arrow: Client -> WAL (top branch) */}
            <path
              d="M 138 48 C 190 48, 200 22, 264 22"
              fill="none"
              stroke={state.mode === 'naive' ? '#D8CBB8' : arrowActive('wal') ? '#9A3412' : '#7D7468'}
              strokeWidth={arrowActive('wal') ? 2.4 : 1.5}
              strokeDasharray={state.mode === 'naive' ? '4 4' : undefined}
              markerEnd={arrowActive('wal') ? 'url(#wal-arrow-accent)' : 'url(#wal-arrow)'}
            />
            {arrowActive('wal') && state.mode === 'wal' && (
              <motion.circle
                r="4.5"
                fill="#9A3412"
                initial={{ cx: 138, cy: 48 }}
                animate={{ cx: [138, 200, 264], cy: [48, 28, 22] }}
                transition={{ duration: 0.7, repeat: Infinity, repeatDelay: 0.6 }}
              />
            )}
            <text x="200" y="16" textAnchor="middle" fill={state.mode === 'naive' ? '#A89E90' : '#9A3412'} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              {state.mode === 'naive' ? 'log skipped' : '1. append log'}
            </text>

            {/* WAL Box */}
            <rect
              x="266"
              y="4"
              width="196"
              height="38"
              rx="7"
              fill={state.mode === 'naive' ? '#F2E8DA' : state.lastFlow === 'commit' ? '#E1F0E5' : '#FDECE5'}
              stroke={state.mode === 'naive' ? '#C7B9A5' : '#2D2926'}
              strokeWidth="1.5"
              strokeDasharray={state.mode === 'naive' ? '4 4' : undefined}
            />
            <text x="364" y="21" textAnchor="middle" fill={state.mode === 'naive' ? '#7D7468' : '#1D1B18'} fontSize="11.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
              WAL · Disk (Sequential)
            </text>
            <text x="364" y="34" textAnchor="middle" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              {state.mode === 'naive' ? 'Disabled in naive mode' : `${state.walDisk.length} record(s) · fsync`}
            </text>

            {/* Arrow: Client -> RAM (bottom branch) */}
            <path
              d="M 138 69 C 190 69, 200 92, 264 92"
              fill="none"
              stroke={arrowActive('mem') ? '#9A5B06' : '#7D7468'}
              strokeWidth={arrowActive('mem') ? 2.4 : 1.5}
              markerEnd="url(#wal-arrow)"
            />
            <text x="200" y="106" textAnchor="middle" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              {state.mode === 'naive' ? '1. direct write' : '2. update RAM'}
            </text>

            {/* RAM Buffer Box */}
            <rect
              x="266"
              y="72"
              width="196"
              height="40"
              rx="7"
              fill={state.crashed ? '#FDECE5' : '#FBF0D9'}
              stroke={state.crashed ? '#9A3412' : '#2D2926'}
              strokeWidth="1.5"
            />
            <text x="364" y="90" textAnchor="middle" fill={state.crashed ? '#9A3412' : '#1D1B18'} fontSize="11.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
              Buffer Pool · RAM (Volatile)
            </text>
            <text x="364" y="103" textAnchor="middle" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              {state.crashed ? 'CLEARED ON CRASH' : `${state.dirtyKeys.length} dirty key(s)`}
            </text>

            {/* Arrow: RAM -> Disk Data Pages */}
            <path
              d="M 462 92 L 552 68"
              fill="none"
              stroke={arrowActive('disk') ? '#1E563B' : '#7D7468'}
              strokeWidth={arrowActive('disk') ? 2.4 : 1.5}
              markerEnd={arrowActive('disk') ? 'url(#wal-arrow-sage)' : 'url(#wal-arrow)'}
            />
            {/* Arrow: WAL -> Disk (Recovery Replay) */}
            <path
              d="M 462 24 L 552 48"
              fill="none"
              stroke={state.lastFlow === 'redo' ? '#1E563B' : '#C7B9A5'}
              strokeWidth={state.lastFlow === 'redo' ? 2.4 : 1.2}
              strokeDasharray="4 3"
              markerEnd={state.lastFlow === 'redo' ? 'url(#wal-arrow-sage)' : 'url(#wal-arrow)'}
            />
            <text x="514" y="25" textAnchor="middle" fill="#5C554C" fontSize="9" fontFamily="IBM Plex Mono, monospace">
              replay
            </text>
            <text x="514" y="96" textAnchor="middle" fill="#5C554C" fontSize="9" fontFamily="IBM Plex Mono, monospace">
              checkpoint
            </text>

            {/* Disk Data Pages */}
            <rect x="556" y="34" width="192" height="50" rx="8" fill={isConsistent && !state.crashed ? '#E1F0E5' : '#E2EEF8'} stroke="#2D2926" strokeWidth="1.8" />
            <text x="652" y="55" textAnchor="middle" fill="#1D1B18" fontSize="12" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
              Data Pages · Disk
            </text>
            <text x="652" y="72" textAnchor="middle" fill="#5C554C" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              {Object.keys(state.dataDisk).length} row(s) persisted
            </text>
          </svg>

          {/* Three Side-by-Side Storage Panels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
            {/* WAL Panel */}
            <div className="rounded-lg border border-[#2D2926] bg-[#FBF7F1] overflow-hidden flex flex-col">
              <div className="px-3 py-2 border-b border-[#D8CBB8] bg-[#F2E8DA] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D1B18] flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-[#9A3412]" />
                  WAL Log
                </span>
                <span className="text-[10px] text-[#7D7468]" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  Disk
                </span>
              </div>
              <div className="flex-1 max-h-[230px] overflow-y-auto divide-y divide-[#E7DDD0]">
                {state.mode === 'naive' ? (
                  <div className="p-4 text-xs text-[#7D7468] text-center">
                    Disabled in naive mode. Writes go straight to RAM pages.
                  </div>
                ) : state.walDisk.length === 0 ? (
                  <div className="p-4 text-xs text-[#7D7468] text-center">
                    Log is empty. Append a write to assign LSN 1.
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {state.walDisk.map((r) => (
                      <motion.div
                        key={r.lsn}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className={`px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 ${
                          r.kind === 'COMMIT'
                            ? 'bg-[#E1F0E5]'
                            : r.kind === 'CHECKPOINT'
                              ? 'bg-[#E2EEF8]'
                              : ''
                        }`}
                        style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                      >
                        <div className="min-w-0 truncate">
                          <span className="text-[#7D7468] mr-1.5 tabular-nums">#{r.lsn}</span>
                          {r.kind === 'PUT' && (
                            <span className="text-[#1D1B18]">
                              T{r.txId} {r.key}={r.value}
                            </span>
                          )}
                          {r.kind === 'DEL' && (
                            <span className="text-[#9A3412]">
                              T{r.txId} DEL {r.key}
                            </span>
                          )}
                          {r.kind === 'COMMIT' && (
                            <span className="font-semibold text-[#1E563B]">T{r.txId} COMMIT</span>
                          )}
                          {r.kind === 'CHECKPOINT' && (
                            <span className="font-semibold text-[#1E4D7B]">CHECKPOINT</span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#7D7468] shrink-0">
                          {r.synced ? 'fsync' : 'buf'}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </div>

            {/* RAM Panel */}
            <div
              className={`rounded-lg border overflow-hidden flex flex-col ${
                state.crashed ? 'border-[#9A3412] bg-[#FDECE5]' : 'border-[#2D2926] bg-[#FBF7F1]'
              }`}
            >
              <div className="px-3 py-2 border-b border-[#D8CBB8] bg-[#F2E8DA] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D1B18]">Buffer Pool</span>
                <span className="text-[10px] text-[#7D7468]" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  Volatile RAM
                </span>
              </div>
              <div className="flex-1 max-h-[230px] overflow-y-auto">
                <KeyValueRows
                  data={state.memtable}
                  dirtyKeys={state.dirtyKeys}
                  emptyLabel="No pages cached"
                  crashed={state.crashed}
                />
              </div>
            </div>

            {/* Disk Data Pages Panel */}
            <div className="rounded-lg border border-[#2D2926] bg-[#FBF7F1] overflow-hidden flex flex-col">
              <div className="px-3 py-2 border-b border-[#D8CBB8] bg-[#F2E8DA] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1D1B18] flex items-center gap-1.5">
                  <HardDrive size={13} className="text-[#1E4D7B]" />
                  Data Pages
                </span>
                <span className="text-[10px] text-[#7D7468]" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  Disk
                </span>
              </div>
              <div className="flex-1 max-h-[230px] overflow-y-auto">
                <KeyValueRows data={state.dataDisk} emptyLabel="Empty table" />
              </div>
              {!state.crashed && !isConsistent && state.lastFlow === 'lost' && (
                <div className="px-2.5 py-2 border-t border-[#E0B09D] bg-[#FDECE5] text-[11px] text-[#7C2D12]">
                  Committed expectation diverges from disk. Missing updates were lost without a log.
                </div>
              )}
            </div>
          </div>

          {/* Recovery Replay Trace */}
          {state.recoverySteps.length > 0 && (
            <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1] p-3">
              <div className="text-xs font-semibold text-[#1D1B18] mb-2">Recovery Replay Log</div>
              <div className="space-y-1 max-h-[140px] overflow-y-auto">
                {state.recoverySteps.map((s) => (
                  <div
                    key={`${s.lsn}-${s.action}`}
                    className={`text-[11px] px-2 py-1 rounded flex items-center gap-2 ${
                      s.action === 'redo'
                        ? 'bg-[#E1F0E5] text-[#163F2B]'
                        : s.action === 'undo'
                          ? 'bg-[#FDECE5] text-[#7C2D12]'
                          : 'text-[#7D7468]'
                    }`}
                    style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                  >
                    <span className="font-semibold uppercase w-11 shrink-0">{s.action}</span>
                    <span>{s.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      }
      deck={
        <>
          <DeckSection title="Durability Mode">
            <SegmentedControl
              ariaLabel="Durability mode"
              value={state.mode}
              onChange={switchMode}
              options={[
                { value: 'wal', label: 'WAL Enabled' },
                { value: 'naive', label: 'Naive Direct' },
              ]}
            />
          </DeckSection>

          <DeckSection title="Run Transaction">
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
              <LabButton variant="primary" size="sm" onClick={() => handlePut()} disabled={state.crashed}>
                Put Record
              </LabButton>
              <LabButton
                size="sm"
                onClick={() => setState((s) => walDelete(s, keyInput))}
                disabled={state.crashed}
              >
                Delete Key
              </LabButton>
              <LabButton size="sm" onClick={handleTransferPreset} disabled={state.crashed}>
                Transfer $100
              </LabButton>
            </div>
            <div className="flex flex-wrap gap-2 pt-1 border-t border-[#E7DDD0]">
              <LabButton
                size="sm"
                onClick={() => setState((s) => walCommit(s))}
                disabled={state.crashed || state.activeTxId === null}
              >
                <ArrowRight size={13} />
                Commit Tx
              </LabButton>
              <LabButton
                size="sm"
                onClick={() => setState((s) => walCheckpoint(s))}
                disabled={state.crashed}
              >
                Checkpoint
              </LabButton>
            </div>
          </DeckSection>

          <DeckSection title="Power Failure">
            <div className="flex flex-wrap gap-2">
              <LabButton
                variant="danger"
                size="sm"
                onClick={() => setState((s) => walCrash(s))}
                disabled={state.crashed}
              >
                <Zap size={13} />
                Simulate Crash
              </LabButton>
              <LabButton
                variant="primary"
                size="sm"
                onClick={() => setState((s) => walRecover(s))}
                disabled={!state.crashed}
              >
                Recover
              </LabButton>
              <LabButton
                size="sm"
                variant="ghost"
                onClick={() => setState(createInitialWalState(state.mode))}
              >
                <RotateCcw size={13} />
                Reset
              </LabButton>
            </div>
          </DeckSection>

          <DeckSection title="Try It">
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#5C554C] leading-relaxed">
              {meta.tryIt.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ol>
          </DeckSection>

          <DeckSection title="Key Idea">
            <p className="text-xs text-[#5C554C] leading-relaxed">{meta.question}</p>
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
