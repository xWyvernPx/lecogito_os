import React from 'react';
import { DragDropContext } from '@hello-pangea/dnd';
import { Plus, Layout, RefreshCw, Lock, Globe, User } from 'lucide-react';
import { WindowDef, ContentItem } from '../../types';
import { useKanbanBoard } from './kanban/hooks/use-kanban-board';
import { TaskDetailModal } from './kanban/components/TaskDetailModal';
import { KanbanColumn } from './kanban/components/KanbanColumn';
import { SortKey, GroupBy } from './kanban/types';

interface KanbanBoardProps { win: WindowDef; contentItem: ContentItem; }

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
    { value: 'priority', label: 'Priority ↓' },
    { value: 'severity', label: 'Severity ↓' },
    { value: 'estimate', label: 'Estimate ↓' },
    { value: 'priority+severity', label: 'Priority + Severity' },
    { value: 'severity+priority', label: 'Severity + Priority' },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = () => {
    const {
        data, isGuest, isLoading,
        newTaskContent, setNewTaskContent, activeColInput, setActiveColInput,
        selectedTaskId, setSelectedTaskId, isReadOnly,
        sortKey, setSortKey, groupBy, setGroupBy,
        onDragEnd, addTask, deleteTask, updateTask, resetBoard, openBlog,
    } = useKanbanBoard();

    return (
        <div className="flex flex-col h-full bg-[#f4f1ea] font-sans overflow-hidden relative select-none">
            <TaskDetailModal taskId={selectedTaskId || ''} data={data} isReadOnly={isReadOnly}
                onClose={() => setSelectedTaskId(null)} onUpdate={updateTask} onDelete={deleteTask} onOpenBlog={openBlog} />

            {/* Toolbar */}
            <div className="h-12 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between px-4 shrink-0 shadow-sm z-20 gap-3">
                {/* Left: brand + mode badge */}
                <div className="flex items-center gap-2 shrink-0">
                    <Layout size={16} className="text-os-accent" />
                    <span className="font-black text-xs uppercase tracking-wider text-stone-900 hidden sm:block">Flow_Board</span>
                    {isGuest
                        ? <div className="bg-stone-200 px-1.5 py-0.5 border border-stone-400 rounded text-[9px] font-bold text-stone-600 flex items-center gap-1"><Globe size={9} /> LOCAL</div>
                        : isReadOnly
                        ? <div className="bg-stone-300 px-1.5 py-0.5 border border-stone-400 rounded text-[9px] font-bold text-stone-600 flex items-center gap-1"><Lock size={9} /> READ</div>
                        : <div className="bg-[#22c55e]/20 px-1.5 py-0.5 border border-[#22c55e] rounded text-[9px] font-bold text-green-700 flex items-center gap-1"><User size={9} /> ADMIN</div>
                    }
                </div>

                {/* Centre: Sort + Group controls */}
                <div className="flex items-center gap-2 flex-1 justify-center">
                    {/* Sort */}
                    <div className="flex items-center gap-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-stone-500 hidden md:block">Sort</span>
                        <select
                            value={sortKey}
                            onChange={e => setSortKey(e.target.value as SortKey)}
                            className="h-7 text-[10px] font-bold bg-white border-2 border-stone-400 px-1.5 text-stone-800 outline-none focus:border-stone-800 cursor-pointer"
                        >
                            {SORT_OPTIONS.map(o => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* Divider */}
                    <div className="w-px h-5 bg-stone-300" />

                    {/* Group by */}
                    <div className="flex items-center gap-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-stone-500 hidden md:block">Group</span>
                        {(['none', 'priority', 'severity'] as GroupBy[]).map(g => (
                            <button
                                key={g}
                                onClick={() => setGroupBy(g)}
                                className={`h-7 px-2 text-[9px] font-black uppercase tracking-wider border-2 transition-all ${
                                    groupBy === g
                                        ? 'bg-stone-800 text-white border-stone-800'
                                        : 'bg-white text-stone-600 border-stone-300 hover:border-stone-600'
                                }`}
                            >
                                {g === 'none' ? 'None' : g === 'priority' ? 'Priority' : 'Severity'}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Right: actions */}
                <div className="flex items-center gap-2 shrink-0">
                    {!isReadOnly && (
                        <button
                            onClick={() => addTask(data.columnOrder[0], 'New Task Entry')}
                            className="bg-stone-800 text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest border border-black shadow-retro-sm hover:translate-y-px hover:shadow-none transition-all flex items-center gap-1"
                        >
                            <Plus size={12} /> New
                        </button>
                    )}
                    {!isReadOnly && (
                        <button
                            onClick={resetBoard}
                            className="p-1.5 hover:bg-stone-200 rounded text-stone-600 transition-colors border border-transparent hover:border-stone-300"
                            title="Reset Board"
                        >
                            <RefreshCw size={13} />
                        </button>
                    )}
                </div>
            </div>

            {/* Loading overlay */}
            {isLoading && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#f4f1ea]/80">
                    <span className="font-black text-sm uppercase tracking-widest text-stone-500 animate-pulse">Loading board…</span>
                </div>
            )}

            {/* Board Area */}
            <DragDropContext onDragEnd={onDragEnd}>
                <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
                    <div className="flex h-full gap-6 min-w-max">
                        {data.columnOrder.map((columnId) => {
                            const column = data.columns[columnId];
                            const tasks = column.taskIds.map(id => data.tasks[id]).filter(Boolean);
                            return (
                                <KanbanColumn key={column.id} column={column} tasks={tasks} isReadOnly={isReadOnly}
                                    sortKey={sortKey} groupBy={groupBy}
                                    selectedTaskId={selectedTaskId} activeColInput={activeColInput} newTaskContent={newTaskContent}
                                    onSelectTask={setSelectedTaskId} onSetActiveColInput={setActiveColInput}
                                    onSetNewTaskContent={setNewTaskContent} onAddTask={addTask} />
                            );
                        })}
                    </div>
                </div>
            </DragDropContext>
        </div>
    );
};

    return (
        <div className="flex flex-col h-full bg-[#f4f1ea] font-sans overflow-hidden relative select-none">
            <TaskDetailModal taskId={selectedTaskId || ''} data={data} isReadOnly={isReadOnly}
                onClose={() => setSelectedTaskId(null)} onUpdate={updateTask} onDelete={deleteTask} onOpenBlog={openBlog} />

            {/* Toolbar */}
            <div className="h-12 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between px-4 shrink-0 shadow-sm z-20">
                <div className="flex items-center gap-2">
                    <Layout size={18} className="text-os-accent" />
                    <span className="font-black text-sm uppercase tracking-wider text-stone-900">Flow_Board.exe</span>
                    <div className="ml-3 flex items-center gap-2">
                        {isGuest
                            ? <div className="bg-stone-200 px-2 py-0.5 border border-stone-400 rounded text-[10px] font-bold text-stone-600 flex items-center gap-1"><Globe size={10} /> GUEST_LOCAL</div>
                            : isReadOnly
                            ? <div className="bg-stone-300 px-2 py-0.5 border border-stone-400 rounded text-[10px] font-bold text-stone-600 flex items-center gap-1"><Lock size={10} /> READ_ONLY</div>
                            : <div className="bg-[#22c55e]/20 px-2 py-0.5 border border-[#22c55e] rounded text-[10px] font-bold text-green-700 flex items-center gap-1"><User size={10} /> ADMIN_ACCESS</div>
                        }
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {!isReadOnly && <button onClick={() => addTask(data.columnOrder[0], 'New Task Entry')} className="bg-stone-800 text-white px-3 py-1 text-xs font-bold uppercase tracking-widest border border-black shadow-retro-sm hover:translate-y-px hover:shadow-none transition-all flex items-center gap-1"><Plus size={14} /> New Card</button>}
                    {!isReadOnly && <button onClick={resetBoard} className="p-1.5 hover:bg-stone-200 rounded text-stone-600 transition-colors border border-transparent hover:border-stone-300" title="Reset Local State"><RefreshCw size={14} /></button>}
                </div>
            </div>

            {/* Loading overlay */}
            {isLoading && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#f4f1ea]/80">
                    <span className="font-black text-sm uppercase tracking-widest text-stone-500 animate-pulse">Loading board…</span>
                </div>
            )}

            {/* Board Area */}
            <DragDropContext onDragEnd={onDragEnd}>
                <div className="flex-1 overflow-x-auto overflow-y-hidden p-6">
                    <div className="flex h-full gap-6 min-w-max">
                        {data.columnOrder.map((columnId) => {
                            const column = data.columns[columnId];
                            const tasks = column.taskIds.map(id => data.tasks[id]).filter(Boolean);
                            return (
                                <KanbanColumn key={column.id} column={column} tasks={tasks} isReadOnly={isReadOnly}
                                    selectedTaskId={selectedTaskId} activeColInput={activeColInput} newTaskContent={newTaskContent}
                                    onSelectTask={setSelectedTaskId} onSetActiveColInput={setActiveColInput}
                                    onSetNewTaskContent={setNewTaskContent} onAddTask={addTask} />
                            );
                        })}
                    </div>
                </div>
            </DragDropContext>
        </div>
    );
};
