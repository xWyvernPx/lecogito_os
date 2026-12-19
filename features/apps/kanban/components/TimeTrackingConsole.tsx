import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PinIcon } from 'lucide-react';
import { Task } from '../types';
import { useKanbanTimerStore } from '../stores/kanban-timer-store';
import { useDesktopStore } from '@/features/os/stores/desktop-store';

// ── Constants ───────────────────────────────────────────────────────────────
const RADIUS = 75;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ~471.24
const SECONDS_PER_DEGREE = 30; // 1 full rotation ≈ 3 hours
const MAX_SECONDS = 356400; // 99 hours

// ── Helpers ──────────────────────────────────────────────────────────────────
function formatHMS(seconds: number, omitHoursIfZero = false): string {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    if (omitHoursIfZero && h === '00') return `${m}:${s}`;
    return `${h}:${m}:${s}`;
}

function parseEstimateStr(val: string): number {
    const lower = val.toLowerCase().trim();
    let hours = 0, minutes = 0;
    const hMatch = lower.match(/(\d+)\s*h/);
    const mMatch = lower.match(/(\d+)\s*m/);
    if (hMatch) hours = parseInt(hMatch[1], 10);
    if (mMatch) minutes = parseInt(mMatch[1], 10);
    if (!hMatch && !mMatch && lower.length > 0 && !isNaN(Number(lower))) {
        minutes = parseInt(lower, 10);
    }
    return hours * 3600 + minutes * 60;
}

function toEstimateStr(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const parts: string[] = [];
    if (h > 0) parts.push(`${h}h`);
    if (m > 0 || h === 0) parts.push(`${m}m`);
    return parts.join(' ');
}

// ── Props ─────────────────────────────────────────────────────────────────────
export interface TimeTrackingConsoleProps {
    task: Task;
    isReadOnly: boolean;
    onUpdate: (updates: Partial<Task>) => void;
}

// ── Component ─────────────────────────────────────────────────────────────────
export const TimeTrackingConsole: React.FC<TimeTrackingConsoleProps> = ({
    task,
    isReadOnly,
    onUpdate,
}) => {
    const estimateSet = task.estimateSeconds !== undefined && task.estimateSeconds > 0;

    // ── Global timer store ────────────────────────────────────────────────────
    const {
        session,
        startSession,
        pauseSession,
        resumeSession,
        registerSaveCallback,
    } = useKanbanTimerStore();
    const isThisTask = session?.taskId === task.id;
    const isRunning = isThisTask && session!.isRunning;

    // ── Desktop store (for pinning widget) ───────────────────────────────────
    const { addWidget, widgets } = useDesktopStore();
    const hasWidget = widgets.some(w => w.type === 'kanban-timer' && w.isOpen);

    // ── Local display state ───────────────────────────────────────────────────
    // Drives the dial and display when no store session is active for this task.
    const [remaining, setRemaining] = useState<number>(task.remainingSeconds ?? 0);
    const [spent, setSpent] = useState<number>(task.spentSeconds ?? 0);

    // Sync local state FROM store when this task's session ticks
    useEffect(() => {
        if (isThisTask && session) {
            setRemaining(session.remaining);
            setSpent(session.spent);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isThisTask, session?.remaining, session?.spent]);

    // Sync local state from task prop when no active session
    useEffect(() => {
        if (!isThisTask) {
            setRemaining(task.remainingSeconds ?? 0);
            setSpent(task.spentSeconds ?? 0);
        }
    }, [task.remainingSeconds, task.spentSeconds, isThisTask]);

    // Keep save callback pointing to latest onUpdate while this task's console is mounted
    useEffect(() => {
        if (isThisTask) {
            registerSaveCallback((r, s) => onUpdate({ remainingSeconds: r, spentSeconds: s }));
        }
    }, [isThisTask, onUpdate, registerSaveCallback]);

    const toggleTimer = useCallback(() => {
        if (isRunning) {
            pauseSession();
        } else if (isThisTask) {
            // Resume an existing paused session
            resumeSession();
        } else {
            // Start brand-new session
            startSession(
                task.id,
                task.content,
                remaining,
                spent,
                (r, s) => onUpdate({ remainingSeconds: r, spentSeconds: s }),
            );
        }
    }, [isRunning, isThisTask, pauseSession, resumeSession, startSession, task.id, task.content, remaining, spent, onUpdate]);

    // Estimate config input — only active before estimate is set
    const [estimateInput, setEstimateInput] = useState<string>(
        estimateSet ? toEstimateStr(task.estimateSeconds!) : ''
    );

    // ── Dial drag logic ───────────────────────────────────────────────────────
    const dialRef = useRef<HTMLDivElement>(null);
    const indicatorRef = useRef<HTMLDivElement>(null);
    const isDragging = useRef(false);
    const lastAngle = useRef(0);
    const visualRotation = useRef(0);
    const timeAccumulator = useRef(0);
    const [indicatorActive, setIndicatorActive] = useState(false);

    const getAngle = (e: React.PointerEvent | PointerEvent) => {
        const rect = dialRef.current?.getBoundingClientRect();
        if (!rect) return 0;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        return Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
    };

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (isRunning || !estimateSet || isReadOnly) return;
        isDragging.current = true;
        dialRef.current?.setPointerCapture(e.pointerId);
        lastAngle.current = getAngle(e);
        setIndicatorActive(true);
    };

    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDragging.current || isRunning) return;
        const angle = getAngle(e);
        let delta = angle - lastAngle.current;
        if (delta > 180) delta -= 360;
        else if (delta < -180) delta += 360;

        visualRotation.current += delta;
        if (indicatorRef.current) {
            indicatorRef.current.style.transform = `rotate(${visualRotation.current}deg)`;
        }

        timeAccumulator.current += delta;
        if (Math.abs(timeAccumulator.current) >= 1) {
            const deg = Math.trunc(timeAccumulator.current);
            timeAccumulator.current -= deg;
            setRemaining(prev => {
                const next = Math.min(MAX_SECONDS, Math.max(0, prev + deg * SECONDS_PER_DEGREE));
                return next;
            });
        }
        lastAngle.current = angle;
    };

    const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDragging.current) return;
        isDragging.current = false;
        dialRef.current?.releasePointerCapture(e.pointerId);
        setIndicatorActive(false);
        // Persist after dragging stops
        setRemaining(prev => {
            onUpdate({ remainingSeconds: prev });
            return prev;
        });
    };

    const adjustRemaining = (delta: number) => {
        if (isRunning || isReadOnly) return;
        setRemaining(prev => {
            const next = Math.min(MAX_SECONDS, Math.max(0, prev + delta));
            visualRotation.current += delta / SECONDS_PER_DEGREE;
            if (indicatorRef.current) {
                indicatorRef.current.style.transform = `rotate(${visualRotation.current}deg)`;
            }
            onUpdate({ remainingSeconds: next });
            return next;
        });
    };

    // ── Estimate save ──────────────────────────────────────────────────────────
    const saveEstimate = () => {
        if (isReadOnly || estimateSet) return;
        const secs = parseEstimateStr(estimateInput);
        if (secs <= 0) return;
        onUpdate({
            estimateSeconds: secs,
            remainingSeconds: secs,
            spentSeconds: 0,
        });
        setRemaining(secs);
        setSpent(0);
    };

    // ── Derived UI values ──────────────────────────────────────────────────────
    const estimateForRing = task.estimateSeconds ?? remaining;
    const pct = estimateForRing > 0 ? Math.min(1, Math.max(0, remaining / estimateForRing)) : 0;
    const dashOffset = CIRCUMFERENCE - pct * CIRCUMFERENCE;

    const isAlarming = estimateSet && remaining <= 0 && spent > 0;

    // ── Button label / style ───────────────────────────────────────────────────
    const actionBtnBase =
        'flex-grow h-9 text-[10px] font-black tracking-wider uppercase border-2 border-[#111827] flex items-center justify-center gap-1.5 transition-all active:translate-y-[1px] active:translate-x-[1px]';
    const btnLabel = isRunning ? 'PAUSE' : spent > 0 && remaining > 0 ? 'RESUME' : 'START';
    const actionBtnClass = isRunning
        ? `${actionBtnBase} bg-[#111827] text-white hover:bg-gray-800`
        : `${actionBtnBase} bg-[#ea580c] text-white hover:bg-[#c2410c]`;

    const statusDotClass = isRunning
        ? 'w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse'
        : isAlarming
        ? 'w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse'
        : 'w-1.5 h-1.5 rounded-full bg-[#ea580c]';

    // ── Render: Estimate Config (before estimate is set) ─────────────────────
    if (!estimateSet) {
        return (
            <div className="col-span-2 border-2 border-[#111827] p-5 bg-[#fcfcfb] mt-2 relative">
                <div className="absolute -top-2.5 left-4 bg-white px-2 text-[10px] font-black text-[#111827] uppercase tracking-widest flex items-center gap-1 z-10">
                    <div className="w-1.5 h-1.5 bg-[#ea580c] rounded-full" />
                    TIME TRACKING
                </div>
                <div className="flex flex-col gap-3">
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                        Set an initial estimate to enable time tracking. Once saved it cannot be changed.
                    </p>
                    <div className="flex gap-2 items-center">
                        <div className="relative flex-1">
                            <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none text-gray-400">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <input
                                type="text"
                                value={estimateInput}
                                onChange={e => setEstimateInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && saveEstimate()}
                                disabled={isReadOnly}
                                placeholder="e.g. 4h 30m"
                                className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold text-gray-900 border border-gray-300 rounded-sm focus:border-[#111827] focus:outline-none transition-colors disabled:opacity-50"
                            />
                        </div>
                        {!isReadOnly && (
                            <button
                                onClick={saveEstimate}
                                className="px-4 py-2 bg-[#111827] text-white text-xs font-black uppercase tracking-widest border-2 border-[#111827] hover:bg-gray-800 active:translate-y-[1px] transition-all"
                            >
                                LOCK IN
                            </button>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // ── Render: Full tracking dashboard (after estimate is set) ───────────────
    return (
        <div
            className={`col-span-2 border-2 border-[#111827] p-4 bg-[#fcfcfb] mt-2 relative${isAlarming ? ' ring-2 ring-red-500 ring-offset-1' : ''}`}
        >
            {/* Panel Label */}
            <div className="absolute -top-2.5 left-4 bg-white px-2 text-[10px] font-black text-[#111827] uppercase tracking-widest flex items-center gap-1 z-10">
                <div className={statusDotClass} />
                TIME TRACKING
            </div>

            <div className="flex items-start gap-4">
                {/* ── Dial (shrink-0, fixed 112px) ── */}
                <div className="relative group shrink-0">
                    <div
                        ref={dialRef}
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerCancel={onPointerUp}
                        className={`relative w-[112px] h-[112px] bg-white rounded-full border-[3px] border-[#111827] shadow-[3px_3px_0_0_rgba(0,0,0,0.2)] touch-none z-10 transition-transform duration-75 ${isRunning || isReadOnly ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
                    >
                        {/* Rotating indicator */}
                        <div
                            ref={indicatorRef}
                            className="absolute inset-0 w-full h-full pointer-events-none z-20 will-change-transform"
                        >
                            <div className={`absolute top-[5px] left-1/2 -translate-x-1/2 w-2 h-2 rounded-full border border-white transition-colors duration-100 ${indicatorActive ? 'bg-[#ea580c]' : 'bg-[#111827]'}`} />
                            <div className="absolute bottom-[6px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-[#111827] opacity-15 rounded-full" />
                            <div className="absolute left-[6px] top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-[#111827] opacity-15 rounded-full" />
                            <div className="absolute right-[6px] top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-[#111827] opacity-15 rounded-full" />
                        </div>

                        {/* SVG ring */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 200 200">
                            <circle cx="100" cy="100" r="90" fill="transparent" stroke="#111827" strokeWidth="2" strokeDasharray="2 10" opacity="0.12" />
                            <circle cx="100" cy="100" r={RADIUS} fill="transparent" stroke="#f3f4f6" strokeWidth="14" />
                            <circle
                                cx="100" cy="100" r={RADIUS}
                                fill="none"
                                stroke={isAlarming ? '#dc2626' : '#ea580c'}
                                strokeWidth="14"
                                strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                                strokeDashoffset={dashOffset}
                                style={{
                                    transition: isRunning ? 'stroke-dashoffset 1s linear, stroke 0.1s ease' : 'none',
                                    transformOrigin: '50% 50%',
                                    transform: 'rotate(-90deg)',
                                }}
                            />
                        </svg>

                        {/* Center readout */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none px-1">
                            <span className="text-[7px] font-black text-gray-400 tracking-widest uppercase leading-none mb-0.5">
                                {isAlarming ? 'OVER' : 'LEFT'}
                            </span>
                            <span className={`font-mono font-black tracking-tighter leading-none tabular-nums ${remaining >= 3600 ? 'text-lg' : 'text-xl'} ${isAlarming ? 'text-red-600' : 'text-[#111827]'}`}>
                                {formatHMS(remaining, true)}
                            </span>
                        </div>
                    </div>
                    {!isRunning && !isReadOnly && (
                        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-[8px] font-bold text-gray-400 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                            drag to adjust
                        </div>
                    )}
                </div>

                {/* ── Stats + Controls ── */}
                <div className="flex-1 flex flex-col gap-2 min-w-0">
                    {/* Data row: Est + Spent */}
                    <div className="grid grid-cols-2 gap-2">
                        <div className="flex flex-col gap-0.5">
                            <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">Estimate</span>
                            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 px-2 h-8 rounded-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-gray-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span className="text-[11px] font-mono font-bold text-gray-400 line-through leading-none">{toEstimateStr(task.estimateSeconds!)}</span>
                                <span className="text-[8px] text-gray-300 uppercase tracking-wide leading-none">locked</span>
                            </div>
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">Time Spent</span>
                            <div className="flex items-center justify-end bg-white border border-gray-200 px-2 h-8 rounded-sm">
                                <span className="font-mono text-[11px] font-bold text-gray-600 tabular-nums leading-none">{formatHMS(spent)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Controls row */}
                    <div className="flex items-center gap-1.5">
                        {/* Main action button */}
                        <button
                            onClick={toggleTimer}
                            disabled={isReadOnly || (remaining <= 0 && !isRunning)}
                            className={`${actionBtnClass} disabled:opacity-40 disabled:cursor-not-allowed`}
                        >
                            {isRunning ? (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                                </svg>
                            )}
                            {btnLabel}
                        </button>

                        {/* Adjust ±5m */}
                        <button
                            onClick={() => adjustRemaining(-300)}
                            disabled={isRunning || isReadOnly}
                            title="−5 min"
                            className="h-9 px-2.5 bg-[#f3f4f6] border-2 border-[#111827] text-[10px] font-black hover:bg-gray-200 active:translate-y-[1px] active:translate-x-[1px] transition-all flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                        >
                            −5m
                        </button>
                        <button
                            onClick={() => adjustRemaining(300)}
                            disabled={isRunning || isReadOnly}
                            title="+5 min"
                            className="h-9 px-2.5 bg-[#f3f4f6] border-2 border-[#111827] text-[10px] font-black hover:bg-gray-200 active:translate-y-[1px] active:translate-x-[1px] transition-all flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                        >
                            +5m
                        </button>

                        {/* Pin to desktop widget */}
                        {isRunning && !hasWidget && (
                            <button
                                onClick={() => addWidget({
                                    id: 'widget-kanban-timer',
                                    type: 'kanban-timer',
                                    x: Math.max(0, window.innerWidth - 224),
                                    y: 120,
                                    isOpen: true,
                                })}
                                title="Pin timer to desktop"
                                className="h-9 w-9 shrink-0 bg-white border-2 border-[#111827] flex items-center justify-center hover:bg-stone-100 active:translate-y-[1px] active:translate-x-[1px] transition-all"
                            >
                                <PinIcon size={13} />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
