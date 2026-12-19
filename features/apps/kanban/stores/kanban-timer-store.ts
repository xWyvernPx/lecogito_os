import { create } from 'zustand';

// ── Types ──────────────────────────────────────────────────────────────────
export interface ActiveTimerSession {
    taskId: string;
    taskName: string;
    remaining: number;
    spent: number;
    isRunning: boolean;
}

interface KanbanTimerState {
    session: ActiveTimerSession | null;
    // Callback to persist remaining/spent back to the board data store.
    // Kept as module-level ref so it survives component unmounts.
    _onSave: ((remaining: number, spent: number) => void) | null;

    // Actions
    startSession: (
        taskId: string,
        taskName: string,
        remaining: number,
        spent: number,
        onSave: (remaining: number, spent: number) => void
    ) => void;
    pauseSession: () => void;
    resumeSession: () => void;
    endSession: () => void;
    /** Register / refresh the save callback (called whenever TimeTrackingConsole mounts for this task). */
    registerSaveCallback: (cb: (remaining: number, spent: number) => void) => void;
    _tick: () => void;
}

// Module-level interval — lives outside React, persists across unmounts.
let _intervalHandle: ReturnType<typeof setInterval> | null = null;

function clearTimer() {
    if (_intervalHandle) {
        clearInterval(_intervalHandle);
        _intervalHandle = null;
    }
}

function startTimer(tick: () => void) {
    clearTimer();
    _intervalHandle = setInterval(tick, 1000);
}

// ── Store ──────────────────────────────────────────────────────────────────
export const useKanbanTimerStore = create<KanbanTimerState>()((set, get) => ({
    session: null,
    _onSave: null,

    registerSaveCallback: (cb) => set({ _onSave: cb }),

    startSession: (taskId, taskName, remaining, spent, onSave) => {
        clearTimer();
        set({
            session: { taskId, taskName, remaining, spent, isRunning: true },
            _onSave: onSave,
        });
        startTimer(() => get()._tick());
    },

    pauseSession: () => {
        clearTimer();
        set(s => {
            if (!s.session) return s;
            const updated = { ...s.session, isRunning: false };
            // Persist to board data
            s._onSave?.(updated.remaining, updated.spent);
            return { session: updated };
        });
    },

    resumeSession: () => {
        const { session } = get();
        if (!session || session.remaining <= 0) return;
        set({ session: { ...session, isRunning: true } });
        startTimer(() => get()._tick());
    },

    endSession: () => {
        clearTimer();
        set(s => {
            if (s.session) {
                s._onSave?.(s.session.remaining, s.session.spent);
            }
            return { session: null, _onSave: null };
        });
    },

    _tick: () => {
        set(s => {
            if (!s.session?.isRunning) return s;
            const remaining = Math.max(0, s.session.remaining - 1);
            const spent = s.session.spent + 1;
            if (remaining === 0) {
                clearTimer();
                s._onSave?.(0, spent);
                return { session: { ...s.session, remaining: 0, spent, isRunning: false } };
            }
            return { session: { ...s.session, remaining, spent } };
        });
    },
}));
