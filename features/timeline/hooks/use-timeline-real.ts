/**
 * Real API adapter for timeline data.
 *
 * Maps LifeEventDto → NodeData consumed by ConspiracyMap.
 *
 * ⚠️ Missing API capabilities (backend work needed):
 *   - GET /life-event should include `mediaHighlights` metadata objects
 *     (S3 URLs, name, contentType, etc.); mapped when present, empty otherwise.
 *   - There is no endpoint for node connections.  A sequential connection chain
 *     (sorted by fullDate) is generated on the client as a fallback.
 *   - boardX / boardY (canvas board positions) are not persisted to the backend;
 *     they are auto-derived from the list index with a staggered grid layout.
 */

import { useMemo } from 'react';
import { useLifeEvents } from '@/services/hooks/use-life-event';
import type { LifeEventDto, MediaHighlightInformation } from '@/types/api';
import { isVideoEvidence, type NodeData, type Connection, type EvidenceImage } from '../types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Staggered 3-column grid layout for board view (no backend positions). */
function deriveBoardPosition(index: number): { boardX: number; boardY: number } {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const xOffsets = [80, 430, 780];
    return {
        boardX: xOffsets[col] + (row % 2 === 1 ? 175 : 0),
        boardY: 80 + row * 280,
    };
}

export function mapMediaHighlights(items?: MediaHighlightInformation[]): EvidenceImage[] {
    if (!items?.length) return [];
    return items.map(item => ({
        url: item.url,
        caption: item.name,
        isHighlight: item.highlight,
        contentType: item.contentType,
        mediaType: isVideoEvidence({
            url: item.url,
            contentType: item.contentType,
        })
            ? 'video'
            : 'image',
        gps: item.gps ? { lat: item.gps.x, lng: item.gps.y } : undefined,
    }));
}

function mapDto(dto: LifeEventDto, index: number): NodeData {
    const pos = deriveBoardPosition(index);
    return {
        id: dto.id,
        title: dto.title,
        year: dto.year,
        boardX: pos.boardX,
        boardY: pos.boardY,
        lat: dto.latitude,
        lng: dto.longitude,
        color: dto.color,
        note: dto.note,
        description: dto.description,
        images: mapMediaHighlights(dto.mediaHighlights),
        fullDate: dto.fullDate,
        location: dto.location,
        status: dto.status,
    };
}

function buildSequentialConnections(nodes: NodeData[]): Connection[] {
    if (nodes.length < 2) return [];
    // Sort by fullDate (ISO strings are lexicographically sortable) then by id as tie-breaker
    const sorted = [...nodes].sort((a, b) => {
        const yearCmp = a.year.localeCompare(b.year);
        if (yearCmp !== 0) return yearCmp;
        return a.id - b.id;
    });
    return sorted.slice(0, -1).map((n, i) => ({ from: n.id, to: sorted[i + 1].id }));
}

// ---------------------------------------------------------------------------
// Hooks (same signatures as use-timeline-mock.ts)
// ---------------------------------------------------------------------------

export const useNodes = () => {
    const { data: response, isLoading, isError, error } = useLifeEvents();

    const data = useMemo(
        () => response?.rows.map((dto, i) => mapDto(dto, i)),
        [response],
    );

    return { data, isLoading, isError, error };
};

export const useConnections = () => {
    const { data: response, isLoading } = useLifeEvents();

    const data = useMemo(() => {
        if (!response) return undefined;
        const nodes = response.rows.map((dto, i) => mapDto(dto, i));
        return buildSequentialConnections(nodes);
    }, [response]);

    return { data, isLoading };
};

export const useCreateNode = () => {
    // Direct node creation through this hook is not supported with the real API.
    // Use the EventEditor window (EVIDENCE_LOCKER.EXE) which calls useCreateLifeEvent.
    return {
        mutateAsync: async (_node: Omit<NodeData, 'id'>): Promise<NodeData> => {
            throw new Error('Use the Evidence Locker (EventEditor) to create timeline nodes.');
        },
        isPending: false,
    };
};
