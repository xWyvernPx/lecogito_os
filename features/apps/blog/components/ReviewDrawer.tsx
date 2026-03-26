import React from 'react';
import {
  X,
  Bot,
  AlertCircle,
  Info,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lightbulb,
} from 'lucide-react';
import type { Review } from '@/types/api';

interface ReviewDrawerProps {
  visible: boolean;
  isLoading?: boolean;
  reviews: Review[];
  activeBlockId: string | null;
  onSelectBlock: (blockId: string, reviewId: string) => void;
  onViewDetail: (reviewId: string) => void;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SEVERITY_CONFIG = {
  error: {
    bg: 'bg-red-50 border-red-300',
    badge: 'bg-red-100 text-red-700 border-red-200',
    icon: <AlertCircle size={12} className="text-red-500" />,
    dot: 'bg-red-500',
    label: 'Error',
  },
  warning: {
    bg: 'bg-amber-50 border-amber-300',
    badge: 'bg-amber-100 text-amber-700 border-amber-200',
    icon: <AlertTriangle size={12} className="text-amber-500" />,
    dot: 'bg-amber-500',
    label: 'Warning',
  },
  info: {
    bg: 'bg-blue-50 border-blue-300',
    badge: 'bg-blue-100 text-blue-700 border-blue-200',
    icon: <Info size={12} className="text-blue-500" />,
    dot: 'bg-blue-500',
    label: 'Info',
  },
} as const;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const ReviewDrawer: React.FC<ReviewDrawerProps> = ({
  visible,
  isLoading,
  reviews,
  activeBlockId,
  onSelectBlock,
  onViewDetail,
  onClose,
}) => {
  const unresolvedReviews = reviews.filter((r) => !r.resolved);
  const resolvedCount = reviews.filter((r) => r.resolved).length;

  return (
    <div
      className={`absolute inset-y-0 right-0 z-40 flex flex-col transition-transform duration-300 ease-in-out bg-[#fdfdfd] border-l-2 border-stone-800 ${
        visible ? 'translate-x-0' : 'translate-x-full'
      }`}
      style={{ width: '340px', boxShadow: '-4px 0 24px rgba(0,0,0,0.10)' }}
    >
      {/* Header */}
      <div className="h-10 shrink-0 bg-[#e8e4d9] border-b-2 border-stone-800 flex items-center justify-between px-4">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-2">
          <Bot size={13} />
          AI Reviews
          {unresolvedReviews.length > 0 && (
            <span className="bg-stone-800 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {unresolvedReviews.length}
            </span>
          )}
        </span>
        <button
          onClick={onClose}
          className="p-1 hover:bg-stone-200 rounded"
          aria-label="Close review drawer"
        >
          <X size={14} className="text-stone-600" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-40 gap-3 text-stone-400">
            <Loader2 size={24} className="animate-spin" />
            <p className="text-xs font-mono">Running AI analysis...</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 px-6 text-center">
            <Bot size={32} className="text-stone-200" />
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wide">
              No reviews yet
            </p>
            <p className="text-[11px] text-stone-400 leading-relaxed">
              Click "Run Reviews" to get AI feedback on this post.
            </p>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {/* Unresolved reviews */}
            {unresolvedReviews.map((review) => {
              const cfg = SEVERITY_CONFIG[review.severity];
              const isActive = activeBlockId === review.blockId;

              return (
                <ReviewCard
                  key={review.id}
                  review={review}
                  cfg={cfg}
                  isActive={isActive}
                  onSelectBlock={onSelectBlock}
                  onViewDetail={onViewDetail}
                />
              );
            })}

            {/* Resolved count hint */}
            {resolvedCount > 0 && (
              <div className="flex items-center gap-2 pt-2 pb-1 px-1 text-[11px] text-stone-400">
                <CheckCircle2 size={11} className="text-green-500" />
                {resolvedCount} review{resolvedCount > 1 ? 's' : ''} resolved
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// ReviewCard sub-component
// ---------------------------------------------------------------------------

interface ReviewCardProps {
  review: Review;
  cfg: (typeof SEVERITY_CONFIG)[keyof typeof SEVERITY_CONFIG];
  isActive: boolean;
  onSelectBlock: (blockId: string, reviewId: string) => void;
  onViewDetail: (reviewId: string) => void;
}

const ReviewCard: React.FC<ReviewCardProps> = ({
  review,
  cfg,
  isActive,
  onSelectBlock,
  onViewDetail,
}) => {
  return (
    <div
      className={`rounded-sm border p-3 cursor-pointer transition-all hover:shadow-sm ${cfg.bg} ${
        isActive ? 'ring-2 ring-stone-800' : ''
      }`}
      onClick={() => onSelectBlock(review.blockId, review.id)}
    >
      {/* Severity badge row */}
      <div className="flex items-center justify-between mb-2">
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${cfg.badge}`}
        >
          {cfg.icon}
          {cfg.label}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onViewDetail(review.id);
          }}
          className="text-stone-400 hover:text-stone-700 transition-colors"
          aria-label="Open full discussion"
          title="Open full discussion"
        >
          <ExternalLink size={11} />
        </button>
      </div>

      {/* Issue text */}
      <p className="text-[12px] text-stone-800 font-medium leading-snug mb-2">
        {review.issue}
      </p>

      {/* First suggestion hint */}
      {review.suggestions.length > 0 && (
        <div className="flex items-start gap-1.5 text-[11px] text-stone-500">
          <Lightbulb size={11} className="mt-0.5 shrink-0 text-amber-400" />
          <span className="italic leading-snug">{review.suggestions[0]}</span>
        </div>
      )}

      {/* Block ID hint */}
      <p className="text-[10px] text-stone-300 font-mono mt-2 truncate">
        block: {review.blockId.slice(0, 14)}…
      </p>
    </div>
  );
};
