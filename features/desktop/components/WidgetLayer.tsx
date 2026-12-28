import React, { useState } from 'react';
import { motion } from 'framer-motion';
import type { WidgetDef } from '@/types';
import { useOSStore } from '../../os/stores/os-store';
import { clampWidgetPosition } from '../../os/utils/layout';
import { ClockWidget } from './widgets/ClockWidget';
import { MusicPlayerWidget } from './widgets/MusicPlayerWidget';
import { KanbanTimerWidget } from './widgets/KanbanTimerWidget';

interface DraggableWidgetProps {
  widget: WidgetDef;
  onMove: (id: string, x: number, y: number) => void;
}

const DraggableWidget: React.FC<DraggableWidgetProps> = ({ widget, onMove }) => {
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, a, [data-no-drag]')) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startX = widget.x;
    const startY = widget.y;
    let moved = false;
    let latestPos = { x: startX, y: startY };

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;
      if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      moved = true;
      latestPos = clampWidgetPosition(
        startX + dx,
        startY + dy,
        widget.type,
        { width: window.innerWidth, height: window.innerHeight }
      );
      setDragPos(latestPos);
    };

    const finishDrag = () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', finishDrag);
      document.removeEventListener('pointercancel', finishDrag);
      setDragPos(null);
      if (moved) {
        onMove(widget.id, latestPos.x, latestPos.y);
      }
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', finishDrag);
    document.addEventListener('pointercancel', finishDrag);
  };

  const posX = dragPos ? dragPos.x : widget.x;
  const posY = dragPos ? dragPos.y : widget.y;

  return (
    <motion.div
      onPointerDown={handlePointerDown}
      initial={{ x: posX, y: posY, opacity: 0, scale: 0.92 }}
      animate={{ x: posX, y: posY, opacity: 1, scale: 1 }}
      transition={dragPos ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 28 }}
      style={{ position: 'absolute', top: 0, left: 0 }}
      className="pointer-events-auto cursor-grab active:cursor-grabbing max-w-[calc(100vw-16px)]"
    >
      {widget.type === 'clock' && <ClockWidget />}
      {widget.type === 'player' && <MusicPlayerWidget />}
      {widget.type === 'kanban-timer' && <KanbanTimerWidget />}
    </motion.div>
  );
};

export const WidgetLayer: React.FC = () => {
  const { widgets, moveWidget } = useOSStore();
  const activeWidgets = widgets.filter(w => w.isOpen);

  if (activeWidgets.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-[5] overflow-hidden">
      {activeWidgets.map(widget => (
        <DraggableWidget key={widget.id} widget={widget} onMove={moveWidget} />
      ))}
    </div>
  );
};
