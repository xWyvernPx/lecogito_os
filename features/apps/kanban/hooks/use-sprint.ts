import { useState, useEffect, useCallback } from 'react';
import { get, set } from 'idb-keyval';
import {
    SprintConfig,
    Sprint,
    DEFAULT_SPRINT_CONFIG,
    getSprintForDate,
    getSprintByNumber,
    getTotalSprintsInYear,
} from '../utils/sprint';

export interface UseSprintReturn {
    sprint: Sprint;
    sprintConfig: SprintConfig;
    prevSprint: () => void;
    nextSprint: () => void;
    goToCurrentSprint: () => void;
    updateSprintConfig: (updates: Partial<SprintConfig>) => void;
    isCurrentSprint: boolean;
}

/**
 * Manages sprint navigation and configuration for the kanban board.
 * Config is persisted to IDB under `${storageKey}_sprint_cfg`.
 */
export const useSprint = (storageKey: string): UseSprintReturn => {
    const [config, setConfig] = useState<SprintConfig>(DEFAULT_SPRINT_CONFIG);
    const [sprint, setSprint] = useState<Sprint>(() => getSprintForDate(new Date(), DEFAULT_SPRINT_CONFIG));

    // Load persisted config once per storage key (changes on user login/logout)
    useEffect(() => {
        get<SprintConfig>(`${storageKey}_sprint_cfg`).then(saved => {
            if (saved) {
                setConfig(saved);
                setSprint(getSprintForDate(new Date(), saved));
            } else {
                // Reset to default when key changes
                setConfig(DEFAULT_SPRINT_CONFIG);
                setSprint(getSprintForDate(new Date(), DEFAULT_SPRINT_CONFIG));
            }
        });
    }, [storageKey]);

    const prevSprint = useCallback(() => {
        setSprint(cur => {
            if (cur.number > 1) return getSprintByNumber(cur.number - 1, cur.year, config);
            // Wrap to last sprint of previous year
            const prevYear = cur.year - 1;
            return getSprintByNumber(getTotalSprintsInYear(prevYear, config), prevYear, config);
        });
    }, [config]);

    const nextSprint = useCallback(() => {
        setSprint(cur => {
            const total = getTotalSprintsInYear(cur.year, config);
            if (cur.number < total) return getSprintByNumber(cur.number + 1, cur.year, config);
            // Wrap to sprint 1 of next year
            return getSprintByNumber(1, cur.year + 1, config);
        });
    }, [config]);

    const goToCurrentSprint = useCallback(() => {
        setSprint(getSprintForDate(new Date(), config));
    }, [config]);

    const updateSprintConfig = useCallback((updates: Partial<SprintConfig>) => {
        const newConfig = { ...config, ...updates };
        setConfig(newConfig);
        set(`${storageKey}_sprint_cfg`, newConfig).catch(() => {});
        // Recalculate and jump to today's sprint with new config
        setSprint(getSprintForDate(new Date(), newConfig));
    }, [config, storageKey]);

    const todaySprint = getSprintForDate(new Date(), config);
    const isCurrentSprint = sprint.number === todaySprint.number && sprint.year === todaySprint.year;

    return {
        sprint,
        sprintConfig: config,
        prevSprint,
        nextSprint,
        goToCurrentSprint,
        updateSprintConfig,
        isCurrentSprint,
    };
};
