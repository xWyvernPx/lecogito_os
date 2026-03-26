import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Bot,
  AlertCircle,
  Info,
  AlertTriangle,
  CheckCircle2,
  Send,
  ArrowLeft,
  Loader2,
  Lightbulb,
  MessageSquare,
} from 'lucide-react';
import { RetroButton } from '@/components/ui/retro-ui';
import { BlogContentRenderer } from './components/BlogContentRenderer';
import { useReviewStore } from './stores/review-store';
import { useRespondToReview, useResolveReview } from '@/services';
import { toast } from 'sonner';
import type { BlogPost } from './utils';
import type { Review } from '@/types/api';

interface ReviewPageProps {
  post: BlogPost;
  onBack: () => void;
}

// ---------------------------------------------------------------------------
// Severity config
// ---------------------------------------------------------------------------

const SEVERITY_CONFIG = {
  error: {
    bg: 'bg-red-50 border-red-200',
    badge: 'bg-red-100 text-red-700 border-red-300',
    icon: <AlertCircle size={14} className="text-red-500" />,
    label: 'Error',
  },
  warning: {
    bg: 'bg-amber-50 border-amber-200',
    badge: 'bg-amber-100 text-amber-700 border-amber-300',
    icon: <AlertTriangle size={14} className="text-amber-500" />,
    label: 'Warning',
  },
  info: {
    bg: 'bg-blue-50 border-blue-200',
    badge: 'bg-blue-100 text-blue-700 border-blue-300',
    icon: <Info size={14} className="text-blue-500" />,
    label: 'Info',
  },
} as const;

// ---------------------------------------------------------------------------
// ReviewPage
// ---------------------------------------------------------------------------

export const ReviewPage: React.FC<ReviewPageProps> = ({ post, onBack }) => {
  const reviews = useReviewStore((s) => s.reviews);
  const threads = useReviewStore((s) => s.threads);
  const activeBlockId = useReviewStore((s) => s.activeBlockId);
  const setActiveBlockId = useReviewStore((s) => s.setActiveBlockId);
  const resolveReviewInStore = useReviewStore((s) => s.resolveReview);
  const addThread = useReviewStore((s) => s.addThread);

  const unresolvedReviews = useMemo(
    () => reviews.filter((r) => !r.resolved),
    [reviews]
  );

  // Active review index within unresolved list
  const [activeIdx, setActiveIdx] = useState(0);
  const [replyInput, setReplyInput] = useState('');

  const activeReview: Review | undefined = unresolvedReviews[activeIdx];
  const activeThread = activeReview
    ? threads.find((t) => t.reviewId === activeReview.id)
    : undefined;

  const respondMutation = useRespondToReview();
  const resolveMutation = useResolveReview();

  const handleSelectReview = (idx: number) => {
    setActiveIdx(idx);
    setReplyInput('');
    if (unresolvedReviews[idx]) {
      setActiveBlockId(unresolvedReviews[idx].blockId);
    }
  };

  const handlePrev = () => {
    if (activeIdx > 0) handleSelectReview(activeIdx - 1);
  };

  const handleNext = () => {
    if (activeIdx < unresolvedReviews.length - 1) handleSelectReview(activeIdx + 1);
  };

  const handleReply = () => {
    if (!activeReview || !replyInput.trim()) return;

    respondMutation.mutate(
      { reviewId: activeReview.id, message: replyInput.trim() },
      {
        onSuccess: (data) => {
          const newReply = data.data;
          const existing = threads.find((t) => t.reviewId === activeReview.id);
          addThread(activeReview.id, {
            reviewId: activeReview.id,
            replies: [...(existing?.replies ?? []), newReply],
          });
          setReplyInput('');
        },
        onError: () => {
          toast.error('Failed to send reply. Please try again.');
        },
      }
    );
  };

  const handleResolve = () => {
    if (!activeReview) return;

    resolveMutation.mutate(activeReview.id, {
      onSuccess: () => {
        resolveReviewInStore(activeReview.id);
        // Move to next unresolved or reset
        if (activeIdx >= unresolvedReviews.length - 1) {
          setActiveIdx(Math.max(0, unresolvedReviews.length - 2));
        }
        toast.success('Review resolved!');
      },
      onError: () => {
        toast.error('Failed to resolve. Please try again.');
      },
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#fdfdfd]">
      {/* Header bar */}
      <div className="h-12 border-b-2 border-stone-800 bg-[#e8e4d9] flex items-center justify-between px-4 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-bold text-stone-600 hover:text-stone-900 transition-colors"
            aria-label="Return to editing"
          >
            <ArrowLeft size={14} />
            Return to Editing
          </button>
          <div className="h-4 w-px bg-stone-400" />
          <div className="flex items-center gap-2">
            <Bot size={14} className="text-stone-500" />
            <span className="text-sm font-bold text-stone-700 font-serif">
              AI Review Cockpit
            </span>
            <span className="text-xs text-stone-400 font-mono">
              — {post.title}
            </span>
          </div>
        </div>

        {/* Review navigation */}
        {unresolvedReviews.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-500 font-mono">
              {activeIdx + 1} / {unresolvedReviews.length}
            </span>
            <button
              onClick={handlePrev}
              disabled={activeIdx === 0}
              className="p-1 hover:bg-stone-200 rounded disabled:opacity-30"
              aria-label="Previous review"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={handleNext}
              disabled={activeIdx >= unresolvedReviews.length - 1}
              className="p-1 hover:bg-stone-200 rounded disabled:opacity-30"
              aria-label="Next review"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-hidden flex">
        {/* Left: Review list sidebar + content scrollable area */}
        <div className="flex flex-col" style={{ width: '300px', borderRight: '2px solid #292524' }}>
          {/* Review list */}
          <div className="bg-[#f5f3ee] border-b border-stone-200 overflow-y-auto" style={{ maxHeight: '280px' }}>
            <div className="p-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 px-1 pb-2">
                Reviews ({unresolvedReviews.length} open)
              </p>
              {unresolvedReviews.length === 0 ? (
                <div className="flex flex-col items-center py-6 gap-2 text-stone-300">
                  <CheckCircle2 size={20} />
                  <p className="text-[11px] text-center">All reviews resolved!</p>
                </div>
              ) : (
                unresolvedReviews.map((review, idx) => {
                  const cfg = SEVERITY_CONFIG[review.severity];
                  const isActive = idx === activeIdx;
                  return (
                    <button
                      key={review.id}
                      onClick={() => handleSelectReview(idx)}
                      className={`w-full text-left p-2 rounded-sm mb-1 border transition-all ${cfg.bg} ${
                        isActive ? 'ring-2 ring-stone-800 shadow-sm' : 'hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        {cfg.icon}
                        <span className="text-[10px] font-bold uppercase tracking-wide text-stone-600">
                          {cfg.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-700 leading-snug line-clamp-2">
                        {review.issue}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Post content (read-only, fills remaining space) */}
          <div className="flex-1 overflow-y-auto">
            <div
              className="p-4 prose prose-stone prose-sm prose-headings:font-bold prose-headings:text-stone-900 max-w-none"
              style={{ fontSize: '13px' }}
            >
              <h2 className="text-lg font-black text-stone-900 mb-4 font-serif">
                {post.title}
              </h2>
              <BlogContentRenderer
                content={post.content ?? ''}
                contentType={post.contentType}
              />
            </div>
          </div>
        </div>

        {/* Right: Active review thread */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!activeReview ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-stone-300">
              <Bot size={40} />
              <p className="text-sm text-stone-400">
                {reviews.length === 0
                  ? 'No reviews yet. Run reviews from the editor.'
                  : 'All reviews resolved. Great work!'}
              </p>
              <RetroButton variant="ghost" size="sm" onClick={onBack} icon={<ArrowLeft size={14} />}>
                Back to Editor
              </RetroButton>
            </div>
          ) : (
            <>
              {/* Thread header */}
              <div className="shrink-0 p-4 border-b border-stone-200 bg-white">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {SEVERITY_CONFIG[activeReview.severity].icon}
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                          SEVERITY_CONFIG[activeReview.severity].badge
                        }`}
                      >
                        {SEVERITY_CONFIG[activeReview.severity].label}
                      </span>
                      <span className="text-[10px] text-stone-400 font-mono">
                        block: {activeReview.blockId.slice(0, 14)}…
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-stone-800 leading-snug">
                      {activeReview.issue}
                    </p>
                  </div>
                  <button
                    onClick={handleResolve}
                    disabled={resolveMutation.isPending}
                    className="shrink-0 flex items-center gap-1.5 text-[11px] font-bold text-green-600 hover:text-green-800 border border-green-300 hover:border-green-600 px-2 py-1 rounded-sm transition-colors disabled:opacity-50"
                    aria-label="Resolve this review"
                  >
                    {resolveMutation.isPending ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={11} />
                    )}
                    Resolve
                  </button>
                </div>

                {/* Suggestions */}
                {activeReview.suggestions.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-stone-400 flex items-center gap-1">
                      <Lightbulb size={10} className="text-amber-400" />
                      Suggestions
                    </p>
                    <ul className="space-y-1">
                      {activeReview.suggestions.map((s, i) => (
                        <li key={i} className="text-xs text-stone-600 flex items-start gap-1.5">
                          <span className="text-stone-300 mt-0.5">•</span>
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Thread replies */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-stone-50">
                {activeThread && activeThread.replies.length > 0 ? (
                  activeThread.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className={`flex gap-3 ${reply.role === 'user' ? 'flex-row-reverse' : ''}`}
                    >
                      <div
                        className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border ${
                          reply.role === 'assistant'
                            ? 'bg-stone-800 text-white border-stone-800'
                            : 'bg-white text-stone-700 border-stone-300'
                        }`}
                      >
                        {reply.role === 'assistant' ? <Bot size={12} /> : 'You'}
                      </div>
                      <div
                        className={`flex-1 rounded-sm p-3 text-xs leading-relaxed border ${
                          reply.role === 'assistant'
                            ? 'bg-white border-stone-200 text-stone-700'
                            : 'bg-stone-800 text-white border-stone-800'
                        }`}
                      >
                        {reply.content}
                        <p
                          className={`text-[10px] mt-1.5 ${
                            reply.role === 'assistant' ? 'text-stone-300' : 'text-stone-400'
                          }`}
                        >
                          {new Date(reply.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center py-8 gap-2 text-stone-300">
                    <MessageSquare size={24} />
                    <p className="text-xs text-center">
                      No replies yet. Ask the AI a question about this issue.
                    </p>
                  </div>
                )}
              </div>

              {/* Reply input */}
              <div className="shrink-0 bg-white border-t-2 border-stone-800 p-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleReply();
                      }
                    }}
                    placeholder="Ask AI about this issue…"
                    disabled={respondMutation.isPending}
                    className="flex-1 bg-stone-50 border border-stone-300 text-xs px-3 py-2 rounded-sm focus:outline-none focus:ring-1 focus:ring-stone-800 disabled:opacity-50 placeholder:text-stone-300"
                  />
                  <button
                    onClick={handleReply}
                    disabled={!replyInput.trim() || respondMutation.isPending}
                    className="px-3 py-2 bg-stone-800 text-white rounded-sm hover:bg-stone-700 disabled:opacity-40 transition-colors"
                    aria-label="Send reply"
                  >
                    {respondMutation.isPending ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Send size={13} />
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-stone-300 mt-1.5">
                  Press Enter to send · AI responses powered by Spring AI
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
