import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KanbanApi } from '../api/kanban.api';
import type {
    DefaultCreationTaskDto,
    KanbanPriority,
    KanbanSeverity,
    KanbanStage,
    TaskBoardQuery,
    TaskHistoryQuery,
} from '@/types/api';

// ── Query Keys ──────────────────────────────────────────────────────────────

export const kanbanKeys = {
    all: ['kanban'] as const,
    tasks: (query?: Partial<TaskBoardQuery>) => [...kanbanKeys.all, 'tasks', query ?? {}] as const,
    task: (taskId: number) => [...kanbanKeys.all, 'task', taskId] as const,
    taskHistory: (taskId: number) => [...kanbanKeys.all, 'history', taskId] as const,
};

// ── Query Hooks ─────────────────────────────────────────────────────────────

/** Fetch all tasks from the API. Only enabled for authenticated users. */
export const useKanbanTasks = (query: Partial<TaskBoardQuery> = {}, enabled = true) => {
    return useQuery({
        queryKey: kanbanKeys.tasks(query),
        queryFn: () => KanbanApi.getTasks(query),
        enabled,
        staleTime: 30_000, // 30s — board data doesn't change that fast
    });
};

/** Fetch a single task by its API id. */
export const useKanbanTask = (taskId: number, enabled = true) => {
    return useQuery({
        queryKey: kanbanKeys.task(taskId),
        queryFn: () => KanbanApi.getTask(taskId),
        enabled,
    });
};

export const useTaskHistory = (taskId: number, query: Partial<TaskHistoryQuery> = {}, enabled = true) => {
    return useQuery({
        queryKey: kanbanKeys.taskHistory(taskId),
        queryFn: () => KanbanApi.getTaskHistory(taskId, query),
        enabled,
    });
};

// ── Mutation Hooks ──────────────────────────────────────────────────────────

export const useCreateTask = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (dto: DefaultCreationTaskDto) => KanbanApi.createTask(dto),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: kanbanKeys.all });
        },
    });
};

export const useDeleteTask = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (taskId: number) => KanbanApi.deleteTask(taskId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: kanbanKeys.all });
        },
    });
};

export const useChangeTaskStage = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ taskId, stage }: { taskId: number; stage: KanbanStage }) =>
            KanbanApi.changeStage(taskId, stage),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: kanbanKeys.all });
        },
    });
};

export const useChangeTaskPriority = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ taskId, priority }: { taskId: number; priority: KanbanPriority }) =>
            KanbanApi.changePriority(taskId, priority),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: kanbanKeys.all });
        },
    });
};

export const useChangeTaskSeverity = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ taskId, severity }: { taskId: number; severity: KanbanSeverity }) =>
            KanbanApi.changeSeverity(taskId, severity),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: kanbanKeys.all });
        },
    });
};

export const useUpdateTaskRemainingTime = () => {
    return useMutation({
        mutationFn: ({ taskId, seconds }: { taskId: number; seconds: number }) =>
            KanbanApi.updateRemainingTime(taskId, seconds),
    });
};

export const useSyncTaskSpentTime = () => {
    return useMutation({
        mutationFn: ({ taskId, seconds }: { taskId: number; seconds: number }) =>
            KanbanApi.syncSpentTime(taskId, seconds),
    });
};

export const useLinkBlogPost = () => {
    return useMutation({
        mutationFn: ({ taskId, blogPostId }: { taskId: number; blogPostId: number }) =>
            KanbanApi.linkBlogPost(taskId, blogPostId),
    });
};

export const useSetEstimateTime = () => {
    return useMutation({
        mutationFn: ({ taskId, seconds }: { taskId: number; seconds: number }) =>
            KanbanApi.setEstimateTime(taskId, seconds),
    });
};
