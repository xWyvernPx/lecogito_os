import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import {
    ArrowUpDown,
    ArrowUpRight,
    ArrowRight,
    ArrowLeft,
    Camera,
    Film,
    MapPin,
    Play,
    Plus,
    Search,
    X,
} from 'lucide-react';
import {
    isVideoEvidence,
    type Connection,
    type EvidenceImage,
    type NodeData,
} from '@/features/timeline/types';
import { BlogContentFacade } from '@/features/apps/blog/blog-content-facade';
import { RetroButton } from '@/components/ui/retro-ui';
import {
    buildNodeConnectionsMap,
    groupNodesByYear,
    type ChronicleSortOrder,
} from '../utils/chronicle';

type StatusFilter = 'ALL' | NodeData['status'];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'All' },
    { value: 'ONGOING', label: 'Ongoing' },
    { value: 'DECLASSIFIED', label: 'Declassified' },
    { value: 'CLASSIFIED', label: 'Classified' },
    { value: 'SOLVED', label: 'Solved' },
];

const STATUS_STAMP_STYLES: Record<NodeData['status'], string> = {
    DECLASSIFIED: 'border-emerald-800/80 text-emerald-900 bg-emerald-50/70',
    CLASSIFIED: 'border-red-800/85 text-red-800 bg-red-50/70',
    ONGOING: 'border-amber-800/85 text-amber-900 bg-amber-50/80',
    SOLVED: 'border-stone-700 text-stone-800 bg-stone-100/80',
};

interface PolaroidPreviewProps {
    evidence: EvidenceImage;
    extraCount: number;
    accentColor: string;
}

const PolaroidPreview: React.FC<PolaroidPreviewProps> = ({
    evidence,
    extraCount,
    accentColor,
}) => {
    const [imgFailed, setImgFailed] = useState(false);
    const isVideo = isVideoEvidence(evidence);

    return (
        <div className="relative shrink-0 w-full sm:w-44 md:w-48 bg-white p-2 pb-5 border border-stone-300 shadow-[3px_3px_10px_rgba(28,25,23,0.16)] sm:rotate-[1.2deg] group-hover:rotate-0 transition-transform duration-200">
            {/* Archival tape strip */}
            <div
                aria-hidden="true"
                className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#e8dfcc]/80 border-x border-stone-400/40 -rotate-2 pointer-events-none"
            />
            <div className="aspect-[4/3] w-full bg-stone-100 border border-stone-200 overflow-hidden relative">
                {isVideo ? (
                    <>
                        <video
                            src={evidence.url}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                            <div className="w-9 h-9 bg-os-accent text-white border-2 border-stone-900 shadow-retro-sm flex items-center justify-center">
                                <Play size={14} fill="currentColor" className="ml-0.5" />
                            </div>
                        </div>
                        <span className="absolute top-1.5 left-1.5 bg-stone-900/90 text-amber-300 text-[9px] font-mono font-bold px-1.5 py-0.5 flex items-center gap-1 border border-stone-700">
                            <Film size={9} /> VIDEO
                        </span>
                    </>
                ) : !imgFailed && evidence.url ? (
                    <img
                        src={evidence.url}
                        alt={evidence.caption || 'Evidence preview'}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover sepia-[12%] group-hover:sepia-0 transition-all duration-200"
                    />
                ) : (
                    <div
                        className="w-full h-full flex flex-col items-center justify-center p-3 text-center"
                        style={{
                            background: `linear-gradient(135deg, #efe8da 0%, ${accentColor}22 100%)`,
                        }}
                    >
                        <Camera size={20} className="text-stone-500 mb-1" />
                        <span className="font-mono text-[10px] text-stone-600 leading-tight line-clamp-2">
                            {evidence.caption || 'Archival Plate'}
                        </span>
                    </div>
                )}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 px-0.5">
                <p className="font-mono text-[10px] text-stone-600 truncate">
                    {evidence.caption || 'Evidence Exhibit'}
                </p>
                {extraCount > 0 && (
                    <span className="font-mono text-[10px] font-bold text-stone-500 tabular-nums shrink-0">
                        +{extraCount}
                    </span>
                )}
            </div>
        </div>
    );
};

interface ChronicleViewProps {
    visibleNodes: NodeData[];
    allNodes: NodeData[];
    connections: Connection[];
    selectedYear: string;
    onSelectYear: (year: string) => void;
    setActiveNodeId: (id: number) => void;
    onAddEvidence: () => void;
}

export const ChronicleView: React.FC<ChronicleViewProps> = ({
    visibleNodes,
    allNodes,
    connections,
    selectedYear,
    onSelectYear,
    setActiveNodeId,
    onAddEvidence,
}) => {
    const [sortOrder, setSortOrder] = useState<ChronicleSortOrder>('asc');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeYearSection, setActiveYearSection] = useState<string | null>(null);
    const [scrollProgress, setScrollProgress] = useState(0);
    const [highlightedNodeId, setHighlightedNodeId] = useState<number | null>(null);

    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const yearSectionRefs = useRef<Map<string, HTMLElement>>(new Map());
    const cardRefs = useRef<Map<number, HTMLElement>>(new Map());
    const highlightTimerRef = useRef<number | null>(null);

    const connectionMap = useMemo(
        () => buildNodeConnectionsMap(allNodes, connections),
        [allNodes, connections],
    );

    const excerptById = useMemo(() => {
        const map = new Map<number, string>();
        for (const node of allNodes) {
            const contentType = BlogContentFacade.detectContentType(node.description);
            map.set(
                node.id,
                BlogContentFacade.toExcerpt(node.description, contentType, 220),
            );
        }
        return map;
    }, [allNodes]);

    const filteredNodes = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return visibleNodes.filter(node => {
            if (statusFilter !== 'ALL' && node.status !== statusFilter) {
                return false;
            }
            if (!q) return true;
            const excerpt = excerptById.get(node.id) ?? '';
            return (
                node.title.toLowerCase().includes(q) ||
                node.location.toLowerCase().includes(q) ||
                node.note.toLowerCase().includes(q) ||
                node.fullDate.toLowerCase().includes(q) ||
                node.year.toLowerCase().includes(q) ||
                excerpt.toLowerCase().includes(q)
            );
        });
    }, [visibleNodes, statusFilter, searchQuery, excerptById]);

    const yearGroups = useMemo(
        () => groupNodesByYear(filteredNodes, sortOrder),
        [filteredNodes, sortOrder],
    );

    const totalEvidenceCount = useMemo(
        () => filteredNodes.reduce((sum, n) => sum + (n.images?.length ?? 0), 0),
        [filteredNodes],
    );

    // Sync activeYearSection when year groups change
    useEffect(() => {
        if (yearGroups.length === 0) {
            setActiveYearSection(null);
            return;
        }
        setActiveYearSection(prev =>
            prev && yearGroups.some(g => g.year === prev) ? prev : yearGroups[0].year,
        );
    }, [yearGroups]);

    // Clean up highlight timeout on unmount
    useEffect(() => {
        return () => {
            if (highlightTimerRef.current !== null) {
                window.clearTimeout(highlightTimerRef.current);
            }
        };
    }, []);

    const handleScroll = useCallback(() => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const maxScroll = el.scrollHeight - el.clientHeight;
        setScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollTop / maxScroll)) : 1);

        const containerTop = el.getBoundingClientRect().top;
        let currentYear: string | null = yearGroups[0]?.year ?? null;
        for (const group of yearGroups) {
            const sectionEl = yearSectionRefs.current.get(group.year);
            if (!sectionEl) continue;
            const offset = sectionEl.getBoundingClientRect().top - containerTop;
            if (offset <= 160) {
                currentYear = group.year;
            }
        }
        if (currentYear) {
            setActiveYearSection(currentYear);
        }
    }, [yearGroups]);

    const scrollToYear = (year: string) => {
        const sectionEl = yearSectionRefs.current.get(year);
        if (sectionEl) {
            sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setActiveYearSection(year);
        }
    };

    const jumpToConnectedNode = (target: NodeData) => {
        const cardEl = cardRefs.current.get(target.id);
        if (cardEl) {
            cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setHighlightedNodeId(target.id);
            if (highlightTimerRef.current !== null) {
                window.clearTimeout(highlightTimerRef.current);
            }
            highlightTimerRef.current = window.setTimeout(() => {
                setHighlightedNodeId(null);
            }, 1600);
        } else {
            // Target is currently filtered out — open its Case File directly
            setActiveNodeId(target.id);
        }
    };

    const hasLocalFilters = statusFilter !== 'ALL' || searchQuery.trim().length > 0;
    const hasAnyFilters = hasLocalFilters || selectedYear !== 'All';

    const clearAllFilters = () => {
        setStatusFilter('ALL');
        setSearchQuery('');
        if (selectedYear !== 'All') {
            onSelectYear('All');
        }
    };

    return (
        <div
            className="absolute inset-0 bg-[#f2eadc] text-stone-900 select-text cursor-default overflow-hidden"
            style={{ fontFamily: '"DM Sans", sans-serif' }}
        >
            {/* Subtle Archival Ledger Grid Backdrop (echoes BoardView palette) */}
            <div className="absolute inset-0 pointer-events-none opacity-35">
                <svg width="100%" height="100%">
                    <defs>
                        <pattern
                            id="chronicle-ledger-grid"
                            width="40"
                            height="40"
                            patternUnits="userSpaceOnUse"
                        >
                            <path
                                d="M 40 0 L 0 0 0 40"
                                fill="none"
                                stroke="#78716c"
                                strokeWidth="0.5"
                                opacity="0.3"
                            />
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#chronicle-ledger-grid)" />
                </svg>
                <div
                    className="absolute inset-0"
                    style={{
                        backgroundImage:
                            'radial-gradient(circle at 50% 30%, transparent 45%, rgba(69, 58, 43, 0.22) 100%)',
                    }}
                />
            </div>

            {/* Scrollable Chronicle Canvas */}
            <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="relative z-10 w-full h-full overflow-y-auto scroll-smooth"
            >
                <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-28 sm:pt-24 pb-28">
                    {/* Editorial Masthead & Archival Ledger Summary */}
                    <header className="border-b-2 border-stone-800 pb-5 mb-6">
                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                            <div>
                                <div className="font-mono text-xs text-stone-500 tracking-wide mb-1.5 flex flex-wrap items-center gap-2">
                                    <span>Chronological Dossier Ledger</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">
                                        {filteredNodes.length}{' '}
                                        {filteredNodes.length === 1 ? 'record' : 'records'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">
                                        {yearGroups.length}{' '}
                                        {yearGroups.length === 1 ? 'chapter' : 'chapters'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">
                                        {totalEvidenceCount}{' '}
                                        {totalEvidenceCount === 1 ? 'exhibit' : 'exhibits'}
                                    </span>
                                </div>
                                <h2
                                    className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight leading-tight text-balance"
                                    style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
                                >
                                    {selectedYear === 'All'
                                        ? 'Complete Timeline Chronicle'
                                        : `Chronicle Chapter — ${selectedYear}`}
                                </h2>
                            </div>

                            {/* Sort Order Control */}
                            <button
                                type="button"
                                onClick={() =>
                                    setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))
                                }
                                className="self-start md:self-auto px-3 py-1.5 bg-[#fdfaf5] border-2 border-stone-800 shadow-retro-sm hover:bg-stone-100 active:translate-y-[1px] transition-all text-xs font-mono font-bold text-stone-800 flex items-center gap-2 whitespace-nowrap shrink-0"
                                aria-label={`Sort order: ${sortOrder === 'asc' ? 'Oldest first' : 'Newest first'}`}
                            >
                                <ArrowUpDown size={13} className="text-red-700" />
                                <span>
                                    {sortOrder === 'asc' ? 'Oldest First' : 'Newest First'}
                                </span>
                            </button>
                        </div>

                        {/* Ledger Filter Bar (Search + Interactive Status Filter Tabs) */}
                        <div className="mt-4 flex flex-col lg:flex-row lg:items-center gap-3">
                            <div className="relative flex-1 min-w-0">
                                <Search
                                    size={14}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none"
                                />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    placeholder="Search events, locations, or field notes..."
                                    aria-label="Search timeline chronicle"
                                    className="w-full pl-9 pr-8 py-2 bg-[#fdfaf5] border-2 border-stone-800 text-xs font-mono text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/30"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Clear search"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-900"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>

                            <div
                                className="flex items-center gap-1 p-1 bg-[#e6dcc8] border-2 border-stone-800 overflow-x-auto max-w-full"
                                role="group"
                                aria-label="Filter by case status"
                            >
                                {STATUS_OPTIONS.map(opt => {
                                    const isSelected = statusFilter === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setStatusFilter(opt.value)}
                                            aria-pressed={isSelected}
                                            className={`px-2.5 py-1 text-[11px] font-mono font-bold transition-colors whitespace-nowrap shrink-0 ${
                                                isSelected
                                                    ? 'bg-stone-900 text-[#fdfaf5]'
                                                    : 'text-stone-700 hover:bg-[#fdfaf5]/70 hover:text-stone-900'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </header>

                    {/* Empty State */}
                    {yearGroups.length === 0 ? (
                        <div className="bg-[#fdfaf5] border-2 border-stone-800 shadow-retro-md p-10 text-center max-w-lg mx-auto my-12">
                            <p
                                className="text-lg font-bold text-stone-900 mb-1"
                                style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
                            >
                                No records match this view
                            </p>
                            <p className="font-mono text-xs text-stone-600 mb-5">
                                {allNodes.length === 0
                                    ? 'Start building your timeline chronicle by adding your first event dossier.'
                                    : 'Try adjusting your search keywords, status filter, or selected year.'}
                            </p>
                            <div className="flex items-center justify-center gap-3">
                                {hasAnyFilters && (
                                    <RetroButton
                                        size="sm"
                                        variant="secondary"
                                        onClick={clearAllFilters}
                                    >
                                        Clear Filters
                                    </RetroButton>
                                )}
                                <RetroButton
                                    size="sm"
                                    variant="primary"
                                    icon={<Plus size={12} />}
                                    onClick={onAddEvidence}
                                >
                                    Add Evidence
                                </RetroButton>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-[128px_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
                            {/* Left Sticky Year-Chapter Index Rail with Red-Thread Progress */}
                            <aside
                                aria-label="Chronicle year chapters"
                                className="hidden md:block sticky top-6 self-start"
                            >
                                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-stone-500 mb-3">
                                    Index
                                </div>
                                <div className="relative pl-4">
                                    {/* Background ledger track */}
                                    <div
                                        aria-hidden="true"
                                        className="absolute left-1 top-1 bottom-1 w-[2px] bg-stone-400/50"
                                    />
                                    {/* Live scroll-progress red thread */}
                                    <div
                                        aria-hidden="true"
                                        className="absolute left-1 top-1 bottom-1 w-[2px] bg-red-700 origin-top transition-transform duration-150"
                                        style={{
                                            transform: `scaleY(${Math.max(0.08, scrollProgress)})`,
                                        }}
                                    />
                                    <nav className="flex flex-col gap-1.5">
                                        {yearGroups.map(group => {
                                            const isCurrent = activeYearSection === group.year;
                                            return (
                                                <button
                                                    key={group.year}
                                                    type="button"
                                                    onClick={() => scrollToYear(group.year)}
                                                    className={`group/nav relative flex items-center justify-between gap-2 py-1 px-2 text-left transition-colors ${
                                                        isCurrent
                                                            ? 'text-red-800 font-bold bg-[#fdfaf5]/80'
                                                            : 'text-stone-600 hover:text-stone-900'
                                                    }`}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className={`absolute -left-[15px] top-1/2 -translate-y-1/2 w-2 h-2 rounded-full border transition-transform ${
                                                            isCurrent
                                                                ? 'bg-red-700 border-red-900 scale-110'
                                                                : 'bg-[#f2eadc] border-stone-500 group-hover/nav:border-stone-900'
                                                        }`}
                                                    />
                                                    <span className="font-mono text-xs tabular-nums">
                                                        {group.year}
                                                    </span>
                                                    <span className="font-mono text-[10px] text-stone-400 tabular-nums">
                                                        {group.nodes.length}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </nav>
                                </div>
                            </aside>

                            {/* Main Chronological Dossier Ledger */}
                            <div className="min-w-0 space-y-10">
                                {yearGroups.map((group, groupIdx) => (
                                    <section
                                        key={group.year}
                                        ref={el => {
                                            if (el) yearSectionRefs.current.set(group.year, el);
                                            else yearSectionRefs.current.delete(group.year);
                                        }}
                                        className="scroll-mt-8"
                                    >
                                        {/* Chapter Heading */}
                                        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-stone-800 pb-2 mb-6">
                                            <div className="flex items-baseline gap-3">
                                                <span className="font-mono text-xs text-red-700 font-bold tabular-nums">
                                                    {String(groupIdx + 1).padStart(2, '0')}.
                                                </span>
                                                <h3
                                                    className="text-3xl sm:text-4xl font-bold text-stone-900 tabular-nums tracking-tight leading-none"
                                                    style={{
                                                        fontFamily:
                                                            '"Bricolage Grotesque", sans-serif',
                                                    }}
                                                >
                                                    {group.year}
                                                </h3>
                                            </div>
                                            <div className="font-mono text-[11px] text-stone-600 flex flex-wrap items-center gap-2">
                                                <span className="tabular-nums">
                                                    {group.nodes.length}{' '}
                                                    {group.nodes.length === 1 ? 'event' : 'events'}
                                                </span>
                                                {group.locations.length > 0 && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span className="truncate max-w-[260px]">
                                                            {group.locations.join(', ')}
                                                        </span>
                                                    </>
                                                )}
                                                {group.evidenceCount > 0 && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span className="tabular-nums">
                                                            {group.evidenceCount}{' '}
                                                            {group.evidenceCount === 1
                                                                ? 'exhibit'
                                                                : 'exhibits'}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {/* Red-Thread Vertical Event Spine */}
                                        <ol className="relative pl-7 sm:pl-9 space-y-6">
                                            {/* Continuous crimson thread */}
                                            <div
                                                aria-hidden="true"
                                                className="absolute left-[11px] sm:left-[13px] top-3 bottom-3 w-[2px] bg-red-800/65"
                                            />

                                            {group.nodes.map(node => {
                                                const highlightMedia =
                                                    node.images.find(img => img.isHighlight) ??
                                                    node.images[0];
                                                const extraMediaCount = Math.max(
                                                    0,
                                                    node.images.length - 1,
                                                );
                                                const excerpt = excerptById.get(node.id) ?? '';
                                                const links = connectionMap.get(node.id);
                                                const isHighlighted =
                                                    highlightedNodeId === node.id;

                                                return (
                                                    <li
                                                        key={node.id}
                                                        ref={el => {
                                                            if (el) cardRefs.current.set(node.id, el);
                                                            else cardRefs.current.delete(node.id);
                                                        }}
                                                        className="relative"
                                                    >
                                                        {/* Push-Pin Node on the Red Thread */}
                                                        <div
                                                            aria-hidden="true"
                                                            className="absolute -left-[25px] sm:-left-[31px] top-6 w-5 h-5 rounded-full bg-[#fdfaf5] border-2 border-stone-900 shadow-sm flex items-center justify-center z-10"
                                                        >
                                                            <div
                                                                className="w-2.5 h-2.5 rounded-full"
                                                                style={{
                                                                    backgroundColor:
                                                                        node.color || '#b91c1c',
                                                                }}
                                                            />
                                                        </div>
                                                        {/* Short horizontal thread tick into dossier */}
                                                        <div
                                                            aria-hidden="true"
                                                            className="absolute -left-[8px] sm:-left-[12px] top-[33px] w-2 sm:w-3 h-[2px] bg-stone-800/70"
                                                        />

                                                        {/* Dossier Event Sheet */}
                                                        <article
                                                            onClick={() => setActiveNodeId(node.id)}
                                                            onKeyDown={e => {
                                                                if (
                                                                    e.key === 'Enter' ||
                                                                    e.key === ' '
                                                                ) {
                                                                    e.preventDefault();
                                                                    setActiveNodeId(node.id);
                                                                }
                                                            }}
                                                            tabIndex={0}
                                                            role="button"
                                                            aria-label={`Open case file for ${node.title}`}
                                                            className={`group relative bg-[#fdfaf5] border-2 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 ${
                                                                isHighlighted
                                                                    ? 'border-red-700 shadow-[6px_6px_0_0_rgba(185,28,28,0.85)] -translate-y-0.5'
                                                                    : 'border-stone-800 shadow-[4px_4px_0_0_rgba(28,25,23,0.85)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_rgba(28,25,23,0.92)]'
                                                            }`}
                                                        >
                                                            {/* Top Ledger Strip */}
                                                            <div className="px-4 sm:px-5 py-2.5 bg-[#ebe3d3] border-b border-stone-300 flex flex-wrap items-center justify-between gap-2">
                                                                <div className="font-mono text-[11px] font-bold text-stone-700 flex flex-wrap items-center gap-2">
                                                                    <span className="text-stone-900 tabular-nums">
                                                                        {node.fullDate || node.year}
                                                                    </span>
                                                                    {node.location && (
                                                                        <>
                                                                            <span
                                                                                aria-hidden="true"
                                                                                className="text-stone-400"
                                                                            >
                                                                                ·
                                                                            </span>
                                                                            <span className="inline-flex items-center gap-1 text-stone-600 font-normal">
                                                                                <MapPin size={11} />
                                                                                {node.location}
                                                                            </span>
                                                                        </>
                                                                    )}
                                                                    <span
                                                                        aria-hidden="true"
                                                                        className="text-stone-400"
                                                                    >
                                                                        ·
                                                                    </span>
                                                                    <span className="text-stone-500 tabular-nums">
                                                                        Case #
                                                                        {String(node.id).padStart(
                                                                            4,
                                                                            '0',
                                                                        )}
                                                                    </span>
                                                                </div>

                                                                {/* Rubber-Stamp Status Mark */}
                                                                <span
                                                                    className={`font-mono text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 border -rotate-1 whitespace-nowrap shrink-0 ${
                                                                        STATUS_STAMP_STYLES[
                                                                            node.status
                                                                        ] ||
                                                                        STATUS_STAMP_STYLES.DECLASSIFIED
                                                                    }`}
                                                                >
                                                                    {node.status}
                                                                </span>
                                                            </div>

                                                            {/* Main Dossier Spread */}
                                                            <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-start">
                                                                <div className="flex-1 min-w-0">
                                                                    <h4
                                                                        className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight leading-snug mb-2 group-hover:text-red-800 transition-colors text-balance"
                                                                        style={{
                                                                            fontFamily:
                                                                                '"Bricolage Grotesque", sans-serif',
                                                                        }}
                                                                    >
                                                                        {node.title}
                                                                    </h4>

                                                                    {/* Handwritten Field-Note Slip (echoes BoardView sticky notes) */}
                                                                    {node.note && (
                                                                        <div className="inline-block bg-[#fef08a] border border-[#eab308]/70 px-2.5 py-1 mb-3 shadow-[2px_2px_0_0_rgba(28,25,23,0.12)] -rotate-[0.6deg]">
                                                                            <p className="font-mono text-xs font-bold text-stone-900 leading-snug">
                                                                                “{node.note}”
                                                                            </p>
                                                                        </div>
                                                                    )}

                                                                    {excerpt && (
                                                                        <p className="text-sm text-stone-700 leading-relaxed max-w-prose">
                                                                            {excerpt}
                                                                        </p>
                                                                    )}
                                                                </div>

                                                                {/* Polaroid Visual Evidence Preview */}
                                                                {highlightMedia && (
                                                                    <PolaroidPreview
                                                                        evidence={highlightMedia}
                                                                        extraCount={extraMediaCount}
                                                                        accentColor={
                                                                            node.color || '#b91c1c'
                                                                        }
                                                                    />
                                                                )}
                                                            </div>

                                                            {/* Footer: Cross-References & Open Case File */}
                                                            <div className="px-4 sm:px-5 py-2.5 border-t border-stone-200/90 bg-[#f7f2e8] flex flex-wrap items-center justify-between gap-3">
                                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-stone-600 min-w-0">
                                                                    {links &&
                                                                    (links.incoming.length > 0 ||
                                                                        links.outgoing.length >
                                                                            0) ? (
                                                                        <>
                                                                            {links.incoming.map(
                                                                                prev => (
                                                                                    <button
                                                                                        key={`in-${prev.id}`}
                                                                                        type="button"
                                                                                        onClick={e => {
                                                                                            e.stopPropagation();
                                                                                            jumpToConnectedNode(
                                                                                                prev,
                                                                                            );
                                                                                        }}
                                                                                        className="inline-flex items-center gap-1 text-stone-600 hover:text-red-800 underline decoration-stone-400 underline-offset-2 transition-colors whitespace-nowrap"
                                                                                    >
                                                                                        <ArrowLeft
                                                                                            size={11}
                                                                                        />
                                                                                        <span>
                                                                                            {
                                                                                                prev.title
                                                                                            }
                                                                                        </span>
                                                                                    </button>
                                                                                ),
                                                                            )}
                                                                            {links.outgoing.map(
                                                                                next => (
                                                                                    <button
                                                                                        key={`out-${next.id}`}
                                                                                        type="button"
                                                                                        onClick={e => {
                                                                                            e.stopPropagation();
                                                                                            jumpToConnectedNode(
                                                                                                next,
                                                                                            );
                                                                                        }}
                                                                                        className="inline-flex items-center gap-1 text-stone-700 hover:text-red-800 font-bold underline decoration-red-700/40 underline-offset-2 transition-colors whitespace-nowrap"
                                                                                    >
                                                                                        <span>
                                                                                            {
                                                                                                next.title
                                                                                            }
                                                                                        </span>
                                                                                        <ArrowRight
                                                                                            size={11}
                                                                                        />
                                                                                    </button>
                                                                                ),
                                                                            )}
                                                                        </>
                                                                    ) : (
                                                                        <span className="text-stone-500 tabular-nums">
                                                                            {node.images.length > 0
                                                                                ? `${node.images.length} visual ${node.images.length === 1 ? 'exhibit' : 'exhibits'}`
                                                                                : 'Text dossier'}
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <button
                                                                    type="button"
                                                                    onClick={e => {
                                                                        e.stopPropagation();
                                                                        setActiveNodeId(node.id);
                                                                    }}
                                                                    className="inline-flex items-center gap-1 font-mono text-xs font-bold text-stone-900 group-hover:text-red-800 transition-colors whitespace-nowrap shrink-0"
                                                                >
                                                                    <span>Open Case File</span>
                                                                    <ArrowUpRight size={13} />
                                                                </button>
                                                            </div>
                                                        </article>
                                                    </li>
                                                );
                                            })}
                                        </ol>
                                    </section>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
