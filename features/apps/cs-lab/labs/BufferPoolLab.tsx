import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { HardDrive, RotateCw } from 'lucide-react';
import {
  createBufferPoolState,
  accessPage,
  WORKLOAD_PRESETS,
  DISK_PAGES,
  type BufferPoolState,
  type EvictionPolicy,
} from '../engine/buffer-pool';
import { DB_INTERNALS_LABS } from '../data/labs';
import {
  WorkbenchLayout,
  DeckSection,
  LabButton,
  PlaybackBar,
  SegmentedControl,
  LAB_THEME,
} from '../components/LabPrimitives';

const meta = DB_INTERNALS_LABS[3];

export const BufferPoolLab: React.FC = () => {
  const [policy, setPolicy] = useState<EvictionPolicy>('clock');
  const [capacity, setCapacity] = useState(4);
  const [writeMode, setWriteMode] = useState(false);
  const [presetKey, setPresetKey] = useState('hotset');
  const [pool, setPool] = useState<BufferPoolState>(() => createBufferPoolState('clock', 4));
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const sequence = WORKLOAD_PRESETS[presetKey].sequence;
  const totalRequests = pool.hits + pool.misses;
  const hitRatio = totalRequests === 0 ? '—' : `${Math.round((pool.hits / totalRequests) * 100)}%`;

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIdx >= sequence.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const nextPage = sequence[stepIdx];
      setPool((p) => accessPage(p, nextPage, writeMode && stepIdx % 3 === 0));
      setStepIdx((i) => i + 1);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIdx, sequence, writeMode]);

  const resetPool = (nextPolicy = policy, nextCap = capacity) => {
    setPool(createBufferPoolState(nextPolicy, nextCap));
    setStepIdx(0);
    setIsPlaying(false);
  };

  const handlePolicyChange = (next: EvictionPolicy) => {
    setPolicy(next);
    resetPool(next, capacity);
  };

  const handleCapacityChange = (nextCap: number) => {
    setCapacity(nextCap);
    resetPool(policy, nextCap);
  };

  const handlePresetChange = (key: string) => {
    setPresetKey(key);
    resetPool(policy, capacity);
  };

  const handleStepForward = () => {
    if (stepIdx >= sequence.length) return;
    setIsPlaying(false);
    const nextPage = sequence[stepIdx];
    setPool((p) => accessPage(p, nextPage, writeMode && stepIdx % 3 === 0));
    setStepIdx((i) => i + 1);
  };

  const handleManualAccess = (pageId: string) => {
    setIsPlaying(false);
    setPool((p) => accessPage(p, pageId, writeMode));
  };

  const cachedPageSet = new Set(pool.frames.map((f) => f.pageId).filter(Boolean));
  const lastEvent = pool.lastEvent;

  const narrationTone = !lastEvent
    ? 'default'
    : lastEvent.outcome === 'hit'
      ? 'sage'
      : lastEvent.flushedDirty
        ? 'accent'
        : 'slate';

  // Geometry for Clock ring visualization
  const ringCx = 175;
  const ringCy = 128;
  const ringR = 82;

  return (
    <WorkbenchLayout
      metrics={[
        { label: 'Hit Ratio', value: hitRatio, tone: pool.hits > pool.misses ? 'sage' : 'default' },
        { label: 'Cache Hits', value: pool.hits, tone: 'sage' },
        { label: 'Disk Reads', value: pool.diskReads, tone: 'slate' },
        { label: 'Dirty Flushes', value: pool.dirtyFlushes, tone: pool.dirtyFlushes > 0 ? 'accent' : 'default' },
      ]}
      narration={
        lastEvent
          ? lastEvent.explanation
          : 'Click any disk page below to load it into RAM, or press Play to step through the selected workload.'
      }
      narrationTone={narrationTone}
      stage={
        <div className="flex flex-col gap-4 max-w-[820px] mx-auto">
          {/* RAM Buffer Pool Stage */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            {/* Linear Frame Slots */}
            <div className="rounded-lg border border-[#2D2926] bg-[#FBF7F1] p-3">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-[#1D1B18]">
                  RAM Frames ({policy === 'clock' ? 'Clock' : 'LRU'})
                </span>
                <span className="text-[10px] text-[#7D7468]" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  {capacity} × 4 KB
                </span>
              </div>
              <div className="space-y-2">
                {pool.frames.map((frame) => {
                  const isHand = policy === 'clock' && pool.clockHand === frame.frameId;
                  const wasJustAccessed = lastEvent?.pageId === frame.pageId;
                  const wasEvictedHere =
                    lastEvent?.outcome === 'evict' &&
                    lastEvent.scannedFrames[lastEvent.scannedFrames.length - 1] === frame.frameId;
                  return (
                    <motion.div
                      key={frame.frameId}
                      layout
                      className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs transition-colors ${
                        wasEvictedHere
                          ? 'border-[#9A3412] bg-[#FDECE5]'
                          : wasJustAccessed && lastEvent?.outcome === 'hit'
                            ? 'border-[#1E563B] bg-[#E1F0E5]'
                            : frame.pageId
                              ? 'border-[#2D2926] bg-[#FAF3E9]'
                              : 'border-dashed border-[#C7B9A5] bg-[#F2E8DA]/60'
                      }`}
                      style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] text-[#7D7468] w-6">F{frame.frameId}</span>
                        <span className="font-semibold text-[#1D1B18]">
                          {frame.pageId ?? 'empty'}
                        </span>
                        {frame.dirty && (
                          <span className="text-[10px] font-sans font-medium text-[#9A3412]">
                            dirty
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[10px] text-[#5C554C]">
                        {policy === 'clock' ? (
                          <>
                            <span className={frame.refBit ? 'font-semibold text-[#1E563B]' : ''}>
                              R={frame.refBit ? 1 : 0}
                            </span>
                            {isHand && (
                              <span className="inline-flex items-center gap-0.5 text-[#9A3412] font-sans font-semibold">
                                <RotateCw size={10} />
                                hand
                              </span>
                            )}
                          </>
                        ) : (
                          <span>
                            {frame.pageId ? `used @${frame.lastUsed}` : '—'}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Visual Clock Ring (or LRU Recency Bar Chart) */}
            <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1] p-3 flex flex-col items-center justify-center min-h-[250px]">
              {policy === 'clock' ? (
                <svg viewBox="0 0 350 256" className="w-full max-w-[320px] h-auto" aria-label="Clock eviction hand diagram">
                  <circle cx={ringCx} cy={ringCy} r={ringR} fill="none" stroke="#D8CBB8" strokeWidth="1.8" strokeDasharray="5 4" />
                  <circle cx={ringCx} cy={ringCy} r="10" fill="#1D1B18" />

                  {/* Sweeping Hand */}
                  {(() => {
                    const angle = (pool.clockHand / capacity) * Math.PI * 2 - Math.PI / 2;
                    const hx = ringCx + Math.cos(angle) * (ringR - 30);
                    const hy = ringCy + Math.sin(angle) * (ringR - 30);
                    return (
                      <motion.line
                        x1={ringCx}
                        y1={ringCy}
                        animate={{ x2: hx, y2: hy }}
                        transition={{ duration: 0.2 }}
                        stroke="#9A3412"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      />
                    );
                  })()}

                  {/* Frame Nodes around Ring */}
                  {pool.frames.map((frame) => {
                    const angle = (frame.frameId / capacity) * Math.PI * 2 - Math.PI / 2;
                    const nx = ringCx + Math.cos(angle) * ringR;
                    const ny = ringCy + Math.sin(angle) * ringR;
                    const isHand = pool.clockHand === frame.frameId;
                    return (
                      <g key={frame.frameId}>
                        <circle
                          cx={nx}
                          cy={ny}
                          r="26"
                          fill={
                            frame.dirty
                              ? '#FDECE5'
                              : frame.refBit
                                ? '#E1F0E5'
                                : frame.pageId
                                  ? '#FAF3E9'
                                  : '#F2E8DA'
                          }
                          stroke={isHand ? '#9A3412' : '#2D2926'}
                          strokeWidth={isHand ? 2.4 : 1.4}
                        />
                        <text
                          x={nx}
                          y={ny - 2}
                          textAnchor="middle"
                          fill="#1D1B18"
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {frame.pageId ?? `F${frame.frameId}`}
                        </text>
                        <text
                          x={nx}
                          y={ny + 12}
                          textAnchor="middle"
                          fill="#5C554C"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          R={frame.refBit ? 1 : 0}
                        </text>
                      </g>
                    );
                  })}
                  <text
                    x={ringCx}
                    y={244}
                    textAnchor="middle"
                    fill="#7D7468"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    Hand sweeps clockwise · clears R=1 → R=0
                  </text>
                </svg>
              ) : (
                <div className="w-full space-y-2.5">
                  <div className="text-xs font-semibold text-[#1D1B18] mb-1">
                    LRU Recency Order (top = next victim)
                  </div>
                  {[...pool.frames]
                    .sort((a, b) => a.lastUsed - b.lastUsed)
                    .map((frame, rank) => {
                      const pct = pool.tick <= 1 ? 0 : Math.min(100, (frame.lastUsed / (pool.tick - 1)) * 100);
                      return (
                        <div key={frame.frameId} className="space-y-1">
                          <div
                            className="flex justify-between text-[11px]"
                            style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                          >
                            <span className="text-[#1D1B18]">
                              {frame.pageId ?? `F${frame.frameId} (empty)`}
                              {rank === 0 && frame.pageId ? ' · victim' : ''}
                            </span>
                            <span className="text-[#7D7468] tabular-nums">
                              {frame.pageId ? `t=${frame.lastUsed}` : '—'}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#F2E8DA] overflow-hidden border border-[#E7DDD0]">
                            <div
                              className={`h-full transition-all duration-200 ${
                                rank === 0 && frame.pageId ? 'bg-[#9A3412]' : 'bg-[#1E4D7B]'
                              }`}
                              style={{ width: `${frame.pageId ? Math.max(12, pct) : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Clickable Disk Pages Grid */}
          <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#1D1B18] flex items-center gap-1.5">
                <HardDrive size={13} className="text-[#1E4D7B]" />
                Disk Storage Pages (click any page to request it)
              </span>
              <span className="text-[11px] text-[#7D7468]">
                {writeMode ? 'Mode: Write (marks dirty)' : 'Mode: Read only'}
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {DISK_PAGES.map((pid) => {
                const inRam = cachedPageSet.has(pid);
                return (
                  <button
                    key={pid}
                    onClick={() => handleManualAccess(pid)}
                    className={`py-2 px-1 rounded border text-xs font-semibold transition-all cursor-pointer active:translate-y-[1px] ${
                      inRam
                        ? 'bg-[#E1F0E5] border-[#1E563B] text-[#163F2B]'
                        : 'bg-[#FAF3E9] border-[#2D2926] text-[#1D1B18] hover:bg-[#E2EEF8]'
                    }`}
                    style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                  >
                    {pid}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Workload Sequence Strip */}
          <div className="rounded-lg border border-[#D8CBB8] bg-[#FBF7F1] p-3">
            <div className="text-xs font-semibold text-[#1D1B18] mb-2">
              Workload Queue · {WORKLOAD_PRESETS[presetKey].label}
            </div>
            <div className="flex flex-wrap gap-1">
              {sequence.map((pid, idx) => (
                <span
                  key={`${pid}-${idx}`}
                  className={`px-2 py-0.5 text-[11px] rounded border tabular-nums ${
                    idx < stepIdx
                      ? 'bg-[#E7DDD0] border-[#D8CBB8] text-[#7D7468]'
                      : idx === stepIdx
                        ? 'bg-[#9A3412] border-[#7C2D12] text-[#FBF7F1] font-semibold'
                        : 'bg-[#FAF3E9] border-[#D8CBB8] text-[#1D1B18]'
                  }`}
                  style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                >
                  {pid}
                </span>
              ))}
            </div>
          </div>
        </div>
      }
      footer={
        <PlaybackBar
          stepIndex={Math.max(0, stepIdx - 1)}
          totalSteps={sequence.length}
          isPlaying={isPlaying}
          onPlayToggle={() => {
            if (stepIdx >= sequence.length) resetPool();
            setIsPlaying((p) => !p);
          }}
          onStepBack={() => resetPool()}
          onStepForward={handleStepForward}
          onReset={() => resetPool()}
          label={`Hit Ratio ${hitRatio}`}
        />
      }
      deck={
        <>
          <DeckSection title="Eviction Policy">
            <SegmentedControl
              ariaLabel="Eviction policy"
              value={policy}
              onChange={handlePolicyChange}
              options={[
                { value: 'clock', label: 'Clock (2nd Chance)' },
                { value: 'lru', label: 'LRU' },
              ]}
            />
          </DeckSection>

          <DeckSection title="Workload Preset">
            <div className="flex flex-col gap-1.5">
              {Object.entries(WORKLOAD_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  onClick={() => handlePresetChange(key)}
                  className={`px-3 py-2 rounded border text-left text-xs font-medium transition-colors cursor-pointer ${
                    presetKey === key
                      ? 'bg-[#FDECE5] border-[#9A3412] text-[#7C2D12]'
                      : 'bg-[#FAF3E9] border-[#D8CBB8] text-[#1D1B18] hover:bg-[#F2E8DA]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </DeckSection>

          <DeckSection title="Frame Count & Access Type">
            <label className="text-xs text-[#1D1B18] flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span>RAM Pool Frames</span>
                <span className="tabular-nums font-semibold" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  {capacity} frames
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={6}
                value={capacity}
                onChange={(e) => handleCapacityChange(Number(e.target.value))}
                className="accent-[#9A3412] cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs text-[#1D1B18] cursor-pointer">
              <span>Write Access (marks page dirty)</span>
              <input
                type="checkbox"
                checked={writeMode}
                onChange={(e) => setWriteMode(e.target.checked)}
                className="accent-[#9A3412] w-4 h-4 cursor-pointer"
              />
            </label>
          </DeckSection>

          <DeckSection title="Recent Events">
            {pool.history.length === 0 ? (
              <p className="text-xs text-[#7D7468]">No page accesses yet.</p>
            ) : (
              <div className="space-y-1 max-h-[160px] overflow-y-auto">
                {pool.history.slice(0, 6).map((ev) => (
                  <div
                    key={ev.step}
                    className={`text-[10.5px] px-2 py-1 rounded ${
                      ev.outcome === 'hit'
                        ? 'bg-[#E1F0E5] text-[#163F2B]'
                        : ev.outcome === 'evict'
                          ? 'bg-[#FDECE5] text-[#7C2D12]'
                          : 'bg-[#E2EEF8] text-[#163A5E]'
                    }`}
                    style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                  >
                    #{ev.step} {ev.pageId} → {ev.outcome === 'hit' ? 'HIT' : ev.outcome === 'evict' ? `EVICT ${ev.evictedPage}` : 'LOAD'}
                  </div>
                ))}
              </div>
            )}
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
