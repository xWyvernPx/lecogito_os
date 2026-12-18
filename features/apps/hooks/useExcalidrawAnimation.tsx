import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

import { Sidebar } from '@excalidraw/excalidraw';

export const AnimationPanel = ({ excalidrawAPI }: { excalidrawAPI: any }) => {
    const [selectedElements, setSelectedElements] = useState<any[]>([]);
    
    // UI state for the panel
    const [animType, setAnimType] = useState('none');
    const [speed, setSpeed] = useState(1);
    const [count, setCount] = useState(3);
    
    useEffect(() => {
        if (!excalidrawAPI) return;
        const handleChange = (els: any, state: any) => {
            let needsRestore = false;
            const restoredEls = els.map((el: any) => {
                if (el.customData?.originalStrokeColor && el.strokeColor === 'transparent') {
                    needsRestore = true;
                    return {
                        ...el,
                        strokeColor: el.customData.originalStrokeColor,
                        customData: {
                            ...el.customData,
                            originalStrokeColor: undefined
                        }
                    };
                }
                return el;
            });

            if (needsRestore) {
                setTimeout(() => excalidrawAPI.updateScene({ elements: restoredEls }), 0);
                return;
            }

            const selectedIds = Object.keys(state.selectedElementIds).filter(id => state.selectedElementIds[id]);
            const selected = els.filter((el: any) => selectedIds.includes(el.id));
            setSelectedElements(selected);
            
            if (selected.length === 1) {
                const anim = selected[0].customData?.animation;
                if (anim) {
                    setAnimType(anim.type || 'none');
                    setSpeed(anim.speed || 1);
                    setCount(anim.count || 3);
                } else {
                    setAnimType('none');
                }
            } else {
                setAnimType('none');
                setSpeed(1);
                setCount(3);
            }
        };
        
        // init
        handleChange(excalidrawAPI.getSceneElements(), excalidrawAPI.getAppState());
        
        const unsubscribe = excalidrawAPI.onChange(handleChange);
        return () => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        };
    }, [excalidrawAPI]);

    const handleApply = (type: string) => {
        const els = excalidrawAPI.getSceneElements();
        const selectedIds = selectedElements.map(a => a.id);
        const newElements = els.map((el: any) => {
            if (selectedIds.includes(el.id)) {
                return {
                    ...el,
                    customData: {
                        ...(el.customData || {}),
                        animation: type === 'none' ? undefined : { type: type, speed, count }
                    }
                };
            }
            return el;
        });
        excalidrawAPI.updateScene({ elements: newElements });
        setAnimType(type);
    };

    const handleSpeedChange = (newSpeed: number) => {
        setSpeed(newSpeed);
        if (animType !== 'none') {
            const els = excalidrawAPI.getSceneElements();
            const selectedIds = selectedElements.map(a => a.id);
            const newElements = els.map((el: any) => {
                if (selectedIds.includes(el.id)) {
                    return {
                        ...el,
                        customData: {
                            ...(el.customData || {}),
                            animation: { type: animType, speed: newSpeed, count }
                        }
                    };
                }
                return el;
            });
            excalidrawAPI.updateScene({ elements: newElements });
        }
    };

    const handleCountChange = (newCount: number) => {
        setCount(newCount);
        if (animType === 'data-flow') {
            const els = excalidrawAPI.getSceneElements();
            const selectedIds = selectedElements.map(a => a.id);
            const newElements = els.map((el: any) => {
                if (selectedIds.includes(el.id)) {
                    return {
                        ...el,
                        customData: {
                            ...(el.customData || {}),
                            animation: { type: animType, speed, count: newCount }
                        }
                    };
                }
                return el;
            });
            excalidrawAPI.updateScene({ elements: newElements });
        }
    };

    const isArrowSelected = selectedElements.some(el => el.type === 'arrow' || el.type === 'line');
    const isShapeSelected = selectedElements.some(el => el.type !== 'arrow' && el.type !== 'line');

    return (
        <Sidebar name="animation" docked>
            <Sidebar.Header>Animations</Sidebar.Header>
            <div className="p-4 space-y-5 text-[#1e1e1e] dark:text-[#f8f9fa] font-sans">
                {selectedElements.length === 0 ? (
                    <div className="text-sm text-stone-500 dark:text-stone-400">
                        Select an element to apply animations.
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-2 bg-[#f8f9fa] dark:bg-[#2a2a31] rounded p-1.5 border border-stone-100 dark:border-stone-800">
                            <button 
                                onClick={() => handleApply('none')}
                                className={`text-xs py-2 rounded transition-colors ${animType === 'none' ? 'bg-white dark:bg-[#363636] shadow-sm font-medium' : 'text-[#868e96] hover:text-[#1e1e1e] dark:hover:text-[#f8f9fa]'}`}
                            >
                                None
                            </button>
                            
                            <button 
                                onClick={() => handleApply('marching-ants')}
                                className={`text-xs py-2 rounded transition-colors ${animType === 'marching-ants' ? 'bg-white dark:bg-[#363636] shadow-sm font-medium' : 'text-[#868e96] hover:text-[#1e1e1e] dark:hover:text-[#f8f9fa]'}`}
                            >
                                Energy Dash
                            </button>

                            {isArrowSelected && (
                                <>
                                    <button 
                                        onClick={() => handleApply('data-flow')}
                                        className={`text-xs py-2 rounded transition-colors ${animType === 'data-flow' ? 'bg-white dark:bg-[#363636] shadow-sm font-medium' : 'text-[#868e96] hover:text-[#1e1e1e] dark:hover:text-[#f8f9fa]'}`}
                                    >
                                        Data Flow
                                    </button>
                                    <button 
                                        onClick={() => handleApply('pulse-x')}
                                        className={`text-xs py-2 rounded transition-colors ${animType === 'pulse-x' ? 'bg-white dark:bg-[#363636] shadow-sm font-medium' : 'text-[#868e96] hover:text-[#1e1e1e] dark:hover:text-[#f8f9fa]'}`}
                                    >
                                        Pulse X
                                    </button>
                                </>
                            )}
                            
                            {isShapeSelected && !isArrowSelected && (
                                <button 
                                    onClick={() => handleApply('pulse-border')}
                                    className={`text-xs py-2 rounded transition-colors ${animType === 'pulse-border' ? 'bg-white dark:bg-[#363636] shadow-sm font-medium' : 'text-[#868e96] hover:text-[#1e1e1e] dark:hover:text-[#f8f9fa]'}`}
                                >
                                    Pulse Border
                                </button>
                            )}
                        </div>

                        {animType !== 'none' && (
                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="text-sm font-medium text-[#495057] dark:text-[#d1d5db]">Speed</label>
                                    <span className="text-xs text-[#868e96] bg-[#f8f9fa] dark:bg-[#2a2a31] px-1.5 py-0.5 rounded border border-stone-200 dark:border-stone-700">{speed}x</span>
                                </div>
                                <input 
                                    type="range" 
                                    min="0.5" max="5" step="0.5" 
                                    value={speed} 
                                    onChange={e => handleSpeedChange(parseFloat(e.target.value))}
                                    className="w-full h-1.5 bg-[#e9ecef] dark:bg-[#2d2d2d] rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                        )}

                        {animType === 'data-flow' && isArrowSelected && (
                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="text-sm font-medium text-[#495057] dark:text-[#d1d5db]">Dot Count</label>
                                    <span className="text-xs text-[#868e96] bg-[#f8f9fa] dark:bg-[#2a2a31] px-1.5 py-0.5 rounded border border-stone-200 dark:border-stone-700">{count}</span>
                                </div>
                                <input 
                                    type="range" 
                                    min="1" max="10" step="1" 
                                    value={count} 
                                    onChange={e => handleCountChange(parseInt(e.target.value))}
                                    className="w-full h-1.5 bg-[#e9ecef] dark:bg-[#2d2d2d] rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                        )}
                    </>
                )}
            </div>
        </Sidebar>
    );
};

export const ExcalidrawFlowAnimationOverlay = ({ excalidrawAPI }: { excalidrawAPI: any }) => {
    const [elements, setElements] = useState<any[]>([]);
    const [appState, setAppState] = useState<any>(null);

    useEffect(() => {
        if (!excalidrawAPI) return;
        
        const handleChange = (els: any, state: any) => {
            setElements(els);
            setAppState(state);
        };
        
        handleChange(excalidrawAPI.getSceneElements(), excalidrawAPI.getAppState());
        
        const unsubscribe = excalidrawAPI.onChange(handleChange);
        return () => {
            if (typeof unsubscribe === 'function') {
                unsubscribe();
            }
        };
    }, [excalidrawAPI]);

    if (!appState || elements.length === 0) return null;

    const animatedElements = elements.filter(el => {
        if (el.customData?.animation) return true;
        if (el.link && el.link.toLowerCase().includes('animate')) return true;
        return false;
    });

    if (animatedElements.length === 0) return null;

    const { scrollX, scrollY, zoom } = appState;
    const z = zoom.value;

    return (
        <div style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', width: '100%', height: '100%', overflow: 'hidden', zIndex: 10 }}>
            <svg width="100%" height="100%" style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible' }}>
                <g transform={`scale(${z}) translate(${scrollX}, ${scrollY})`}>
                    {animatedElements.map(el => {
                        const anim = el.customData?.animation || { type: 'data-flow', speed: 1, count: 3 };
                        const color = el.strokeColor || '#ff7e33';
                        const isLine = el.type === 'arrow' || el.type === 'line';
                        
                        if (anim.type === 'marching-ants') {
                            const glowStyle = {
                                animation: `marching-ants-anim ${2 / anim.speed}s linear infinite`,
                                filter: `drop-shadow(0px 0px 3px ${color})`
                            };
                            if (isLine) {
                                const pathString = el.points.map((p: number[], i: number) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
                                return (
                                    <g key={el.id} transform={`translate(${el.x}, ${el.y})`}>
                                        <path 
                                            d={pathString} 
                                            stroke={color} 
                                            strokeWidth={el.strokeWidth * 1.5} 
                                            fill="none" 
                                            strokeDasharray="8 12"
                                            style={glowStyle}
                                        />
                                    </g>
                                );
                            } else {
                                const w = el.width;
                                const h = el.height;
                                const rot = (el.angle * 180) / Math.PI;
                                const rx = el.roundness ? 16 : 0;
                                
                                if (el.type === 'rectangle' || el.type === 'image' || el.type === 'text') {
                                    return (
                                        <g key={el.id} transform={`translate(${el.x}, ${el.y}) rotate(${rot}, ${w/2}, ${h/2})`}>
                                            <rect width={w} height={h} rx={rx} ry={rx} stroke={color} strokeWidth={el.strokeWidth * 1.5} fill="none" strokeDasharray="8 12" style={glowStyle} />
                                        </g>
                                    );
                                } else if (el.type === 'ellipse') {
                                    return (
                                        <g key={el.id} transform={`translate(${el.x}, ${el.y}) rotate(${rot}, ${w/2}, ${h/2})`}>
                                            <ellipse cx={w/2} cy={h/2} rx={w/2} ry={h/2} stroke={color} strokeWidth={el.strokeWidth * 1.5} fill="none" strokeDasharray="8 12" style={glowStyle} />
                                        </g>
                                    );
                                } else if (el.type === 'diamond') {
                                    const points = `0,${h/2} ${w/2},0 ${w},${h/2} ${w/2},${h}`;
                                    return (
                                        <g key={el.id} transform={`translate(${el.x}, ${el.y}) rotate(${rot}, ${w/2}, ${h/2})`}>
                                            <polygon points={points} stroke={color} strokeWidth={el.strokeWidth * 1.5} fill="none" strokeDasharray="8 12" style={glowStyle} />
                                        </g>
                                    );
                                }
                            }
                        }
                        
                        if (anim.type === 'pulse-border' && !isLine) {
                            const w = el.width;
                            const h = el.height;
                            const rot = (el.angle * 180) / Math.PI;
                            const rx = el.roundness ? 16 : 0;
                            
                            if (el.type === 'rectangle' || el.type === 'image' || el.type === 'text') {
                                return (
                                    <g key={el.id} transform={`translate(${el.x}, ${el.y}) rotate(${rot}, ${w/2}, ${h/2})`}>
                                        <rect width={w} height={h} rx={rx} ry={rx} stroke={color} strokeWidth={el.strokeWidth * 2} fill="none" style={{ animation: `pulse-border-anim ${2 / anim.speed}s ease-in-out infinite`, transformOrigin: 'center', transformBox: 'fill-box' }} />
                                    </g>
                                );
                            } else if (el.type === 'ellipse') {
                                return (
                                    <g key={el.id} transform={`translate(${el.x}, ${el.y}) rotate(${rot}, ${w/2}, ${h/2})`}>
                                        <ellipse cx={w/2} cy={h/2} rx={w/2} ry={h/2} stroke={color} strokeWidth={el.strokeWidth * 2} fill="none" style={{ animation: `pulse-border-anim ${2 / anim.speed}s ease-in-out infinite`, transformOrigin: 'center', transformBox: 'fill-box' }} />
                                    </g>
                                );
                            } else if (el.type === 'diamond') {
                                const points = `0,${h/2} ${w/2},0 ${w},${h/2} ${w/2},${h}`;
                                return (
                                    <g key={el.id} transform={`translate(${el.x}, ${el.y}) rotate(${rot}, ${w/2}, ${h/2})`}>
                                        <polygon points={points} stroke={color} strokeWidth={el.strokeWidth * 2} fill="none" style={{ animation: `pulse-border-anim ${2 / anim.speed}s ease-in-out infinite`, transformOrigin: 'center', transformBox: 'fill-box' }} />
                                    </g>
                                );
                            }
                        }
                        return null;
                    })}
                </g>
            </svg>

            {/* DOM Layer for framer-motion dots and X markers */}
            {animatedElements.map(el => {
                const anim = el.customData?.animation || { type: 'data-flow', speed: 1, count: 3 };
                const isLine = el.type === 'arrow' || el.type === 'line';
                
                if (anim.type === 'data-flow' && isLine) {
                    const absPoints = el.points.map((p: number[]) => {
                        return { x: (el.x + p[0] + scrollX) * z, y: (el.y + p[1] + scrollY) * z };
                    });

                    if (absPoints.length < 2) return null;

                    const xKeyframes = absPoints.map((p: any) => p.x);
                    const yKeyframes = absPoints.map((p: any) => p.y);
                    const color = el.strokeColor || '#ff7e33';
                    const size = 8 * z;

                    const count = anim.count || 3;
                    const duration = Math.max(1, absPoints.length * 0.8) / (anim.speed || 1);

                    return Array.from({ length: count }).map((_, i) => (
                        <motion.div
                            key={`${el.id}-dot-${i}`}
                            style={{
                                position: 'absolute',
                                width: size,
                                height: size,
                                borderRadius: '50%',
                                backgroundColor: color,
                                marginLeft: -size / 2,
                                marginTop: -size / 2,
                                boxShadow: `0 0 ${12 * z}px ${color}`,
                                left: 0,
                                top: 0
                            }}
                            animate={{
                                x: xKeyframes,
                                y: yKeyframes
                            }}
                            transition={{
                                duration: duration,
                                repeat: Infinity,
                                ease: "linear",
                                delay: (duration / count) * i
                            }}
                        />
                    ));
                }
                
                if (anim.type === 'pulse-x' && isLine) {
                    const color = el.strokeColor || '#ff7e33';
                    const duration = 1 / (anim.speed || 1);
                    return el.points.slice(0, -1).map((p: number[], i: number) => {
                        const nextP = el.points[i + 1];
                        const midX = (p[0] + nextP[0]) / 2;
                        const midY = (p[1] + nextP[1]) / 2;
                        const absX = (el.x + midX + scrollX) * z;
                        const absY = (el.y + midY + scrollY) * z;
                        
                        return (
                            <motion.div
                                key={`${el.id}-x-${i}`}
                                style={{
                                    position: 'absolute',
                                    left: absX,
                                    top: absY,
                                    color: color,
                                    fontWeight: '900',
                                    fontSize: 24 * z,
                                    marginLeft: -12 * z,
                                    marginTop: -16 * z,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    lineHeight: 1
                                }}
                                animate={{ scale: [1, 1.8, 1], opacity: [0.3, 1, 0.3] }}
                                transition={{
                                    duration,
                                    repeat: Infinity,
                                    ease: "easeInOut"
                                }}
                            >
                                ✕
                            </motion.div>
                        );
                    });
                }

                return null;
            })}

            <style dangerouslySetInnerHTML={{__html: `
                @keyframes marching-ants-anim {
                    from { stroke-dashoffset: 20; }
                    to { stroke-dashoffset: 0; }
                }
                @keyframes pulse-border-anim {
                    0% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0; transform: scale(1.05); }
                    100% { opacity: 1; transform: scale(1); }
                }
            `}} />
        </div>
    );
};

export const EXCALIDRAW_WRAPPER_CSS = `
    .excalidraw-wrapper svg {
        display: inline-block;
    }
    .excalidraw-wrapper img, .excalidraw-wrapper svg, .excalidraw-wrapper video, .excalidraw-wrapper canvas, .excalidraw-wrapper audio, .excalidraw-wrapper iframe, .excalidraw-wrapper embed, .excalidraw-wrapper object {
        display: inline-block;
        vertical-align: baseline;
    }
`;

/** Parse serialized Excalidraw scene JSON into Excalidraw initialData. */
export const parseExcalidrawData = (raw?: string | null) => {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return {
            elements: parsed.elements || [],
            appState: {
                ...(parsed.appState || {}),
                collaborators: new Map(),
            },
        };
    } catch {
        return null;
    }
};
