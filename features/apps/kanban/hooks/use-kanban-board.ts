import { useState, useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { DropResult } from '@hello-pangea/dnd';
import { get, set } from 'idb-keyval';
import { useOSStore } from '@/features/os/stores/os-store';
import { BLOG_POSTS } from '@/features/apps/blog/data';
import {
    kanbanKeys,
    useCreateTask,
    useDeleteTask,
    useChangeTaskStage,
    useChangeTaskPriority,
    useChangeTaskSeverity,
    useUpdateTaskRemainingTime,
    useSyncTaskSpentTime,
    useLinkBlogPost,
    useSetEstimateTime,
    useKanbanTasks,
} from '@/services/hooks/use-kanban';
import type { KanbanPriority, KanbanSeverity, KanbanStage, TaskDto } from '@/types/api';
import { BoardData, Task, INITIAL_DATA, SortKey, GroupBy, Priority, Severity } from '../types';
import { useSprint } from './use-sprint';

// ── Constants ───────────────────────────────────────────────────────────────

const GUEST_IDB_KEY = 'flow_board_data_guest';

/** Empty board shown to authenticated users on first login — no demo clutter. */
const EMPTY_BOARD: BoardData = {
    tasks: {},
    columns: {
        'col-1': { id: 'col-1', title: 'TO DO', taskIds: [] },
        'col-2': { id: 'col-2', title: 'IN PROGRESS', taskIds: [] },
        'col-3': { id: 'col-3', title: 'DONE', taskIds: [] },
    },
    columnOrder: ['col-1', 'col-2', 'col-3'],
};

// ── Enum converters ─────────────────────────────────────────────────────────

const toApiPriority = (p: Priority): KanbanPriority => p.toUpperCase() as KanbanPriority;

const toApiSeverity = (s: Severity): KanbanSeverity => {
    const map: Record<Severity, KanbanSeverity> = {
        Critical: 'CRITICAL',
        Major: 'HIGH',
        Minor: 'MEDIUM',
    };
    return map[s];
};

const toApiStage = (columnTitle: string): KanbanStage => {
    const map: Record<string, KanbanStage> = {
        'BACKLOG': 'BACKLOG',
        'TO DO': 'TODO',
        'TODO': 'TODO',
        'IN PROGRESS': 'IN_PROGRESS',
        'BLOCKED': 'BLOCKED',
        'REVIEW': 'REVIEW',
        'DONE': 'DONE',
    };
    return map[columnTitle.toUpperCase()] ?? 'TODO';
};

// ── API → local converters ───────────────────────────────────────────────────

const fromApiPriority = (p: KanbanPriority): Priority => {
    const map: Record<KanbanPriority, Priority> = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
    return map[p] ?? 'Medium';
};

const fromApiSeverity = (s: KanbanSeverity): Severity => {
    const map: Record<KanbanSeverity, Severity> = { CRITICAL: 'Critical', HIGH: 'Major', MEDIUM: 'Minor', LOW: 'Minor' };
    return map[s] ?? 'Minor';
};

/** Which local column ID a given API stage belongs to. */
const stageToColumnId = (stage: KanbanStage): string => {
    if (stage === 'DONE') return 'col-3';
    if (stage === 'IN_PROGRESS' || stage === 'BLOCKED' || stage === 'REVIEW') return 'col-2';
    return 'col-1'; // BACKLOG, TODO
};

/** Convert a TaskDto from the API into a local Task, preserving stable id `task-api-{id}`. */
const mapApiTaskToLocal = (dto: TaskDto): Task => ({
    id: `task-api-${dto.id}`,
    apiId: dto.id,
    content: dto.title,
    priority: fromApiPriority(dto.priority),
    severity: fromApiSeverity(dto.severity),
    description: dto.description,
    estimateSeconds: dto.estimatedTime?.seconds,
    remainingSeconds: dto.remainingTime?.seconds,
    spentSeconds: dto.spentTime?.seconds,
    linkedBlogId: dto.relatedBlogPost?.uuid,
    linkedBlogApiId: dto.relatedBlogPost?.id,
});

/**
 * Remove a task from `tasks` and from every column's `taskIds`.
 */
export const removeTaskFromBoard = (current: BoardData, taskId: string): BoardData => {
    const nextTasks = { ...current.tasks };
    delete nextTasks[taskId];
    const nextColumns: BoardData['columns'] = {};
    for (const [colId, col] of Object.entries(current.columns)) {
        nextColumns[colId] = col.taskIds.includes(taskId)
            ? { ...col, taskIds: col.taskIds.filter(id => id !== taskId) }
            : col;
    }
    return { ...current, tasks: nextTasks, columns: nextColumns };
};

/**
 * Reconcile an optimistic local task with its server-assigned `apiId`.
 * - If `task-api-{apiId}` already exists (refetch arrived first), simply remove `localId`.
 * - Otherwise promote `localId` in place to the canonical `task-api-{apiId}` key.
 * - Never resurrects a removed `localId` as a partial `{ apiId }` ghost entry.
 */
export const reconcileCreatedTask = (
    current: BoardData,
    localId: string,
    apiId: number,
): BoardData => {
    const canonicalId = `task-api-${apiId}`;
    const localTask = current.tasks[localId];
    const existingCanonical = current.tasks[canonicalId];

    // Refetch already added the canonical server task — just drop the optimistic copy.
    if (existingCanonical) {
        return removeTaskFromBoard(current, localId);
    }

    // Optimistic task was already removed — don't resurrect a ghost task.
    if (!localTask) {
        return current;
    }

    const nextTasks = { ...current.tasks };
    delete nextTasks[localId];
    nextTasks[canonicalId] = { ...localTask, id: canonicalId, apiId };

    const nextColumns: BoardData['columns'] = {};
    for (const [colId, col] of Object.entries(current.columns)) {
        nextColumns[colId] = col.taskIds.includes(localId)
            ? { ...col, taskIds: col.taskIds.map(id => (id === localId ? canonicalId : id)) }
            : col;
    }

    return { ...current, tasks: nextTasks, columns: nextColumns };
};

/**
 * Merge API tasks into an existing board.
 * - API tasks are placed in columns based on their stage under canonical key `task-api-{id}`.
 * - Existing local tasks that have no `apiId` are kept UNLESS they are listed in `resolvedWithoutId`
 *   (optimistic creates whose API call succeeded without returning an ID — now superseded by server state).
 * - Existing local tasks whose `apiId` matches an API task get replaced by the canonical server entry.
 */
export const mergeApiTasksIntoBoard = (
    current: BoardData,
    apiTasks: TaskDto[],
    resolvedWithoutId: ReadonlySet<string> = new Set(),
): BoardData => {
    // Build a clean board with empty columns
    const merged: BoardData = {
        tasks: {},
        columns: {
            'col-1': { id: 'col-1', title: 'TO DO', taskIds: [] },
            'col-2': { id: 'col-2', title: 'IN PROGRESS', taskIds: [] },
            'col-3': { id: 'col-3', title: 'DONE', taskIds: [] },
        },
        columnOrder: ['col-1', 'col-2', 'col-3'],
    };

    // Add all API tasks first
    for (const dto of apiTasks) {
        if (dto.deleted) continue;
        const localId = `task-api-${dto.id}`;

        // Preserve local edits (description, estimate) if idb has a more up-to-date version
        const existing = current.tasks[localId]
            ?? Object.values(current.tasks).find(t => t.apiId === dto.id);

        const task = mapApiTaskToLocal(dto);
        // Prefer IDB description / estimate if set locally (user may have typed before API syncs)
        if (existing?.description && !dto.description) task.description = existing.description;
        if (existing?.estimateSeconds && !dto.estimatedTime?.seconds) task.estimateSeconds = existing.estimateSeconds;

        merged.tasks[localId] = task;
        merged.columns[stageToColumnId(dto.stage)].taskIds.push(localId);
    }

    // Preserve any purely local tasks (no apiId) that aren't superseded optimistic creates
    for (const [id, task] of Object.entries(current.tasks)) {
        if (!task.apiId && !merged.tasks[id] && !resolvedWithoutId.has(id)) {
            merged.tasks[id] = task;
            // Put in the same column it was in before
            const colId = Object.keys(current.columns).find(cid =>
                current.columns[cid].taskIds.includes(id)
            ) ?? 'col-1';
            merged.columns[colId]?.taskIds.push(id);
        }
    }

    return merged;
};

/** Extract numeric task ID from API response — handles raw number, numeric string, {id}, {taskId}, and ApiResponse wrappers. */
export const extractApiId = (raw: unknown): number | undefined => {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) return Number(raw.trim());
    if (raw && typeof raw === 'object') {
        const obj = raw as Record<string, unknown>;
        const directId = extractApiId(obj.id);
        if (directId !== undefined) return directId;
        const taskId = extractApiId(obj.taskId);
        if (taskId !== undefined) return taskId;
        // Unwrap ApiResponse wrapper: { status, message, success, data: <actual value> }
        if (obj.data !== undefined) return extractApiId(obj.data);
    }
    return undefined;
};

// ── Hook ────────────────────────────────────────────────────────────────────

export const useKanbanBoard = () => {
    const queryClient = useQueryClient();
    const { currentUser, spawnWindow } = useOSStore();

    const isGuest = !currentUser || currentUser.type === 'guest';
    const isAdmin = currentUser?.type === 'admin';
    // Any authenticated user (admin or regular user) can interact with the board via the API.
    // Only unauthenticated guests are read-only.
    const isReadOnly = isGuest;

    // Per-user IDB key — guests share a demo key, authenticated users get their own
    const idbKey = isGuest ? GUEST_IDB_KEY : `flow_board_data_${currentUser!.id}`;

    // ── Sprint management ────────────────────────────────────────────────────
    const sprintStorageKey = isGuest ? 'flow_sprint_guest' : `flow_sprint_${currentUser!.id}`;
    const sprintHook = useSprint(sprintStorageKey);
    const { sprint } = sprintHook;

    const [data, setData] = useState<BoardData>(isGuest ? INITIAL_DATA : EMPTY_BOARD);
    const [newTaskContent, setNewTaskContent] = useState('');
    const [activeColInput, setActiveColInput] = useState<string | null>(null);
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [sortKey, setSortKey] = useState<SortKey>('priority');
    const [groupBy, setGroupBy] = useState<GroupBy>('none');

    const idbSyncTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const localTaskCounterRef = useRef(0);
    // Tracks optimistic task IDs whose create API succeeded without returning an apiId,
    // so the next API merge drops them instead of keeping duplicates alongside server tasks.
    const resolvedWithoutIdRef = useRef<Set<string>>(new Set());
    // Always-current snapshot of data — lets updateTask avoid a stale closure
    const dataRef = useRef(data);
    useEffect(() => { dataRef.current = data; }, [data]);

    // ── API mutations ────────────────────────────────────────────────────────
    const createTaskMutation = useCreateTask();
    const deleteTaskMutation = useDeleteTask();
    const changeStage = useChangeTaskStage();
    const changePriority = useChangeTaskPriority();
    const changeSeverity = useChangeTaskSeverity();
    const updateRemainingTime = useUpdateTaskRemainingTime();
    const syncSpentTime = useSyncTaskSpentTime();
    const linkBlogPost = useLinkBlogPost();
    const setEstimateTime = useSetEstimateTime();

    // ── API task list (authenticated users only) ─────────────────────────────
    // Filtered to the active sprint window; query key changes when sprint navigates
    const sprintQuery = !isGuest ? {
        fromTime: sprint.startDate.toISOString(),
        toTime: sprint.endDate.toISOString(),
    } : {};
    const {
        data: apiTasksResponse,
        isLoading: apiTasksLoading,
        isSuccess: apiTasksSucceeded,
    } = useKanbanTasks(sprintQuery, !isGuest);

    // ── Load board from per-user IDB key ─────────────────────────────────────
    useEffect(() => {
        let cancelled = false;
        setIsLoading(true);
        const fallback = isGuest ? INITIAL_DATA : EMPTY_BOARD;

        get<string>(idbKey)
            .then(saved => {
                if (!cancelled) {
                    setData(saved ? JSON.parse(saved) : fallback);
                    setIsLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setData(fallback);
                    setIsLoading(false);
                }
            });

        return () => { cancelled = true; };
    }, [idbKey]); // re-runs when user logs in/out

    // ── Merge API tasks once they load (authenticated users) ─────────────────
    // When the TanStack Query succeeds, rebuild the board from the API response
    // so dragging/editing reflects the server state. IDB acts as a read-through cache.
    useEffect(() => {
        if (!apiTasksSucceeded || isGuest || !apiTasksResponse) return;
        const apiTasks = apiTasksResponse.rows ?? [];
        const resolved = new Set(resolvedWithoutIdRef.current);
        resolvedWithoutIdRef.current.clear();
        setData(current => mergeApiTasksIntoBoard(current, apiTasks, resolved));
        // Let isLoading stay false — apiTasksLoading is shown separately
    }, [apiTasksSucceeded, apiTasksResponse, isGuest]);

    // ── Persist to per-user IDB key on every data change ─────────────────────
    useEffect(() => {
        if (isLoading) return;
        if (idbSyncTimeout.current) clearTimeout(idbSyncTimeout.current);
        // idbKey captured via closure — intentionally not in deps to avoid
        // writing old data to a new key on login (isLoading gate handles this)
        idbSyncTimeout.current = setTimeout(() => {
            set(idbKey, JSON.stringify(data)).catch(() => {});
        }, 300);
    }, [data, isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Drag & drop ──────────────────────────────────────────────────────────
    const onDragEnd = (result: DropResult) => {
        if (isReadOnly) return;

        const { destination, source, draggableId } = result;
        if (!destination) return;
        if (destination.droppableId === source.droppableId && destination.index === source.index) return;

        const start = data.columns[source.droppableId];
        const finish = data.columns[destination.droppableId];

        if (start === finish) {
            const newTaskIds = Array.from(start.taskIds);
            newTaskIds.splice(source.index, 1);
            newTaskIds.splice(destination.index, 0, draggableId);
            setData(prev => ({
                ...prev,
                columns: { ...prev.columns, [start.id]: { ...start, taskIds: newTaskIds } },
            }));
            return;
        }

        // Cross-column move → fire stage API for authenticated admins
        const task = data.tasks[draggableId];
        if (!isGuest && task?.apiId) {
            changeStage.mutate({ taskId: task.apiId, stage: toApiStage(finish.title) });
        }

        const startTaskIds = Array.from(start.taskIds);
        startTaskIds.splice(source.index, 1);
        const finishTaskIds = Array.from(finish.taskIds);
        finishTaskIds.splice(destination.index, 0, draggableId);

        setData(prev => ({
            ...prev,
            columns: {
                ...prev.columns,
                [start.id]: { ...start, taskIds: startTaskIds },
                [finish.id]: { ...finish, taskIds: finishTaskIds },
            },
        }));
    };

    // ── Add task ─────────────────────────────────────────────────────────────
    const addTask = (columnId: string, content: string = newTaskContent) => {
        const val = content.trim();
        if (!val || isReadOnly) return;

        localTaskCounterRef.current += 1;
        const localId = `task-${Date.now()}-${localTaskCounterRef.current}`;
        const newTask: Task = {
            id: localId,
            content: val,
            priority: 'Medium',
            severity: 'Minor',
            description: '',
        };

        setData(prev => {
            const column = prev.columns[columnId];
            return {
                ...prev,
                tasks: { ...prev.tasks, [localId]: newTask },
                columns: { ...prev.columns, [columnId]: { ...column, taskIds: [...column.taskIds, localId] } },
            };
        });

        if (!isGuest) {
            createTaskMutation.mutate(
                { title: val, priority: toApiPriority('Medium'), severity: toApiSeverity('Minor') },
                {
                    onSuccess: (res) => {
                        const apiId = extractApiId(res);
                        if (apiId !== undefined) {
                            const canonicalId = `task-api-${apiId}`;
                            setData(prev => reconcileCreatedTask(prev, localId, apiId));
                            setSelectedTaskId(prev => (prev === localId ? canonicalId : prev));
                        } else {
                            // Server didn't return an ID — drop this optimistic entry once
                            // the refreshed task list arrives from the API.
                            resolvedWithoutIdRef.current.add(localId);
                            queryClient.invalidateQueries({ queryKey: kanbanKeys.all });
                        }
                    },
                    onError: () => {
                        setData(prev => removeTaskFromBoard(prev, localId));
                        setSelectedTaskId(prev => (prev === localId ? null : prev));
                        toast.error('Failed to save task to server.');
                    },
                }
            );
        }

        setNewTaskContent('');
        setActiveColInput(null);
    };

    // ── Delete task ──────────────────────────────────────────────────────────
    const deleteTask = (taskId: string, columnId: string) => {
        if (isReadOnly) return;

        const task = data.tasks[taskId];

        setData(prev => {
            const column = prev.columns[columnId];
            const newTaskIds = column.taskIds.filter(id => id !== taskId);
            const newTasks = { ...prev.tasks };
            delete newTasks[taskId];
            return {
                ...prev,
                tasks: newTasks,
                columns: { ...prev.columns, [columnId]: { ...column, taskIds: newTaskIds } },
            };
        });

        if (!isGuest && task?.apiId) {
            deleteTaskMutation.mutate(task.apiId, {
                onError: () => toast.error('Failed to delete task on server.'),
            });
        }

        if (selectedTaskId === taskId) setSelectedTaskId(null);
    };

    // ── Update task ──────────────────────────────────────────────────────────
    // Local state always updates (important for timer sync for all user types).
    // API mutations only fire when the user is authenticated AND the task has an apiId.
    const updateTask = useCallback((taskId: string, updates: Partial<Task>) => {
        // Always persist to local state (timer, descriptions, etc. work for everyone)
        setData(prev => ({
            ...prev,
            tasks: { ...prev.tasks, [taskId]: { ...prev.tasks[taskId], ...updates } }
        }));

        if (isGuest) return;

        const apiId = dataRef.current.tasks[taskId]?.apiId;
        if (!apiId) return;

        if (updates.priority !== undefined) {
            changePriority.mutate({ taskId: apiId, priority: toApiPriority(updates.priority) });
        }
        if (updates.severity !== undefined) {
            changeSeverity.mutate({ taskId: apiId, severity: toApiSeverity(updates.severity) });
        }
        if (updates.remainingSeconds !== undefined) {
            updateRemainingTime.mutate({ taskId: apiId, seconds: updates.remainingSeconds });
        }
        if (updates.spentSeconds !== undefined) {
            syncSpentTime.mutate({ taskId: apiId, seconds: updates.spentSeconds });
        }
        if (updates.estimateSeconds !== undefined) {
            setEstimateTime.mutate({ taskId: apiId, seconds: updates.estimateSeconds });
        }
        if (updates.linkedBlogApiId !== undefined) {
            linkBlogPost.mutate({ taskId: apiId, blogPostId: updates.linkedBlogApiId });
        }
    }, [isGuest, changePriority, changeSeverity, updateRemainingTime, syncSpentTime, setEstimateTime, linkBlogPost]);

    // ── Reset board ──────────────────────────────────────────────────────────
    const resetBoard = () => {
        if (isReadOnly) return;
        setData(isGuest ? INITIAL_DATA : EMPTY_BOARD);
        toast.info('Board reset to default.');
    };

    // ── Open linked blog ─────────────────────────────────────────────────────
    // Supports both legacy local IDs (from BLOG_POSTS) and API UUIDs.
    const openBlog = (blogId: string, title?: string) => {
        const localBlog = BLOG_POSTS.find(p => p.id === blogId);
        if (localBlog) {
            spawnWindow('blog', {
                title: localBlog.title,
                content: [{ type: 'blog-news', postId: localBlog.id }],
            });
        } else {
            // API blog (UUID) — open blog window at home, user navigates to the post
            spawnWindow('blog', {
                title: title ?? 'Blog',
                content: [{ type: 'blog-news' }],
            });
        }
    };

    return {
        data,
        isLoading: isLoading || (!isGuest && apiTasksLoading),
        isGuest,
        isAdmin,
        newTaskContent,
        setNewTaskContent,
        activeColInput,
        setActiveColInput,
        selectedTaskId,
        setSelectedTaskId,
        isReadOnly,
        sortKey,
        setSortKey,
        groupBy,
        setGroupBy,
        onDragEnd,
        addTask,
        deleteTask,
        updateTask,
        resetBoard,
        openBlog,
        // Sprint
        sprint: sprintHook.sprint,
        sprintConfig: sprintHook.sprintConfig,
        prevSprint: sprintHook.prevSprint,
        nextSprint: sprintHook.nextSprint,
        goToCurrentSprint: sprintHook.goToCurrentSprint,
        updateSprintConfig: sprintHook.updateSprintConfig,
        isCurrentSprint: sprintHook.isCurrentSprint,
    };
};

