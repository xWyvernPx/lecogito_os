import React, { useState } from 'react';
import { Settings, X } from 'lucide-react';
import { SprintConfig, DayOfWeek } from '../utils/sprint';

interface BoardSettingsModalProps {
    config: SprintConfig;
    onSave: (updates: Partial<SprintConfig>) => void;
    onClose: () => void;
}

const SPRINT_LENGTH_OPTIONS: { value: number; label: string }[] = [
    { value: 7, label: '1 Week' },
    { value: 14, label: '2 Weeks' },
    { value: 21, label: '3 Weeks' },
    { value: 28, label: '4 Weeks' },
];

const DAY_OPTIONS: { value: DayOfWeek; label: string }[] = [
    { value: 0, label: 'Sunday' },
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
    { value: 5, label: 'Friday' },
    { value: 6, label: 'Saturday' },
];

const SelectWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="relative bg-white border-2 border-stone-800 h-9 flex items-center shadow-[2px_2px_0px_#1c1917]">
        {children}
        <svg
            className="w-3 h-3 absolute right-3 pointer-events-none text-stone-500"
            fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
        </svg>
    </div>
);

export const BoardSettingsModal: React.FC<BoardSettingsModalProps> = ({ config, onSave, onClose }) => {
    const [local, setLocal] = useState<SprintConfig>(config);

    const handleSave = () => {
        onSave(local);
        onClose();
    };

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
            <div className="bg-[#f4f1ea] w-full max-w-sm border-2 border-stone-800 shadow-[4px_4px_0px_#1c1917] flex flex-col">

                {/* Header */}
                <div className="h-10 bg-[#ea580c] flex justify-between items-center px-2 border-b-2 border-stone-800 shrink-0">
                    <div className="bg-white border-2 border-stone-800 px-2.5 py-0.5 text-[11px] font-black tracking-widest uppercase flex items-center gap-1.5">
                        <Settings size={10} />
                        BOARD_SETTINGS.EXE
                    </div>
                    <button
                        onClick={onClose}
                        className="w-6 h-6 bg-red-600 border-2 border-stone-800 flex items-center justify-center hover:bg-red-700 text-white font-black"
                    >
                        <X size={11} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 flex flex-col gap-5 bg-white">
                    <div>
                        <h3 className="text-[11px] font-black uppercase tracking-widest border-b-2 border-stone-800 pb-2 mb-4">
                            Sprint Configuration
                        </h3>
                        <div className="flex flex-col gap-4">

                            {/* Sprint Length */}
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-widest">
                                    Sprint Length
                                </label>
                                <SelectWrapper>
                                    <select
                                        value={local.sprintLengthDays}
                                        onChange={e => setLocal(c => ({ ...c, sprintLengthDays: Number(e.target.value) }))}
                                        className="w-full px-3 text-xs font-bold appearance-none bg-transparent outline-none cursor-pointer text-stone-900"
                                    >
                                        {SPRINT_LENGTH_OPTIONS.map(o => (
                                            <option key={o.value} value={o.value}>{o.label}</option>
                                        ))}
                                    </select>
                                </SelectWrapper>
                            </div>

                            {/* Start Day */}
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[10px] font-bold text-stone-500 uppercase tracking-widest">
                                    Sprints Start On
                                </label>
                                <SelectWrapper>
                                    <select
                                        value={local.startDay}
                                        onChange={e => setLocal(c => ({ ...c, startDay: Number(e.target.value) as DayOfWeek }))}
                                        className="w-full px-3 text-xs font-bold appearance-none bg-transparent outline-none cursor-pointer text-stone-900"
                                    >
                                        {DAY_OPTIONS.map(o => (
                                            <option key={o.value} value={o.value}>{o.label}</option>
                                        ))}
                                    </select>
                                </SelectWrapper>
                            </div>

                            {/* Auto-move tasks */}
                            <label className="flex items-center gap-3 mt-1 cursor-pointer group select-none">
                                <div
                                    role="checkbox"
                                    aria-checked={local.autoMoveTasks}
                                    onClick={() => setLocal(c => ({ ...c, autoMoveTasks: !c.autoMoveTasks }))}
                                    className="w-5 h-5 border-2 border-stone-800 bg-white flex items-center justify-center group-hover:bg-stone-100 cursor-pointer shrink-0"
                                >
                                    {local.autoMoveTasks && <div className="w-2.5 h-2.5 bg-stone-900" />}
                                </div>
                                <span className="text-xs font-bold text-stone-700">
                                    Auto-move incomplete tasks to next sprint
                                </span>
                            </label>

                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 bg-[#e8e4d9] border-t-2 border-stone-800 flex justify-end">
                    <button
                        onClick={handleSave}
                        className="bg-[#ea580c] text-white border-2 border-stone-800 shadow-[2px_2px_0px_#1c1917] px-5 py-2 text-[11px] font-black tracking-widest uppercase hover:bg-orange-600 active:translate-y-px active:shadow-none transition-all"
                    >
                        SAVE CONFIG
                    </button>
                </div>

            </div>
        </div>
    );
};
