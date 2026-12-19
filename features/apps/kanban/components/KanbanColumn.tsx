import React from 'react';
import { Droppable, Draggable } from '@hello-pangea/dnd';
import { Plus, X, GripHorizontal, Clock, FileText } from 'lucide-react';
import { RetroButton } from '@/components/ui/retro-ui';
import { Task, Column, Priority, Severity, SortKey, GroupBy, PRIORITY_COLORS, SEVERITY_ICONS, PRIORITY_ORDER, SEVERITY_ORDER, sortTasks } from '../types';

export interface KanbanColumnProps {
    column: Column;
    tasks: Task[];
    isReadOnly: boolean;
    sortKey: SortKey;
    groupBy: GroupBy;
    selectedTaskId: string | null;
    activeColInput: string | null;
    newTaskContent: string;
    onSelectTask: (taskId: string) => void;
    onSetActiveColInput: (colId: string | null) => void;
    onSetNewTaskContent: (content: string) => void;
    onAddTask: (columnId: string) => void;
}

// Group-by label styles
const GROUP_LABEL: Record<string, string> = {
    High: 'text-red-600 bg-red-50 border-red-200',
    Medium: 'text-amber-600 bg-amber-50 border-amber-200',
    Low: 'text-blue-600 bg-blue-50 border-blue-200',
    Critical: 'text-red-700 bg-red-50 border-red-200',
    Major: 'text-orange-600 bg-orange-50 border-orange-200',
    Minor: 'text-green-700 bg-green-50 border-green-200',
};

interface TaskGroup { label: string; tasks: Task[] }

function buildGroups(sorted: Task[], groupBy: GroupBy): TaskGroup[] | null {
    if (groupBy === 'none') return null;
    const keys = groupBy === 'priority'
        ? (['High', 'Medium', 'Low'] as Priority[])
        : (['Critical', 'Major', 'Minor'] as Severity[]);
    return keys
        .map(k => ({ label: k, tasks: sorted.filter(t => groupBy === 'priority' ? t.priority === k : t.severity === k) }))
        .filter(g => g.tasks.length > 0);
}

const TaskCardContent: React.FC<{
    task: Task;
    isReadOnly: boolean;
    isDragging: boolean;
    dragHandleProps: any;
    onSelectTask: (id: string) => void;
}> = ({ task, isReadOnly, isDragging, dragHandleProps, onSelectTask }) => (
    <div
        {...dragHandleProps}
        onClick={() => onSelectTask(task.id)}
        className={`bg-white p-3 border-2 border-stone-300 shadow-sm group hover:border-stone-800 transition-colors select-none relative cursor-pointer ${
            isDragging ? 'rotate-2 scale-105 shadow-xl border-stone-800' : ''
        }`}
    >
        <div className="flex justify-between items-start mb-2">
            <div className={`text-stone-300 ${!isReadOnly && 'group-hover:text-stone-500'}`}>
                <GripHorizontal size={14} />
            </div>
            {task.linkedBlogId && (
                <div className="text-os-accent" title="Linked to Archive">
                    <FileText size={12} />
                </div>
            )}
        </div>
        <p className="text-sm font-bold text-stone-800 mb-2 leading-snug line-clamp-3">{task.content}</p>
        <div className="flex flex-wrap gap-1.5 items-center">
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${PRIORITY_COLORS[task.priority]}`}>
                {task.priority}
            </span>
            <div className="flex items-center gap-0.5 text-[10px] text-stone-500 font-bold">
                {SEVERITY_ICONS[task.severity]}
                <span className="text-[9px] text-stone-400">{task.severity}</span>
            </div>
            {task.remainingSeconds !== undefined && task.remainingSeconds > 0 && (
                <div className="flex items-center gap-0.5 text-[9px] text-stone-400 font-mono bg-stone-50 px-1 border border-stone-100 rounded">
                    <Clock size={8} />
                    {(() => {
                        const h = Math.floor(task.remainingSeconds! / 3600);
                        const m = Math.floor((task.remainingSeconds! % 3600) / 60);
                        return h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ''}` : `${m}m`;
                    })()}
                </div>
            )}
        </div>
    </div>
);

const TaskCard: React.FC<{
    task: Task; index: number; isReadOnly: boolean; isDragDisabled: boolean; onSelectTask: (id: string) => void;
}> = ({ task, index, isReadOnly, isDragDisabled, onSelectTask }) => {
    return (
        <Draggable draggableId={task.id} index={index} isDragDisabled={isDragDisabled}>
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    className="mb-2"
                    style={provided.draggableProps.style}
                >
                    <TaskCardContent
                        task={task}
                        isReadOnly={isReadOnly}
                        isDragging={snapshot.isDragging}
                        dragHandleProps={provided.dragHandleProps}
                        onSelectTask={onSelectTask}
                    />
                </div>
            )}
        </Draggable>
    );
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
    column,
    tasks,
    isReadOnly,
    sortKey,
    groupBy,
    activeColInput,
    newTaskContent,
    onSelectTask,
    onSetActiveColInput,
    onSetNewTaskContent,
    onAddTask,
}) => {
    // DnD is disabled when user has applied a sort/group view — preserves original order integrity
    const isDragDisabled = isReadOnly || sortKey !== 'priority' || groupBy !== 'none';

    const sorted = sortTasks(tasks, sortKey);
    const groups = buildGroups(sorted, groupBy);

    return (
        <div className="w-80 flex flex-col h-full">
            {/* Column Header */}
            <div className="bg-stone-800 text-white px-4 py-2 border-2 border-stone-900 shadow-retro-sm mb-3 flex justify-between items-center rotate-[-0.5deg] shrink-0">
                <h3 className="font-black text-xs uppercase tracking-widest">{column.title}</h3>
                <span className="text-[10px] font-mono bg-white/20 px-1.5 rounded">{tasks.length}</span>
            </div>

            {/* Droppable Area */}
            <Droppable
                droppableId={column.id}
                isDropDisabled={isDragDisabled}
                renderClone={(provided, snapshot, rubric) => {
                    const task = tasks.find(t => t.id === rubric.draggableId);
                    if (!task) return <div ref={provided.innerRef} {...provided.draggableProps} />;
                    return (
                        <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            style={{ ...provided.draggableProps.style, zIndex: 9999 }}
                        >
                            <TaskCardContent
                                task={task}
                                isReadOnly={isReadOnly}
                                isDragging={snapshot.isDragging}
                                dragHandleProps={provided.dragHandleProps}
                                onSelectTask={onSelectTask}
                            />
                        </div>
                    );
                }}
            >
                {(provided, snapshot) => (
                    <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className={`flex-1 bg-stone-200/40 border-2 border-stone-300 rounded-sm p-3 overflow-y-auto transition-colors ${
                            snapshot.isDraggingOver ? 'bg-os-accent/10 border-os-accent' : ''
                        }`}
                    >
                        {groups ? (
                            // ── Grouped render ──────────────────────────────
                            groups.map(group => (
                                <div key={group.label} className="mb-3">
                                    <div className={`flex items-center gap-1.5 mb-1.5 px-1 py-0.5 border rounded text-[9px] font-black uppercase tracking-widest w-fit ${GROUP_LABEL[group.label] ?? 'text-stone-600 bg-stone-50 border-stone-200'}`}>
                                        {group.label}
                                        <span className="opacity-60">({group.tasks.length})</span>
                                    </div>
                                    {group.tasks.map((task, i) => {
                                        // Use flat index across all groups for DnD
                                        const globalIndex = sorted.indexOf(task);
                                        return (
                                            <TaskCard key={task.id} task={task} index={globalIndex} isReadOnly={isReadOnly}
                                                isDragDisabled={isDragDisabled} onSelectTask={onSelectTask} />
                                        );
                                    })}
                                </div>
                            ))
                        ) : (
                            // ── Flat sorted render ───────────────────────────
                            sorted.map((task, index) => (
                                <TaskCard key={task.id} task={task} index={index} isReadOnly={isReadOnly}
                                    isDragDisabled={isDragDisabled} onSelectTask={onSelectTask} />
                            ))
                        )}
                        {provided.placeholder}

                        {/* Inline Add Task */}
                        {!isReadOnly && (
                            activeColInput === column.id ? (
                                <div className="mt-2 bg-white p-3 border-2 border-os-accent shadow-md animate-in fade-in zoom-in duration-200">
                                    <textarea
                                        autoFocus
                                        placeholder="Type task..."
                                        className="w-full text-xs font-mono outline-none resize-none bg-transparent mb-3 min-h-[60px]"
                                        value={newTaskContent}
                                        onChange={(e) => onSetNewTaskContent(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                onAddTask(column.id);
                                            }
                                        }}
                                    />
                                    <div className="flex gap-2">
                                        <RetroButton size="sm" onClick={() => onAddTask(column.id)} className="flex-1 text-[10px] py-1">Add Card</RetroButton>
                                        <button onClick={() => onSetActiveColInput(null)} className="p-1 hover:bg-stone-100 rounded text-stone-500"><X size={16} /></button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    onClick={() => onSetActiveColInput(column.id)}
                                    className="w-full py-2.5 mt-1 border-2 border-dashed border-stone-400 text-stone-400 font-bold text-[10px] uppercase hover:border-os-accent hover:text-os-accent hover:bg-white transition-all flex items-center justify-center gap-1"
                                >
                                    <Plus size={12} strokeWidth={3} /> Add Task
                                </button>
                            )
                        )}
                    </div>
                )}
            </Droppable>
        </div>
    );
};




