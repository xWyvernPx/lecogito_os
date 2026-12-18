import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCategories } from '@/services';
import { DEFAULT_SEARCH_REQUEST } from './utils';

interface SaveData {
    title: string;
    category: string;
    excerpt: string;
}

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: SaveData) => Promise<void> | void;
    isSaving?: boolean;
}

const FALLBACK_CATEGORIES = ['Grimoires', 'News', 'Research'];

export const SaveToChroniclesModal: React.FC<Props> = ({
    isOpen,
    onClose,
    onSave,
    isSaving = false,
}) => {
    const { data: categoriesData } = useCategories(DEFAULT_SEARCH_REQUEST);
    const categories = useMemo(() => {
        const apiNames = categoriesData?.rows?.map(c => c.name).filter(Boolean) || [];
        return apiNames.length > 0 ? apiNames : FALLBACK_CATEGORIES;
    }, [categoriesData]);

    const [title, setTitle] = useState('');
    const [category, setCategory] = useState(categories[0]);
    const [excerpt, setExcerpt] = useState('');

    useEffect(() => {
        if (categories.length > 0 && !categories.includes(category)) {
            setCategory(categories[0]);
        }
    }, [categories, category]);

    if (!isOpen) return null;

    const handleSubmit = async () => {
        if (!title.trim() || isSaving) return;
        await onSave({ title, category, excerpt });
        setTitle('');
        setExcerpt('');
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 bg-stone-900/50 flex items-center justify-center z-[9999] p-4 backdrop-blur-sm pointer-events-auto">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-stone-50 border-2 border-stone-900 shadow-retro-lg p-6 max-w-md w-full"
                >
                    <h2 className="text-2xl font-black mb-4 font-sans tracking-tight text-stone-900">Save to Chronicles</h2>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-bold mb-1 text-stone-700">Title</label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full border-2 border-stone-900 p-2 focus:outline-none bg-white font-mono text-sm"
                                placeholder="E.g., Architecture Diagram"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold mb-1 text-stone-700">Category</label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="w-full border-2 border-stone-900 p-2 focus:outline-none bg-white font-mono text-sm cursor-pointer"
                            >
                                {categories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-bold mb-1 text-stone-700">Excerpt</label>
                            <textarea
                                value={excerpt}
                                onChange={(e) => setExcerpt(e.target.value)}
                                className="w-full border-2 border-stone-900 p-2 focus:outline-none min-h-[80px] bg-white font-mono text-sm resize-none"
                                placeholder="A brief description..."
                            />
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end gap-2">
                        <button
                            onClick={onClose}
                            disabled={isSaving}
                            className="px-4 py-2 border-2 border-stone-900 font-bold hover:bg-stone-200 text-stone-700 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSubmit}
                            disabled={!title.trim() || isSaving}
                            className="px-4 py-2 border-2 border-stone-900 font-bold bg-[#ff7e33] hover:bg-[#e66a22] text-white disabled:opacity-50 transition-colors"
                        >
                            {isSaving ? 'Saving...' : 'Save Post'}
                        </button>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
