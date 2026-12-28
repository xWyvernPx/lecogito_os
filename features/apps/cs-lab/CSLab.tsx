import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DB_INTERNALS_LABS, SUBJECT_ROADMAP, type LabId } from './data/labs';
import { LabButton, LAB_THEME } from './components/LabPrimitives';
import { WriteAheadLogLab } from './labs/WriteAheadLogLab';
import { BTreeLab } from './labs/BTreeLab';
import { LSMTreeLab } from './labs/LSMTreeLab';
import { BufferPoolLab } from './labs/BufferPoolLab';

const LAB_ORDER: Exclude<LabId, 'overview'>[] = ['wal', 'btree', 'lsm', 'buffer'];

const ArchitectureSchematic: React.FC<{ onSelectLab: (id: LabId) => void }> = ({
  onSelectLab,
}) => (
  <svg
    viewBox="0 0 620 228"
    className="w-full h-auto"
    aria-label="Interactive Database Internals storage engine map"
  >
    <defs>
      <marker id="cs-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#5C554C" />
      </marker>
    </defs>

    {/* Connecting Lines */}
    <path d="M 116 114 L 164 62" fill="none" stroke="#9C9080" strokeWidth="1.5" markerEnd="url(#cs-arr)" />
    <path d="M 116 114 L 164 166" fill="none" stroke="#9C9080" strokeWidth="1.5" markerEnd="url(#cs-arr)" />
    <path d="M 332 62 L 392 62" fill="none" stroke="#9C9080" strokeWidth="1.5" markerEnd="url(#cs-arr)" />
    <path d="M 332 166 L 392 166" fill="none" stroke="#9C9080" strokeWidth="1.5" markerEnd="url(#cs-arr)" />
    <path d="M 248 96 L 248 132" fill="none" stroke="#C7B9A5" strokeWidth="1.3" strokeDasharray="4 3" markerEnd="url(#cs-arr)" />

    {/* Query / Write Entry */}
    <rect x="14" y="84" width="102" height="60" rx="8" fill="#FBF7F1" stroke="#2D2926" strokeWidth="1.7" />
    <text x="65" y="109" textAnchor="middle" fill="#1D1B18" fontSize="11.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
      Query / Write
    </text>
    <text x="65" y="126" textAnchor="middle" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
      PUT · GET · DEL
    </text>

    {/* Lab 01: WAL */}
    <g onClick={() => onSelectLab('wal')} style={{ cursor: 'pointer' }}>
      <rect x="168" y="28" width="164" height="66" rx="8" fill="#FDECE5" stroke="#9A3412" strokeWidth="1.8" />
      <text x="182" y="48" fill="#9A3412" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
        01 · Durability
      </text>
      <text x="182" y="66" fill="#1D1B18" fontSize="13" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
        Write-Ahead Log
      </text>
      <text x="182" y="82" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        append · fsync · replay
      </text>
    </g>

    {/* Lab 04: Buffer Pool */}
    <g onClick={() => onSelectLab('buffer')} style={{ cursor: 'pointer' }}>
      <rect x="168" y="134" width="164" height="66" rx="8" fill="#FBF0D9" stroke="#2D2926" strokeWidth="1.6" />
      <text x="182" y="154" fill="#9A5B06" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
        04 · Memory Cache
      </text>
      <text x="182" y="172" fill="#1D1B18" fontSize="13" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
        Buffer Pool
      </text>
      <text x="182" y="188" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        LRU · Clock · dirty flush
      </text>
    </g>

    {/* Lab 02: B-Tree */}
    <g onClick={() => onSelectLab('btree')} style={{ cursor: 'pointer' }}>
      <rect x="396" y="28" width="206" height="66" rx="8" fill="#E2EEF8" stroke="#1E4D7B" strokeWidth="1.6" />
      <text x="410" y="48" fill="#1E4D7B" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
        02 · Read-Optimized Index
      </text>
      <text x="410" y="66" fill="#1D1B18" fontSize="13" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
        B-Tree Pages
      </text>
      <text x="410" y="82" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        sorted · split · O(log n)
      </text>
    </g>

    {/* Lab 03: LSM-Tree */}
    <g onClick={() => onSelectLab('lsm')} style={{ cursor: 'pointer' }}>
      <rect x="396" y="134" width="206" height="66" rx="8" fill="#E1F0E5" stroke="#1E563B" strokeWidth="1.6" />
      <text x="410" y="154" fill="#1E563B" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
        03 · Write-Optimized Engine
      </text>
      <text x="410" y="172" fill="#1D1B18" fontSize="13" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
        LSM-Tree &amp; SSTables
      </text>
      <text x="410" y="188" fill="#5C554C" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
        memtable · bloom · compact
      </text>
    </g>
  </svg>
);

export const CSLab: React.FC = () => {
  const [activeLab, setActiveLab] = useState<LabId>('overview');

  const currentIdx = activeLab === 'overview' ? -1 : LAB_ORDER.indexOf(activeLab);
  const nextLabId: Exclude<LabId, 'overview'> =
    currentIdx === -1 || currentIdx >= LAB_ORDER.length - 1 ? 'wal' : LAB_ORDER[currentIdx + 1];
  const nextLabMeta = DB_INTERNALS_LABS.find((l) => l.id === nextLabId)!;

  return (
    <div
      className="cs-lab-root w-full h-full flex flex-col overflow-hidden text-[#1D1B18]"
      style={{
        backgroundColor: LAB_THEME.canvas,
        fontFamily: '"DM Sans", sans-serif',
      }}
    >
      {/* Clean 3-Zone Top Bar */}
      <header className="flex items-center justify-between gap-6 px-5 h-12 shrink-0 border-b border-[#D8CBB8] bg-[#FBF7F1] overflow-x-auto">
        <button
          onClick={() => setActiveLab('overview')}
          className="text-base font-bold tracking-tight text-[#1D1B18] whitespace-nowrap shrink-0 cursor-pointer"
          style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
        >
          CS Lab
        </button>

        <nav className="flex items-center gap-5 text-xs font-medium shrink-0" aria-label="Database Internals labs">
          <button
            onClick={() => setActiveLab('overview')}
            className={`py-1 whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
              activeLab === 'overview'
                ? 'border-[#9A3412] text-[#1D1B18]'
                : 'border-transparent text-[#5C554C] hover:text-[#1D1B18]'
            }`}
          >
            Overview
          </button>
          {DB_INTERNALS_LABS.map((lab) => {
            const isActive = activeLab === lab.id;
            return (
              <button
                key={lab.id}
                onClick={() => setActiveLab(lab.id)}
                className={`py-1 whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#9A3412] text-[#1D1B18]'
                    : 'border-transparent text-[#5C554C] hover:text-[#1D1B18]'
                }`}
              >
                {lab.shortTitle}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 hidden sm:block">
          <LabButton
            variant="primary"
            size="sm"
            onClick={() => setActiveLab(activeLab === 'overview' ? 'wal' : nextLabId)}
          >
            {activeLab === 'overview' ? 'Start Lab 01' : `Next: ${nextLabMeta.shortTitle}`}
            <ArrowRight size={13} />
          </LabButton>
        </div>
      </header>

      {/* Main Content */}
      {activeLab === 'overview' && (
        <div
          className="flex-1 overflow-y-auto"
          style={{
            backgroundColor: LAB_THEME.canvas,
            backgroundImage: 'radial-gradient(#D5C7B3 0.9px, transparent 0.9px)',
            backgroundSize: '20px 20px',
          }}
        >
          <div className="max-w-[1060px] mx-auto px-6 py-8 flex flex-col gap-10">
            {/* Hero Two-Column Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="text-xs text-[#7D7468]" style={{ fontFamily: '"IBM Plex Mono", monospace' }}>
                  Database Internals · 4 interactive labs · Runs in browser
                </div>
                <h1
                  className="text-3xl sm:text-4xl font-bold leading-[1.12] tracking-tight text-[#1D1B18]"
                  style={{ fontFamily: '"Bricolage Grotesque", sans-serif', textWrap: 'balance' }}
                >
                  Learn database internals by running the machine.
                </h1>
                <p className="text-sm text-[#5C554C] leading-relaxed">
                  Interactive sandboxes for learning a subject from scratch, by doing it: append to the log, split the page, compact the run, and watch what happens when the power cuts out.
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <LabButton variant="primary" onClick={() => setActiveLab('wal')}>
                    Start with WAL &amp; Recovery
                    <ArrowRight size={14} />
                  </LabButton>
                  <LabButton variant="ghost" onClick={() => setActiveLab('btree')}>
                    Jump to B-Trees
                  </LabButton>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-[#2D2926] bg-[#FBF7F1] p-4 shadow-[4px_4px_0_0_#1D1B18]">
                <ArchitectureSchematic onSelectLab={setActiveLab} />
                <div className="mt-1 pt-2 border-t border-[#E7DDD0] flex items-center justify-between text-[11px] text-[#7D7468]">
                  <span>Click any component in the diagram to launch its lab</span>
                  <span style={{ fontFamily: '"IBM Plex Mono", monospace' }}>Interactive map</span>
                </div>
              </div>
            </div>

            {/* 4 Interactive Labs Grid */}
            <section className="flex flex-col gap-4">
              <h2
                className="text-lg font-bold text-[#1D1B18]"
                style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
              >
                Database Internals Curriculum
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {DB_INTERNALS_LABS.map((lab) => (
                  <button
                    key={lab.id}
                    onClick={() => setActiveLab(lab.id)}
                    className="group text-left p-5 rounded-xl border border-[#2D2926] bg-[#FBF7F1] hover:bg-[#FFFDF9] hover:-translate-y-0.5 transition-all duration-150 shadow-[3px_3px_0_0_#D8CBB8] hover:shadow-[4px_4px_0_0_#1D1B18] flex flex-col gap-2 cursor-pointer"
                  >
                    <div
                      className="text-xs text-[#7D7468] tabular-nums"
                      style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                    >
                      {lab.number}. Database Internals · {lab.duration}
                    </div>
                    <div
                      className="text-lg font-bold text-[#1D1B18] flex items-center justify-between gap-2"
                      style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
                    >
                      <span>{lab.title}</span>
                      <ArrowRight
                        size={16}
                        className="text-[#9A3412] transition-transform duration-150 group-hover:translate-x-1 shrink-0"
                      />
                    </div>
                    <p className="text-xs font-medium text-[#1D1B18]/85 leading-relaxed">
                      {lab.question}
                    </p>
                    <p className="text-xs text-[#5C554C] leading-relaxed">{lab.summary}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* Future Subjects Roadmap */}
            <section className="pt-6 border-t border-[#D8CBB8]">
              <h2
                className="text-sm font-semibold text-[#5C554C] mb-4"
                style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
              >
                Upcoming CS Lab Tracks
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {SUBJECT_ROADMAP.map((subject) => (
                  <div key={subject.title} className="flex flex-col gap-1">
                    <div
                      className={`text-[11px] ${subject.active ? 'text-[#9A3412] font-semibold' : 'text-[#7D7468]'}`}
                      style={{ fontFamily: '"IBM Plex Mono", monospace' }}
                    >
                      {subject.status}
                    </div>
                    <div
                      className="text-sm font-semibold text-[#1D1B18]"
                      style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
                    >
                      {subject.title}
                    </div>
                    <p className="text-xs text-[#5C554C] leading-relaxed">{subject.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeLab === 'wal' && <WriteAheadLogLab />}
      {activeLab === 'btree' && <BTreeLab />}
      {activeLab === 'lsm' && <LSMTreeLab />}
      {activeLab === 'buffer' && <BufferPoolLab />}
    </div>
  );
};
