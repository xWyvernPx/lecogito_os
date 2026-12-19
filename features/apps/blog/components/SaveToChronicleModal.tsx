import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SaveData {
    title: string;
    category: string;
    excerpt: string;
}

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSave: (data: SaveData) => void;
}

export const SaveToChroniclesModal: React.FC<Props> = ({ isOpen, onClose, onSave }) => {
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('Grimoires');
    const [excerpt, setExcerpt] = useState('');

    if (!isOpen) return null;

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
                                <option value="Grimoires">Grimoires</option>
                                <option value="News">News</option>
                                <option value="Research">Research</option>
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
                            className="px-4 py-2 border-2 border-stone-900 font-bold hover:bg-stone-200 text-stone-700 transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={() => {
                                onSave({ title, category, excerpt });
                                setTitle('');
                                setExcerpt('');
                            }}
                            disabled={!title.trim()}
                            className="px-4 py-2 border-2 border-stone-900 font-bold bg-[#ff7e33] hover:bg-[#e66a22] text-white disabled:opacity-50 transition-colors"
                        >
                            Save Post
                        </button>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
