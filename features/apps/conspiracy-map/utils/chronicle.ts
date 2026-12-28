import type { NodeData, Connection } from '@/features/timeline/types';

export type ChronicleSortOrder = 'asc' | 'desc';

export interface ChronicleYearGroup {
    year: string;
    nodes: NodeData[];
    locations: string[];
    evidenceCount: number;
}

export interface NodeConnectionLinks {
    incoming: NodeData[];
    outgoing: NodeData[];
}

const MONTH_MAP: Record<string, number> = {
    JAN: 0,
    JANUARY: 0,
    FEB: 1,
    FEBRUARY: 1,
    MAR: 2,
    MARCH: 2,
    APR: 3,
    APRIL: 3,
    MAY: 4,
    JUN: 5,
    JUNE: 5,
    JUL: 6,
    JULY: 6,
    AUG: 7,
    AUGUST: 7,
    SEP: 8,
    SEPT: 8,
    SEPTEMBER: 8,
    OCT: 9,
    OCTOBER: 9,
    NOV: 10,
    NOVEMBER: 10,
    DEC: 11,
    DECEMBER: 11,
};

/**
 * Parse a timeline node's date into a sortable UTC timestamp.
 * Handles:
 *  - "PRESENT DAY" / "PRESENT" / "ONGOING" -> always sorts as the latest event
 *  - "14 OCT 2019" / "OCT 2019"
 *  - ISO dates ("2023-11-15" / "2023-11-15T10:00:00Z")
 *  - Fallback to the numeric `year` field
 */
export function parseEventTimestamp(
    node: Pick<NodeData, 'fullDate' | 'year'>,
): number {
    const raw = (node.fullDate || '').trim();
    const upper = raw.toUpperCase();

    if (upper === 'PRESENT DAY' || upper === 'PRESENT' || upper === 'NOW') {
        return Number.MAX_SAFE_INTEGER;
    }

    // Match "14 OCT 2019" or "14 OCTOBER 2019"
    const dmyMatch = upper.match(/^(\d{1,2})\s+([A-Z]+)\s+(\d{4})$/);
    if (dmyMatch) {
        const day = parseInt(dmyMatch[1], 10);
        const month = MONTH_MAP[dmyMatch[2]];
        const year = parseInt(dmyMatch[3], 10);
        if (month !== undefined && !Number.isNaN(day) && !Number.isNaN(year)) {
            return Date.UTC(year, month, day);
        }
    }

    // Match "OCT 2019" or "OCTOBER 2019"
    const myMatch = upper.match(/^([A-Z]+)\s+(\d{4})$/);
    if (myMatch) {
        const month = MONTH_MAP[myMatch[1]];
        const year = parseInt(myMatch[2], 10);
        if (month !== undefined && !Number.isNaN(year)) {
            return Date.UTC(year, month, 1);
        }
    }

    // Match ISO date or standard parseable date string
    if (raw) {
        const parsed = Date.parse(raw);
        if (!Number.isNaN(parsed)) {
            return parsed;
        }
    }

    // Fallback to year field
    const fallbackYear = parseInt(node.year, 10);
    if (!Number.isNaN(fallbackYear)) {
        return Date.UTC(fallbackYear, 0, 1);
    }

    return 0;
}

/**
 * Sort timeline nodes chronologically (ascending or descending) with deterministic ID tie-breaking.
 */
export function sortChronicleNodes(
    nodes: NodeData[],
    order: ChronicleSortOrder = 'asc',
): NodeData[] {
    const direction = order === 'asc' ? 1 : -1;
    return [...nodes].sort((a, b) => {
        const timeA = parseEventTimestamp(a);
        const timeB = parseEventTimestamp(b);
        if (timeA !== timeB) {
            return (timeA - timeB) * direction;
        }
        const yearCmp = a.year.localeCompare(b.year);
        if (yearCmp !== 0) {
            return yearCmp * direction;
        }
        return (a.id - b.id) * direction;
    });
}

/**
 * Group chronologically sorted timeline nodes by year chapter,
 * computing chapter locations and evidence totals.
 */
export function groupNodesByYear(
    nodes: NodeData[],
    order: ChronicleSortOrder = 'asc',
): ChronicleYearGroup[] {
    const sorted = sortChronicleNodes(nodes, order);
    const groupsMap = new Map<string, NodeData[]>();

    for (const node of sorted) {
        const key = node.year || 'Unknown';
        const existing = groupsMap.get(key);
        if (existing) {
            existing.push(node);
        } else {
            groupsMap.set(key, [node]);
        }
    }

    return Array.from(groupsMap.entries()).map(([year, groupNodes]) => {
        const locationSet = new Set<string>();
        let evidenceCount = 0;

        for (const n of groupNodes) {
            if (n.location?.trim()) {
                locationSet.add(n.location.trim());
            }
            evidenceCount += n.images?.length ?? 0;
        }

        return {
            year,
            nodes: groupNodes,
            locations: Array.from(locationSet),
            evidenceCount,
        };
    });
}

/**
 * Build a lookup map of incoming and outgoing dossier links for every node.
 */
export function buildNodeConnectionsMap(
    nodes: NodeData[],
    connections: Connection[],
): Map<number, NodeConnectionLinks> {
    const byId = new Map<number, NodeData>(nodes.map(n => [n.id, n]));
    const result = new Map<number, NodeConnectionLinks>();

    const ensure = (id: number): NodeConnectionLinks => {
        let entry = result.get(id);
        if (!entry) {
            entry = { incoming: [], outgoing: [] };
            result.set(id, entry);
        }
        return entry;
    };

    for (const conn of connections) {
        const fromNode = byId.get(conn.from);
        const toNode = byId.get(conn.to);
        if (!fromNode || !toNode || conn.from === conn.to) continue;

        const fromEntry = ensure(conn.from);
        if (!fromEntry.outgoing.some(n => n.id === toNode.id)) {
            fromEntry.outgoing.push(toNode);
        }

        const toEntry = ensure(conn.to);
        if (!toEntry.incoming.some(n => n.id === fromNode.id)) {
            toEntry.incoming.push(fromNode);
        }
    }

    return result;
}

/**
 * Merge static baseline years with any dynamic years present in timeline nodes.
 * Always keeps 'All' first followed by ascending sorted years.
 */
export function getAvailableYears(
    nodes: Pick<NodeData, 'year'>[],
    baseYears: readonly string[],
): string[] {
    const yearSet = new Set<string>();
    for (const y of baseYears) {
        if (y !== 'All') yearSet.add(y);
    }
    for (const n of nodes) {
        if (n.year?.trim()) yearSet.add(n.year.trim());
    }
    const sortedYears = Array.from(yearSet).sort((a, b) => a.localeCompare(b));
    return ['All', ...sortedYears];
}
