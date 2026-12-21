import { describe, it, expect } from 'vitest';
import {
    extractApiId,
    mergeApiTasksIntoBoard,
    reconcileCreatedTask,
    removeTaskFromBoard,
} from '@/features/apps/kanban/hooks/use-kanban-board';
import type { BoardData } from '@/features/apps/kanban/types';
import type { TaskDto } from '@/types/api';

const makeEmptyBoard = (): BoardData => ({
    tasks: {},
    columns: {
        'col-1': { id: 'col-1', title: 'TO DO', taskIds: [] },
        'col-2': { id: 'col-2', title: 'IN PROGRESS', taskIds: [] },
        'col-3': { id: 'col-3', title: 'DONE', taskIds: [] },
    },
    columnOrder: ['col-1', 'col-2', 'col-3'],
});

const makeTaskDto = (overrides: Partial<TaskDto> = {}): TaskDto => ({
    id: 42,
    title: 'Ship fix',
    priority: 'MEDIUM',
    severity: 'MEDIUM',
    stage: 'TODO',
    ...overrides,
});

describe('extractApiId', () => {
    it('extracts numeric IDs from raw numbers, numeric strings, and wrapped responses', () => {
        expect(extractApiId(42)).toBe(42);
        expect(extractApiId('42')).toBe(42);
        expect(extractApiId({ id: 42 })).toBe(42);
        expect(extractApiId({ taskId: 42 })).toBe(42);
        expect(extractApiId({ data: { id: '42' } })).toBe(42);
        expect(extractApiId({ data: 42 })).toBe(42);
        expect(extractApiId({ data: null })).toBeUndefined();
        expect(extractApiId({ message: 'created' })).toBeUndefined();
        expect(extractApiId(undefined)).toBeUndefined();
    });
});

describe('reconcileCreatedTask', () => {
    it('promotes optimistic local task in place to canonical task-api-{id}', () => {
        const board = makeEmptyBoard();
        board.tasks['task-100-1'] = {
            id: 'task-100-1',
            content: 'Ship fix',
            priority: 'Medium',
            severity: 'Minor',
            description: 'notes',
        };
        board.columns['col-1'].taskIds = ['task-100-1'];

        const reconciled = reconcileCreatedTask(board, 'task-100-1', 42);

        expect(reconciled.tasks['task-100-1']).toBeUndefined();
        expect(reconciled.tasks['task-api-42']).toMatchObject({
            id: 'task-api-42',
            apiId: 42,
            content: 'Ship fix',
            description: 'notes',
        });
        expect(reconciled.columns['col-1'].taskIds).toEqual(['task-api-42']);
    });

    it('drops the optimistic duplicate when the API refetch already inserted task-api-{id}', () => {
        const board = makeEmptyBoard();
        board.tasks['task-100-1'] = {
            id: 'task-100-1',
            content: 'Ship fix',
            priority: 'Medium',
            severity: 'Minor',
        };
        board.tasks['task-api-42'] = {
            id: 'task-api-42',
            apiId: 42,
            content: 'Ship fix',
            priority: 'Medium',
            severity: 'Minor',
        };
        board.columns['col-1'].taskIds = ['task-api-42', 'task-100-1'];

        const reconciled = reconcileCreatedTask(board, 'task-100-1', 42);

        expect(Object.keys(reconciled.tasks)).toEqual(['task-api-42']);
        expect(reconciled.columns['col-1'].taskIds).toEqual(['task-api-42']);
    });

    it('never resurrects a missing local task as a ghost object', () => {
        const board = makeEmptyBoard();
        const reconciled = reconcileCreatedTask(board, 'task-100-1', 42);
        expect(reconciled.tasks).toEqual({});
        expect(reconciled.columns['col-1'].taskIds).toEqual([]);
    });
});

describe('mergeApiTasksIntoBoard', () => {
    it('drops optimistic tasks listed in resolvedWithoutId when server response arrives', () => {
        const board = makeEmptyBoard();
        board.tasks['task-100-1'] = {
            id: 'task-100-1',
            content: 'Ship fix',
            priority: 'Medium',
            severity: 'Minor',
        };
        board.columns['col-1'].taskIds = ['task-100-1'];

        const merged = mergeApiTasksIntoBoard(
            board,
            [makeTaskDto({ id: 42, title: 'Ship fix' })],
            new Set(['task-100-1']),
        );

        expect(Object.keys(merged.tasks)).toEqual(['task-api-42']);
        expect(merged.columns['col-1'].taskIds).toEqual(['task-api-42']);
    });

    it('drops duplicate task that already has a matching apiId from server', () => {
        const board = makeEmptyBoard();
        board.tasks['task-100-1'] = {
            id: 'task-100-1',
            apiId: 42,
            content: 'Ship fix',
            priority: 'Medium',
            severity: 'Minor',
        };
        board.columns['col-1'].taskIds = ['task-100-1'];

        const merged = mergeApiTasksIntoBoard(board, [makeTaskDto({ id: 42 })]);

        expect(Object.keys(merged.tasks)).toEqual(['task-api-42']);
        expect(merged.columns['col-1'].taskIds).toEqual(['task-api-42']);
    });
});

describe('removeTaskFromBoard', () => {
    it('removes the task from both tasks map and its column', () => {
        const board = makeEmptyBoard();
        board.tasks['task-100-1'] = {
            id: 'task-100-1',
            content: 'Failed task',
            priority: 'Medium',
            severity: 'Minor',
        };
        board.columns['col-1'].taskIds = ['task-100-1'];

        const next = removeTaskFromBoard(board, 'task-100-1');

        expect(next.tasks).toEqual({});
        expect(next.columns['col-1'].taskIds).toEqual([]);
    });
});
