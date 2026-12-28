import { describe, it, expect } from 'vitest';
import type { NodeData, Connection } from '@/features/timeline/types';
import {
    parseEventTimestamp,
    sortChronicleNodes,
    groupNodesByYear,
    buildNodeConnectionsMap,
    getAvailableYears,
} from '@/features/apps/conspiracy-map/utils/chronicle';

const makeNode = (
    id: number,
    year: string,
    fullDate: string,
    overrides?: Partial<NodeData>,
): NodeData => ({
    id,
    title: `Event ${id}`,
    year,
    fullDate,
    boardX: 0,
    boardY: 0,
    lat: 0,
    lng: 0,
    color: '#b91c1c',
    note: `Note ${id}`,
    description: `Description ${id}`,
    images: [],
    location: `City ${id}`,
    status: 'DECLASSIFIED',
    ...overrides,
});

describe('chronicle utilities', () => {
    describe('parseEventTimestamp', () => {
        it('parses DD MMM YYYY strings accurately', () => {
            expect(
                parseEventTimestamp({ fullDate: '14 OCT 2019', year: '2019' }),
            ).toBe(Date.UTC(2019, 9, 14));
            expect(
                parseEventTimestamp({ fullDate: '02 FEB 2020', year: '2020' }),
            ).toBe(Date.UTC(2020, 1, 2));
        });

        it('parses ISO dates', () => {
            expect(
                parseEventTimestamp({ fullDate: '2023-11-15', year: '2023' }),
            ).toBe(Date.parse('2023-11-15'));
        });

        it('places PRESENT DAY after any historical date', () => {
            const present = parseEventTimestamp({
                fullDate: 'PRESENT DAY',
                year: '2024',
            });
            const historical = parseEventTimestamp({
                fullDate: '31 DEC 2099',
                year: '2099',
            });
            expect(present).toBeGreaterThan(historical);
        });

        it('falls back to year when fullDate is empty or unparseable', () => {
            expect(
                parseEventTimestamp({ fullDate: 'unknown', year: '2022' }),
            ).toBe(Date.UTC(2022, 0, 1));
        });
    });

    describe('sortChronicleNodes', () => {
        const nodes = [
            makeNode(6, '2024', 'PRESENT DAY'),
            makeNode(7, '2023', '15 NOV 2023'),
            makeNode(1, '2019', '14 OCT 2019'),
            makeNode(5, '2023', '01 JAN 2023'),
        ];

        it('sorts ascending chronologically including multiple events in the same year', () => {
            const sorted = sortChronicleNodes(nodes, 'asc');
            expect(sorted.map(n => n.id)).toEqual([1, 5, 7, 6]);
        });

        it('sorts descending chronologically', () => {
            const sorted = sortChronicleNodes(nodes, 'desc');
            expect(sorted.map(n => n.id)).toEqual([6, 7, 5, 1]);
        });
    });

    describe('groupNodesByYear', () => {
        it('groups sorted events by year and aggregates unique locations and evidence counts', () => {
            const nodes = [
                makeNode(1, '2023', '15 NOV 2023', {
                    location: 'Copenhagen',
                    images: [{ url: 'a.jpg' }, { url: 'b.jpg' }],
                }),
                makeNode(2, '2023', '01 JAN 2023', {
                    location: 'Ho Chi Minh City',
                    images: [{ url: 'c.jpg' }],
                }),
                makeNode(3, '2019', '14 OCT 2019', {
                    location: 'Ho Chi Minh City',
                    images: [],
                }),
            ];

            const groups = groupNodesByYear(nodes, 'asc');
            expect(groups).toHaveLength(2);
            expect(groups[0].year).toBe('2019');
            expect(groups[0].nodes.map(n => n.id)).toEqual([3]);
            expect(groups[0].evidenceCount).toBe(0);

            expect(groups[1].year).toBe('2023');
            expect(groups[1].nodes.map(n => n.id)).toEqual([2, 1]);
            expect(groups[1].locations).toEqual([
                'Ho Chi Minh City',
                'Copenhagen',
            ]);
            expect(groups[1].evidenceCount).toBe(3);
        });
    });

    describe('buildNodeConnectionsMap', () => {
        it('maps incoming and outgoing links and ignores self-loops or unknown ids', () => {
            const nodes = [
                makeNode(1, '2019', '14 OCT 2019'),
                makeNode(2, '2020', '02 FEB 2020'),
                makeNode(3, '2021', '15 JUN 2021'),
            ];
            const connections: Connection[] = [
                { from: 1, to: 2 },
                { from: 1, to: 2 }, // duplicate
                { from: 2, to: 3 },
                { from: 2, to: 2 }, // self-loop
                { from: 2, to: 999 }, // missing node
            ];

            const map = buildNodeConnectionsMap(nodes, connections);
            expect(map.get(1)?.outgoing.map(n => n.id)).toEqual([2]);
            expect(map.get(1)?.incoming).toEqual([]);
            expect(map.get(2)?.incoming.map(n => n.id)).toEqual([1]);
            expect(map.get(2)?.outgoing.map(n => n.id)).toEqual([3]);
            expect(map.get(3)?.incoming.map(n => n.id)).toEqual([2]);
        });
    });

    describe('getAvailableYears', () => {
        it('merges dynamic node years with base years and keeps All first', () => {
            const years = getAvailableYears(
                [{ year: '2018' }, { year: '2026' }, { year: '2023' }],
                ['All', '2023', '2024'],
            );
            expect(years).toEqual(['All', '2018', '2023', '2024', '2026']);
        });
    });
});
