import React from 'react';
import { Play, Pause, Square } from 'lucide-react';
import { useKanbanTimerStore } from '../../../apps/kanban/stores/kanban-timer-store';
import { useDesktopStore } from '../../../os/stores/desktop-store';

const WIDGET_ID = 'widget-kanban-timer';

function formatHMS(seconds: number): string {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
}

export const KanbanTimerWidget: React.FC = () => {
    const { session, pauseSession, resumeSession, endSession } = useKanbanTimerStore();
    const removeWidget = useDesktopStore(s => s.removeWidget);

    const handleEnd = () => {
        endSession();
        removeWidget(WIDGET_ID);
    };

    if (!session) {
        // Session ended externally — remove widget silently
        removeWidget(WIDGET_ID);
        return null;
    }

    const pct = session.remaining > 0
        ? Math.min(1, session.remaining / Math.max(session.remaining, session.spent))
        : 0;

    return (
        <div className="w-52 bg-[#111827] border-2 border-stone-700 shadow-[4px_4px_0_0_rgba(0,0,0,0.5)] text-white select-none">
            {/* Header bar */}
            <div className="flex items-center justify-between px-3 py-1.5 bg-black/40 border-b border-stone-700 cursor-grab">
                <div className="flex items-center gap-1.5">
                    <div className={`w-1.5 h-1.5 rounded-full ${session.isRunning ? 'bg-[#ea580c] animate-pulse' : 'bg-stone-500'}`} />
                    <span className="text-[9px] font-black uppercase tracking-widest text-stone-400">Flow Timer</span>
                </div>
                <button
                    onClick={handleEnd}
                    className="text-stone-600 hover:text-stone-300 text-[10px] leading-none transition-colors"
                    title="Stop & save"
                >
                    ✕
                </button>
            </div>

            {/* Task name */}
            <div className="px-3 py-1.5 text-[9px] font-bold text-stone-400 truncate border-b border-stone-800">
                {session.taskName}
            </div>

            {/* Time display */}
            <div className="px-3 py-3 flex flex-col items-center gap-2">
                <div className={`font-mono text-2xl font-black tabular-nums tracking-tight ${
                    session.isRunning ? 'text-[#ea580c]' : session.remaining === 0 ? 'text-red-500' : 'text-stone-300'
                }`}>
                    {formatHMS(session.remaining)}
                </div>

                {/* Progress bar */}
                <div className="w-full h-1 bg-stone-800 rounded-full overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-1000 ${
                            pct > 0.25 ? 'bg-[#ea580c]' : 'bg-red-500'
                        }`}
                        style={{ width: `${pct * 100}%` }}
                    />
                </div>

                <div className="text-[9px] text-stone-500 font-mono">
                    spent <span className="text-stone-300">{formatHMS(session.spent)}</span>
                </div>
            </div>

            {/* Controls */}
            <div className="flex border-t border-stone-800">
                <button
                    onClick={session.isRunning ? pauseSession : resumeSession}
                    disabled={session.remaining <= 0}
                    className="flex-1 py-2.5 flex items-center justify-center gap-1.5 hover:bg-white/5 transition-colors border-r border-stone-800 disabled:opacity-30 disabled:cursor-not-allowed text-stone-300 hover:text-white"
                    title={session.isRunning ? 'Pause' : 'Resume'}
                >
                    {session.isRunning
                        ? <Pause size={13} strokeWidth={2.5} />
                        : <Play size={13} strokeWidth={2.5} />
                    }
                    <span className="text-[9px] font-black uppercase tracking-wider">
                        {session.isRunning ? 'Pause' : 'Resume'}
                    </span>
                </button>
                <button
                    onClick={handleEnd}
                    className="flex-1 py-2.5 flex items-center justify-center gap-1.5 hover:bg-red-900/20 transition-colors text-red-500/70 hover:text-red-400"
                    title="Stop & save"
                >
                    <Square size={13} strokeWidth={2.5} />
                    <span className="text-[9px] font-black uppercase tracking-wider">Stop</span>
                </button>
            </div>
        </div>
    );
};
