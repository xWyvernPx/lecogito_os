import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Sparkles } from 'lucide-react';
import {
  buildBTreeFromKeys,
  insertKeyWithTrace,
  searchKeyWithTrace,
  computeBTreeMeta,
  getAllKeys,
  type BTreeNode,
  type BTreeStep,
} from '../engine/btree';
import { DB_INTERNALS_LABS } from '../data/labs';
import {
  WorkbenchLayout,
  DeckSection,
  LabButton,
  PlaybackBar,
  SegmentedControl,
  LAB_THEME,
} from '../components/LabPrimitives';

const meta = DB_INTERNALS_LABS[1];
const DEMO_KEYS = [10, 20, 5, 6, 12, 30, 7, 17, 25, 42, 3, 15];

interface PositionedNode {
  node: BTreeNode;
  x: number;
  y: number;
  width: number;
  depth: number;
  parentX?: number;
  parentY?: number;
  childIdx?: number;
}

const NODE_H = 44;
const LEVEL_GAP = 88;
const KEY_SLOT_W = 36;
const NODE_PAD = 14;
const SIBLING_GAP = 16;

function layoutTree(root: BTreeNode): { nodes: PositionedNode[]; width: number; height: number } {
  const widths = new Map<string, number>();

  const measure = (node: BTreeNode): number => {
    const ownW = Math.max(58, node.keys.length * KEY_SLOT_W + NODE_PAD * 2);
    if (node.isLeaf || node.children.length === 0) {
      widths.set(node.id, ownW);
      return ownW;
    }
    const childrenW =
      node.children.reduce((acc, ch) => acc + measure(ch), 0) +
      SIBLING_GAP * (node.children.length - 1);
    const total = Math.max(ownW, childrenW);
    widths.set(node.id, total);
    return total;
  };

  const totalW = measure(root);
  const placed: PositionedNode[] = [];
  let maxDepth = 0;

  const assign = (
    node: BTreeNode,
    left: number,
    depth: number,
    parentX?: number,
    parentY?: number,
    childIdx?: number
  ) => {
    if (depth > maxDepth) maxDepth = depth;
    const subtreeW = widths.get(node.id) ?? 60;
    const ownW = Math.max(58, node.keys.length * KEY_SLOT_W + NODE_PAD * 2);
    const cx = left + subtreeW / 2;
    const y = 30 + depth * LEVEL_GAP;

    placed.push({ node, x: cx, y, width: ownW, depth, parentX, parentY, childIdx });

    if (!node.isLeaf && node.children.length > 0) {
      const childrenTotalW =
        node.children.reduce((acc, ch) => acc + (widths.get(ch.id) ?? 60), 0) +
        SIBLING_GAP * (node.children.length - 1);
      let cursor = cx - childrenTotalW / 2;
      node.children.forEach((child, idx) => {
        const cw = widths.get(child.id) ?? 60;
        assign(child, cursor, depth + 1, cx, y + NODE_H, idx);
        cursor += cw + SIBLING_GAP;
      });
    }
  };

  assign(root, 24, 0);
  return {
    nodes: placed,
    width: Math.max(540, totalW + 48),
    height: Math.max(260, (maxDepth + 1) * LEVEL_GAP + 44),
  };
}

export const BTreeLab: React.FC = () => {
  const [maxKeys, setMaxKeys] = useState<number>(3);
  const [root, setRoot] = useState<BTreeNode>(() => buildBTreeFromKeys(DEMO_KEYS.slice(0, 7), 3));
  const [keyInput, setKeyInput] = useState('18');
  const [trace, setTrace] = useState<BTreeStep[]>([]);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedPageId, setSelectedPageId] = useState<number | null>(null);

  const activeStep = trace.length > 0 ? trace[Math.min(stepIdx, trace.length - 1)] : null;
  const displayTree = activeStep ? activeStep.tree : root;

  const treeMeta = useMemo(() => computeBTreeMeta(displayTree), [displayTree]);
  const layout = useMemo(() => layoutTree(displayTree), [displayTree]);
  const allKeys = useMemo(() => getAllKeys(root), [root]);

  const selectedNode = useMemo(() => {
    if (selectedPageId === null) return layout.nodes[0]?.node ?? null;
    return layout.nodes.find((p) => p.node.pageId === selectedPageId)?.node ?? null;
  }, [layout.nodes, selectedPageId]);

  useEffect(() => {
    if (!isPlaying || trace.length === 0) return;
    if (stepIdx >= trace.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx((i) => Math.min(trace.length - 1, i + 1));
    }, 680);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIdx, trace.length]);

  const handleOrderChange = (val: string) => {
    const nextOrder = Number(val);
    setMaxKeys(nextOrder);
    const nextRoot = buildBTreeFromKeys(allKeys.length > 0 ? allKeys : DEMO_KEYS.slice(0, 7), nextOrder);
    setRoot(nextRoot);
    setTrace([]);
    setStepIdx(0);
    setIsPlaying(false);
  };

  const handleInsert = (explicitKey?: number) => {
    const num = explicitKey ?? parseInt(keyInput, 10);
    if (Number.isNaN(num)) return;
    const { root: nextRoot, steps } = insertKeyWithTrace(root, num, maxKeys);
    setRoot(nextRoot);
    setTrace(steps);
    setStepIdx(0);
    setIsPlaying(steps.length > 1);
    const nextSuggested = num + 7 > 99 ? (num * 3) % 89 + 1 : num + 7;
    if (explicitKey === undefined) setKeyInput(String(nextSuggested));
  };

  const handleSearch = () => {
    const num = parseInt(keyInput, 10);
    if (Number.isNaN(num)) return;
    const steps = searchKeyWithTrace(root, num);
    setTrace(steps);
    setStepIdx(0);
    setIsPlaying(steps.length > 1);
  };

  const handleInsertRandom = () => {
    let candidate = Math.floor(Math.random() * 95) + 1;
    let tries = 0;
    while (allKeys.includes(candidate) && tries < 40) {
      candidate = Math.floor(Math.random() * 95) + 1;
      tries += 1;
    }
    handleInsert(candidate);
  };

  const handleLoadDemo = () => {
    setRoot(buildBTreeFromKeys(DEMO_KEYS, maxKeys));
    setTrace([]);
    setStepIdx(0);
    setIsPlaying(false);
  };

  const handleReset = () => {
    setRoot(buildBTreeFromKeys([10, 20, 30], maxKeys));
    setTrace([]);
    setStepIdx(0);
    setIsPlaying(false);
  };

  const narrationTone = activeStep?.splitNodeId
    ? 'accent'
    : activeStep?.found === true
      ? 'sage'
      : activeStep?.found === false
        ? 'amber'
        : activeStep
          ? 'slate'
          : 'default';

  const scanCost = Math.max(1, Math.ceil(treeMeta.totalKeys / maxKeys));

  return (
    <WorkbenchLayout
      metrics={[
        { label: 'Total Keys', value: treeMeta.totalKeys },
        { label: 'Tree Height', value: `${treeMeta.height} lvl`, tone: 'slate' },
        { label: 'Pages Allocated', value: treeMeta.pageCount },
        {
          label: 'Last Read Cost',
          value: activeStep ? `${activeStep.pageReads} vs ${scanCost}` : '—',
          tone: activeStep?.found === true ? 'sage' : 'default',
        },
      ]}
      narration={
        activeStep ? (
          <div>
            <span className="font-semibold mr-2">{activeStep.label}</span>
            <span className="text-[#5C554C]">{activeStep.detail}</span>
          </div>
        ) : (
          'Insert keys to watch leaf pages split and promote median keys upward, or search for any key to count disk page reads.'
        )
      }
      narrationTone={narrationTone}
      stage={
        <div className="flex flex-col gap-3 items-center">
          <div className="w-full overflow-x-auto flex justify-center">
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="max-w-none select-none"
              aria-label="Interactive B-Tree diagram"
            >
              {/* Edges */}
              {layout.nodes.map((p) => {
                if (p.parentX === undefined || p.parentY === undefined) return null;
                const isActive = activeStep?.activeNodeIds.includes(p.node.id);
                return (
                  <line
                    key={`edge-${p.node.id}`}
                    x1={p.parentX}
                    y1={p.parentY}
                    x2={p.x}
                    y2={p.y}
                    stroke={isActive ? '#9A3412' : '#9C9080'}
                    strokeWidth={isActive ? 2.2 : 1.4}
                  />
                );
              })}

              {/* Nodes */}
              {layout.nodes.map((p) => {
                const isActive = activeStep?.activeNodeIds.includes(p.node.id);
                const isSplit = activeStep?.splitNodeId === p.node.id;
                const isSelected = selectedNode?.pageId === p.node.pageId;
                const left = p.x - p.width / 2;

                const fill = isSplit
                  ? '#FDECE5'
                  : isActive && activeStep?.found === true
                    ? '#E1F0E5'
                    : isActive
                      ? '#E2EEF8'
                      : '#FBF7F1';
                const stroke = isSplit
                  ? '#9A3412'
                  : isSelected
                    ? '#1D1B18'
                    : isActive
                      ? '#1E4D7B'
                      : '#5C554C';

                return (
                  <motion.g
                    key={p.node.id}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.18 }}
                    onClick={() => setSelectedPageId(p.node.pageId)}
                    style={{ cursor: 'pointer' }}
                  >
                    {/* Page ID label */}
                    <text
                      x={left + 4}
                      y={p.y - 6}
                      fill="#7D7468"
                      fontSize="9.5"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      P{p.node.pageId} · {p.node.isLeaf ? 'leaf' : 'internal'}
                    </text>

                    {/* Node box */}
                    <rect
                      x={left}
                      y={p.y}
                      width={p.width}
                      height={NODE_H}
                      rx="6"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected || isActive || isSplit ? 2.2 : 1.4}
                    />

                    {/* Key slots */}
                    {p.node.keys.length === 0 ? (
                      <text
                        x={p.x}
                        y={p.y + 26}
                        textAnchor="middle"
                        fill="#7D7468"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        empty
                      </text>
                    ) : (
                      p.node.keys.map((k, idx) => {
                        const slotLeft = left + NODE_PAD + idx * KEY_SLOT_W;
                        const isHighlight = activeStep?.highlightKey === k && isActive;
                        return (
                          <g key={k}>
                            {idx > 0 && (
                              <line
                                x1={slotLeft}
                                y1={p.y + 6}
                                x2={slotLeft}
                                y2={p.y + NODE_H - 6}
                                stroke="#D8CBB8"
                                strokeWidth="1"
                              />
                            )}
                            {isHighlight && (
                              <rect
                                x={slotLeft + 3}
                                y={p.y + 7}
                                width={KEY_SLOT_W - 6}
                                height={NODE_H - 14}
                                rx="4"
                                fill={activeStep?.found ? '#1E563B' : '#9A3412'}
                              />
                            )}
                            <text
                              x={slotLeft + KEY_SLOT_W / 2}
                              y={p.y + 27}
                              textAnchor="middle"
                              fill={isHighlight ? '#FBF7F1' : '#1D1B18'}
                              fontSize="13"
                              fontWeight="600"
                              fontFamily="IBM Plex Mono, monospace"
                            >
                              {k}
                            </text>
                          </g>
                        );
                      })
                    )}
                  </motion.g>
                );
              })}
            </svg>
          </div>

          {/* Clickable Legend / Quick Hint */}
          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#5C554C]">
            <span>Max keys per page: {maxKeys}</span>
            <span aria-hidden="true">·</span>
            <span>Click any node to inspect its 4 KB page</span>
            <span aria-hidden="true">·</span>
            <span>Full scan cost: ~{scanCost} pages</span>
          </div>
        </div>
      }
      footer={
        <PlaybackBar
          stepIndex={stepIdx}
          totalSteps={trace.length}
          isPlaying={isPlaying}
          onPlayToggle={() => {
            if (stepIdx >= trace.length - 1) setStepIdx(0);
            setIsPlaying((p) => !p);
          }}
          onStepBack={() => {
            setIsPlaying(false);
            setStepIdx((i) => Math.max(0, i - 1));
          }}
          onStepForward={() => {
            setIsPlaying(false);
            setStepIdx((i) => Math.min(trace.length - 1, i + 1));
          }}
          onReset={handleReset}
          label={activeStep ? `Reads: ${activeStep.pageReads}` : `${treeMeta.pageCount} pages`}
        />
      }
      deck={
        <>
          <DeckSection title="Insert or Search Key">
            <div className="flex gap-2">
              <input
                type="number"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleInsert()}
                aria-label="Integer key"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-[#D8CBB8] bg-[#FAF3E9] text-[#1D1B18] outline-none focus:border-[#2D2926] tabular-nums"
                style={{ fontFamily: '"IBM Plex Mono", monospace' }}
              />
              <LabButton variant="primary" size="sm" onClick={() => handleInsert()}>
                <Plus size={13} />
                Insert
              </LabButton>
              <LabButton size="sm" onClick={handleSearch}>
                <Search size={13} />
                Search
              </LabButton>
            </div>
            <div className="flex flex-wrap gap-2">
              <LabButton size="sm" onClick={handleInsertRandom}>
                Insert Random
              </LabButton>
              <LabButton size="sm" onClick={handleLoadDemo}>
                <Sparkles size={13} />
                Load 12 Keys
              </LabButton>
            </div>
          </DeckSection>

          <DeckSection title="Max Keys per Page (Order)">
            <SegmentedControl
              ariaLabel="Max keys per page"
              value={String(maxKeys)}
              onChange={handleOrderChange}
              options={[
                { value: '3', label: '3 keys' },
                { value: '4', label: '4 keys' },
                { value: '5', label: '5 keys' },
              ]}
            />
            <p className="text-[11px] text-[#7D7468] leading-relaxed">
              Real engines pack hundreds of keys per 4–16 KB page. Lower values let you watch page splits right away.
            </p>
          </DeckSection>

          {selectedNode && (
            <DeckSection title={`Page Inspector · P${selectedNode.pageId}`}>
              <div
                className="rounded border border-[#D8CBB8] bg-[#FAF3E9] divide-y divide-[#E7DDD0] text-xs"
                style={{ fontFamily: '"IBM Plex Mono", monospace' }}
              >
                <div className="flex justify-between px-2.5 py-1.5">
                  <span className="text-[#7D7468]">Page Type</span>
                  <span className="text-[#1D1B18]">{selectedNode.isLeaf ? 'Leaf' : 'Internal'}</span>
                </div>
                <div className="flex justify-between px-2.5 py-1.5">
                  <span className="text-[#7D7468]">Occupancy</span>
                  <span className="text-[#1D1B18] tabular-nums">
                    {selectedNode.keys.length} / {maxKeys} slots
                  </span>
                </div>
                <div className="flex justify-between px-2.5 py-1.5">
                  <span className="text-[#7D7468]">Key Range</span>
                  <span className="text-[#1D1B18] tabular-nums">
                    {selectedNode.keys.length > 0
                      ? `${selectedNode.keys[0]} .. ${selectedNode.keys[selectedNode.keys.length - 1]}`
                      : 'Empty'}
                  </span>
                </div>
                <div className="flex justify-between px-2.5 py-1.5">
                  <span className="text-[#7D7468]">Child Pages</span>
                  <span className="text-[#1D1B18] tabular-nums">
                    {selectedNode.children.length > 0
                      ? selectedNode.children.map((c) => `P${c.pageId}`).join(', ')
                      : 'None'}
                  </span>
                </div>
              </div>
            </DeckSection>
          )}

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
