import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOSStore } from '@/features/os/stores/os-store';

export const SleepScreen: React.FC = () => {
    const { systemState, wakeSystem } = useOSStore();

    useEffect(() => {
        const handleWake = () => {
            wakeSystem();
        };

        // Wake on any key press or mouse move
        window.addEventListener('keydown', handleWake);
        window.addEventListener('mousemove', handleWake);
        window.addEventListener('click', handleWake);
        window.addEventListener('touchstart', handleWake);

        return () => {
            window.removeEventListener('keydown', handleWake);
            window.removeEventListener('mousemove', handleWake);
            window.removeEventListener('click', handleWake);
            window.removeEventListener('touchstart', handleWake);
        };
    }, [wakeSystem]);

    if (systemState !== 'sleep') return null;

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeInOut' }}
            className="fixed inset-0 z-[99999] bg-black pointer-events-auto flex items-center justify-center cursor-none"
        >
            {/* Sleeping indicator */}
            <motion.div
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                className="flex flex-col items-center gap-4"
            >
                {/* Z's floating animation */}
                <motion.div
                    animate={{ y: [-20, 20, -20] }}
                    transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                    className="text-white/40 text-6xl font-bold"
                >
                    Z
                </motion.div>
                <motion.div
                    animate={{ y: [-10, 30, -10], opacity: [0, 0.5, 0] }}
                    transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut', delay: 0.3 }}
                    className="text-white/30 text-5xl font-bold"
                >
                    Z
                </motion.div>
                <motion.div
                    animate={{ y: [0, 40, 0], opacity: [0, 0.4, 0] }}
                    transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut', delay: 0.6 }}
                    className="text-white/20 text-4xl font-bold"
                >
                    Z
                </motion.div>

                {/* Wake hint */}
                <motion.div
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="mt-8 text-white/40 text-xs font-mono tracking-widest uppercase"
                >
                    Click or press any key to wake
                </motion.div>
            </motion.div>
        </motion.div>
    );
};
