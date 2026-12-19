import React, { useState } from 'react';
import { DragDropContext } from '@hello-pangea/dnd';
import { Plus, Layout, RefreshCw, Globe, User, Settings, ChevronLeft, ChevronRight } from 'lucide-react';
import { WindowDef, ContentItem } from '../../types';
import { useKanbanBoard } from './kanban/hooks/use-kanban-board';
import { TaskDetailModal } from './kanban/components/TaskDetailModal';
import { KanbanColumn } from './kanban/components/KanbanColumn';
import { BoardSettingsModal } from './kanban/components/BoardSettingsModal';
import { formatSprintRange, getDaysRemaining } from './kanban/utils/sprint';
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
        data, isGuest, isAdmin, isLoading,
        newTaskContent, setNewTaskContent, activeColInput, setActiveColInput,
        selectedTaskId, setSelectedTaskId, isReadOnly,
        sortKey, setSortKey, groupBy, setGroupBy,
        onDragEnd, addTask, deleteTask, updateTask, resetBoard, openBlog,
        sprint, sprintConfig, prevSprint, nextSprint, goToCurrentSprint,
        updateSprintConfig, isCurrentSprint,
    } = useKanbanBoard();

    const [settingsOpen, setSettingsOpen] = useState(false);

    const daysLeft = getDaysRemaining(sprint);

    return (
        <div className="flex flex-col h-full bg-[#f4f1ea] font-sans overflow-hidden relative select-none">
            <TaskDetailModal taskId={selectedTaskId || ''} data={data} isReadOnly={isReadOnly}
                onClose={() => setSelectedTaskId(null)} onUpdate={updateTask} onDelete={deleteTask} onOpenBlog={openBlog} />

            {settingsOpen && (
                <BoardSettingsModal
                    config={sprintConfig}
                    onSave={updateSprintConfig}
                    onClose={() => setSettingsOpen(false)}
                />
            )}

            {/* Main Toolbar */}
            <div className="h-12 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between px-4 shrink-0 shadow-sm z-20 gap-3">
                {/* Left: brand + mode badge */}
                <div className="flex items-center gap-2 shrink-0">
                    <Layout size={16} className="text-os-accent" />
                    <span className="font-black text-xs uppercase tracking-wider text-stone-900 hidden sm:block">Flow_Board</span>
                    {isGuest
                        ? <div className="bg-stone-200 px-1.5 py-0.5 border border-stone-400 rounded text-[9px] font-bold text-stone-600 flex items-center gap-1"><Globe size={9} /> LOCAL</div>
                        : isAdmin
                        ? <div className="bg-[#22c55e]/20 px-1.5 py-0.5 border border-[#22c55e] rounded text-[9px] font-bold text-green-700 flex items-center gap-1"><User size={9} /> ADMIN</div>
                        : <div className="bg-blue-100 px-1.5 py-0.5 border border-blue-400 rounded text-[9px] font-bold text-blue-700 flex items-center gap-1"><User size={9} /> USER</div>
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
                    <button
                        onClick={() => setSettingsOpen(true)}
                        title="Board Settings"
                        className="p-1.5 hover:bg-stone-200 rounded text-stone-600 transition-colors border border-transparent hover:border-stone-300"
                    >
                        <Settings size={13} />
                    </button>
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

            {/* Sprint Switcher Sub-toolbar */}
            <div className="h-12 border-b-2 border-stone-800 bg-[#e0dbd0] flex items-center justify-between px-5 shrink-0 z-10">
                <div className="flex items-center gap-3">
                    <span className="text-[9px] font-bold text-stone-500 uppercase tracking-widest hidden sm:block">Sprint</span>

                    {/* Nav group */}
                    <div className="flex items-center bg-white border-2 border-stone-800 shadow-[2px_2px_0px_#1c1917] h-8">
                        {/* Prev */}
                        <button
                            onClick={prevSprint}
                            className="w-8 h-full border-r-2 border-stone-800 flex items-center justify-center hover:bg-stone-100 active:bg-stone-200 transition-colors"
                            title="Previous sprint"
                        >
                            <ChevronLeft size={14} strokeWidth={3} />
                        </button>

                        {/* Current sprint display */}
                        <button
                            onClick={goToCurrentSprint}
                            title={isCurrentSprint ? 'Current sprint' : 'Go to current sprint'}
                            className="px-3 h-full flex items-center gap-2 hover:bg-stone-50 transition-colors group min-w-[160px] justify-center"
                        >
                            <span className="text-[11px] font-black uppercase tracking-widest text-stone-900">
                                Sprint {sprint.number}
                                {sprint.year !== new Date().getFullYear() && (
                                    <span className="text-stone-400 font-mono normal-case tracking-normal ml-1">
                                        '{String(sprint.year).slice(2)}
                                    </span>
                                )}
                            </span>
                            <span className="text-[9px] text-stone-400 font-mono font-bold group-hover:text-stone-600">
                                {formatSprintRange(sprint)}
                            </span>
                        </button>

                        {/* Next */}
                        <button
                            onClick={nextSprint}
                            className="w-8 h-full border-l-2 border-stone-800 flex items-center justify-center hover:bg-stone-100 active:bg-stone-200 transition-colors"
                            title="Next sprint"
                        >
                            <ChevronRight size={14} strokeWidth={3} />
                        </button>
                    </div>
                </div>

                {/* Sprint status badge */}
                <div className="flex items-center gap-2">
                    {isCurrentSprint ? (
                        daysLeft > 0 ? (
                            <div className={`border px-2 py-0.5 text-[10px] font-bold uppercase rounded-sm ${
                                daysLeft <= 2
                                    ? 'bg-red-100 border-red-500 text-red-700'
                                    : daysLeft <= 5
                                    ? 'bg-orange-100 border-orange-500 text-orange-700'
                                    : 'bg-green-100 border-green-500 text-green-700'
                            }`}>
                                {daysLeft} Day{daysLeft !== 1 ? 's' : ''} Left
                            </div>
                        ) : (
                            <div className="bg-stone-100 border border-stone-400 text-stone-600 px-2 py-0.5 text-[10px] font-bold uppercase rounded-sm">
                                Sprint Ended
                            </div>
                        )
                    ) : (
                        <div className="bg-stone-200 border border-stone-400 text-stone-600 px-2 py-0.5 text-[10px] font-bold uppercase rounded-sm">
                            Past Sprint
                        </div>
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
