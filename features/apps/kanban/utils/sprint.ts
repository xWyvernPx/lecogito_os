/** Day of week — 0 = Sunday … 6 = Saturday (matches Date.getDay()) */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SprintConfig {
    sprintLengthDays: number; // 7 | 14 | 21 | 28
    startDay: DayOfWeek;      // day of week sprints begin on
    autoMoveTasks: boolean;   // carry incomplete tasks to next sprint
}

export const DEFAULT_SPRINT_CONFIG: SprintConfig = {
    sprintLengthDays: 14,
    startDay: 1, // Monday
    autoMoveTasks: false,
};

export interface Sprint {
    /** 1-based sprint number within the year */
    number: number;
    year: number;
    startDate: Date;
    /** Inclusive last millisecond of the final day */
    endDate: Date;
}

// ── Internal helpers ────────────────────────────────────────────────────────

/** First occurrence of `startDay` on or after Jan 1 of `year`. */
function getYearAnchor(year: number, startDay: DayOfWeek): Date {
    const jan1 = new Date(year, 0, 1);
    const daysUntil = (startDay - jan1.getDay() + 7) % 7;
    return new Date(year, 0, 1 + daysUntil);
}

/** All sprint start dates within a given calendar year. */
function getSprintStartsInYear(year: number, config: SprintConfig): Date[] {
    const anchor = getYearAnchor(year, config.startDay);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);
    const starts: Date[] = [];
    let current = new Date(anchor);
    while (current <= yearEnd) {
        starts.push(new Date(current));
        current = new Date(current.getTime() + config.sprintLengthDays * 86_400_000);
    }
    return starts;
}

// ── Public API ───────────────────────────────────────────────────────────────

/** Total number of sprints in a calendar year for the given config. */
export function getTotalSprintsInYear(year: number, config: SprintConfig): number {
    return getSprintStartsInYear(year, config).length;
}

/**
 * Get a specific sprint by its (1-based) number within a year.
 * Clamps to valid range, so callers need not guard bounds.
 */
export function getSprintByNumber(num: number, year: number, config: SprintConfig): Sprint {
    const starts = getSprintStartsInYear(year, config);
    const idx = Math.max(0, Math.min(num - 1, starts.length - 1));
    const startDate = starts[idx];
    const endDate = new Date(startDate.getTime() + config.sprintLengthDays * 86_400_000 - 1);
    return { number: idx + 1, year, startDate, endDate };
}

/** Get the sprint that contains the given date. */
export function getSprintForDate(date: Date, config: SprintConfig): Sprint {
    const year = date.getFullYear();
    const anchor = getYearAnchor(year, config.startDay);

    // Dates before the year's first sprint anchor belong to the last sprint of the previous year
    if (date < anchor) {
        const prevYear = year - 1;
        return getSprintByNumber(getTotalSprintsInYear(prevYear, config), prevYear, config);
    }

    const sprintIndex = Math.floor(
        (date.getTime() - anchor.getTime()) / (config.sprintLengthDays * 86_400_000),
    );
    return getSprintByNumber(sprintIndex + 1, year, config);
}

/** Format sprint date range for display, e.g. "Mar 16 – Mar 29". */
export function formatSprintRange(sprint: Sprint): string {
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${fmt(sprint.startDate)} – ${fmt(sprint.endDate)}`;
}

/** Days remaining in a sprint (0 when the sprint has passed). */
export function getDaysRemaining(sprint: Sprint): number {
    const now = new Date();
    if (now > sprint.endDate) return 0;
    return Math.max(0, Math.ceil((sprint.endDate.getTime() - now.getTime()) / 86_400_000));
}
