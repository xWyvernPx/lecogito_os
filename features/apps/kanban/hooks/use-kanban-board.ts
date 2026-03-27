import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { DropResult } from '@hello-pangea/dnd';
import { get, set } from 'idb-keyval';
import { useOSStore } from '@/features/os/stores/os-store';
import { BLOG_POSTS } from '@/features/apps/blog/data';
import { KanbanApi } from '@/services/api/kanban.api';
import { BoardData, Task, INITIAL_DATA, SortKey, GroupBy } from '../types';

const IDB_KEY = 'flow_board_data_guest';

export const useKanbanBoard = () => {
    const { currentUser, spawnWindow } = useOSStore();
    const [data, setData] = useState<BoardData>(INITIAL_DATA);
    const [newTaskContent, setNewTaskContent] = useState('');
    const [activeColInput, setActiveColInput] = useState<string | null>(null);
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [sortKey, setSortKey] = useState<SortKey>('priority');
    const [groupBy, setGroupBy] = useState<GroupBy>('none');

    const isGuest = !currentUser || currentUser.type === 'guest';
    // Strict Permissions: Only 'admin' role can modify the board.
    const isAdmin = currentUser?.type === 'admin';
    const isReadOnly = !isAdmin;

    // Debounce ref for API sync — avoids hammering the server on every keystroke
    const syncTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    // ── Load board on mount / user-change ───────────────────────────────────
    useEffect(() => {
        let cancelled = false;
        setIsLoading(true);

        const load = async () => {
            if (isGuest) {
                // Guest mode → IndexedDB
                try {
                    const saved = await get<string>(IDB_KEY);
                    if (saved && !cancelled) setData(JSON.parse(saved));
                } catch {
                    // Silently fall through to INITIAL_DATA
                }
            } else {
                // Authenticated → API
                try {
                    const res = await KanbanApi.getBoard();
                    if (res.success && res.data && !cancelled) setData(res.data);
                } catch {
                    // Network/auth error — fall back to fresh board
                    toast.error('Could not load board from server, using local copy.');
                }
            }
            if (!cancelled) setIsLoading(false);
        };

        load();
        return () => { cancelled = true; };
    }, [isGuest]);

    // ── Persist on every data change ────────────────────────────────────────
    useEffect(() => {
        if (isLoading) return; // Don't write until initial load completes

        if (isGuest) {
            set(IDB_KEY, JSON.stringify(data)).catch(() => {});
        } else {
            // Debounce API sync to avoid concurrent writes during rapid edits
            if (syncTimeout.current) clearTimeout(syncTimeout.current);
            syncTimeout.current = setTimeout(() => {
                KanbanApi.syncBoard(data).catch(() => {});
            }, 800);
        }
    }, [data, isGuest, isLoading]);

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

    const addTask = (columnId: string, content: string = newTaskContent) => {
        const val = content.trim();
        if (!val || isReadOnly) return;

        const newTaskId = `task-${Date.now()}`;
        const newTask: Task = { 
            id: newTaskId, 
            content: val, 
            priority: 'Medium',
            severity: 'Minor',
            description: '',
        };

        setData(prev => {
            const column = prev.columns[columnId];
            return {
                ...prev,
                tasks: { ...prev.tasks, [newTaskId]: newTask },
                columns: { ...prev.columns, [columnId]: { ...column, taskIds: [...column.taskIds, newTaskId] } },
            };
        });

        setNewTaskContent('');
        setActiveColInput(null);
    };

    const deleteTask = (taskId: string, columnId: string) => {
        if (isReadOnly) return;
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
        if (selectedTaskId === taskId) setSelectedTaskId(null);
    };

    const updateTask = useCallback((taskId: string, updates: Partial<Task>) => {
        if (isReadOnly) return;
        setData(prev => ({
            ...prev,
            tasks: { ...prev.tasks, [taskId]: { ...prev.tasks[taskId], ...updates } }
        }));
    }, [isReadOnly]);

    const resetBoard = () => {
        if (isReadOnly) return;
        setData(INITIAL_DATA);
        toast.info('Board reset to default.');
    };

    const openBlog = (blogId: string) => {
        const blog = BLOG_POSTS.find(p => p.id === blogId);
        if (blog) {
            spawnWindow('blog', { 
                title: blog.title, 
                content: [{ type: 'blog-news', postId: blog.id }] 
            });
        }
    };

    return {
        data,
        isLoading,
        isGuest,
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
    };
};
