import { apiClient } from '@/lib/api-client';
import type { ApiResponse } from '@/types/api';
import type { BoardData, Task } from '@/features/apps/kanban/types';

export const KanbanApi = {
    // GET /api/v1/kanban/board — fetch the user's board from the server
    getBoard: async (): Promise<ApiResponse<BoardData>> => {
        const response = await apiClient.get<ApiResponse<BoardData>>('/kanban/board');
        return response.data;
    },

    // PUT /api/v1/kanban/board — full board sync (used after structural changes)
    syncBoard: async (data: BoardData): Promise<ApiResponse<boolean>> => {
        const response = await apiClient.put<ApiResponse<boolean>>('/kanban/board', data);
        return response.data;
    },

    // PATCH /api/v1/kanban/task/{id} — lightweight task field update
    updateTask: async (taskId: string, updates: Partial<Task>): Promise<ApiResponse<boolean>> => {
        const response = await apiClient.patch<ApiResponse<boolean>>(`/kanban/task/${taskId}`, updates);
        return response.data;
    },
};
