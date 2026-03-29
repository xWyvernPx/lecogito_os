import { apiClient } from '@/lib/api-client';
import type {
    ApiListResponse,
    ApiResponse,
    DefaultCreationTaskDto,
    KanbanPriority,
    KanbanSeverity,
    KanbanStage,
    TaskBoardQuery,
    TaskDto,
    TaskEstimateTimeSetRequest,
    TaskHistoryQuery,
    TaskRemainingTimeUpdateRequest,
    TaskSpentTimeSyncRequest,
} from '@/types/api';

/** Convert seconds to ISO-8601 duration string (e.g. 3661 → "PT1H1M1S"). */
const secondsToIsoDuration = (totalSeconds: number): string => {
    if (totalSeconds <= 0) return 'PT0S';
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `PT${h > 0 ? h + 'H' : ''}${m > 0 ? m + 'M' : ''}${s > 0 ? s + 'S' : ''}`;
};

export const KanbanApi = {
    // GET /api/v1/kanban/tasks — list all tasks (paginated, optional stage filter)
    getTasks: async (query: Partial<TaskBoardQuery> = {}): Promise<ApiListResponse<TaskDto>> => {
        const { pageIndex, pageSize, stage, fromTime, toTime, sort } = query;
        const response = await apiClient.get<ApiListResponse<TaskDto>>('/kanban/tasks', {
            params: {
                ...(stage && { stage }),
                ...(fromTime && { fromTime }),
                ...(toTime && { toTime }),
                page: pageIndex ?? 0,
                size: pageSize ?? 200,
                ...(sort && { sort }),
            },
        });
        return response.data;
    },

    // GET /api/v1/kanban/task/{taskId} — single task detail
    getTask: async (taskId: number): Promise<ApiResponse<TaskDto>> => {
        const response = await apiClient.get<ApiResponse<TaskDto>>(`/kanban/task/${taskId}`);
        return response.data;
    },
    // POST /api/v1/kanban/task — create a new task
    createTask: async (dto: DefaultCreationTaskDto): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.post<ApiResponse<unknown>>('/kanban/task', dto);
        return response.data;
    },

    // DELETE /api/v1/kanban/task/{taskId}
    deleteTask: async (taskId: number): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.delete<ApiResponse<unknown>>(`/kanban/task/${taskId}`);
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/stage
    changeStage: async (taskId: number, stage: KanbanStage): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/stage`,
            null,
            { params: { stage } },
        );
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/priority
    changePriority: async (taskId: number, priority: KanbanPriority): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/priority`,
            null,
            { params: { priority } },
        );
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/severity
    changeSeverity: async (taskId: number, severity: KanbanSeverity): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/severity`,
            null,
            { params: { severity } },
        );
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/remainingTime
    updateRemainingTime: async (taskId: number, seconds: number): Promise<ApiResponse<unknown>> => {
        const body: TaskRemainingTimeUpdateRequest = { remaningTime: secondsToIsoDuration(seconds) };
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/remainingTime`,
            body,
        );
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/syncSpentTime
    syncSpentTime: async (taskId: number, seconds: number): Promise<ApiResponse<unknown>> => {
        const body: TaskSpentTimeSyncRequest = { spentTime: secondsToIsoDuration(seconds) };
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/syncSpentTime`,
            body,
        );
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/estimateTime
    setEstimateTime: async (taskId: number, seconds: number): Promise<ApiResponse<unknown>> => {
        const body: TaskEstimateTimeSetRequest = { estimateTime: secondsToIsoDuration(seconds) };
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/estimateTime`,
            body,
        );
        return response.data;
    },

    // PUT /api/v1/kanban/task/{taskId}/linkBlogPost
    linkBlogPost: async (taskId: number, blogPostId: number): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.put<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/linkBlogPost`,
            null,
            { params: { blogPostId } },
        );
        return response.data;
    },

    // GET /api/v1/kanban/task/{taskId}/history
    getTaskHistory: async (taskId: number, query: Partial<TaskHistoryQuery> = {}): Promise<ApiResponse<unknown>> => {
        const response = await apiClient.get<ApiResponse<unknown>>(
            `/kanban/task/${taskId}/history`,
            { params: { query, page: query.pageIndex ?? 0, size: query.pageSize ?? 20 } },
        );
        return response.data;
    },
};
