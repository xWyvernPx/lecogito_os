/**
 * Review store — active block tracking, review list, thread data for AI Reviewer Cockpit.
 * Persisted to IndexedDB via idb-keyval so reviews survive page reloads.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Review, ReviewThread } from '@/types/api';
import { idbStorage } from '@/features/os/stores/idb-storage';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ReviewStoreState {
  /** ID of the blog post currently under review */
  postId: number | null;
  /** BlockNote block UUID that is currently active/highlighted */
  activeBlockId: string | null;
  /** All reviews returned by the AI for the current post */
  reviews: Review[];
  /** Threaded replies indexed by reviewId */
  threads: ReviewThread[];
  /** Whether a review run is in progress */
  isLoading: boolean;
  /** Whether the review drawer is visible in the editor */
  isDrawerOpen: boolean;
}

export interface ReviewStoreActions {
  setPostId: (postId: number) => void;
  setActiveBlockId: (blockId: string | null) => void;
  loadReviews: (reviews: Review[]) => void;
  addThread: (reviewId: string, thread: ReviewThread) => void;
  updateThread: (reviewId: string, thread: ReviewThread) => void;
  resolveReview: (reviewId: string) => void;
  setIsLoading: (loading: boolean) => void;
  toggleDrawer: () => void;
  setDrawerOpen: (open: boolean) => void;
  resetForPost: () => void;
}

export type ReviewStore = ReviewStoreState & ReviewStoreActions;

// ---------------------------------------------------------------------------
// Initial State (extracted for easy reset in tests)
// ---------------------------------------------------------------------------

const initialState: ReviewStoreState = {
  postId: null,
  activeBlockId: null,
  reviews: [],
  threads: [],
  isLoading: false,
  isDrawerOpen: false,
};

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useReviewStore = create<ReviewStore>()(
  persist(
    (set) => ({
      ...initialState,

      setPostId: (postId) => set({ postId }),

      setActiveBlockId: (blockId) => set({ activeBlockId: blockId }),

      loadReviews: (reviews) => set({ reviews }),

      addThread: (reviewId, thread) =>
        set((state) => ({
          threads: [...state.threads.filter((t) => t.reviewId !== reviewId), thread],
        })),

      updateThread: (reviewId, thread) =>
        set((state) => ({
          threads: state.threads.map((t) => (t.reviewId === reviewId ? thread : t)),
        })),

      resolveReview: (reviewId) =>
        set((state) => ({
          reviews: state.reviews.map((r) =>
            r.id === reviewId ? { ...r, resolved: true } : r
          ),
        })),

      setIsLoading: (loading) => set({ isLoading: loading }),

      toggleDrawer: () => set((state) => ({ isDrawerOpen: !state.isDrawerOpen })),

      setDrawerOpen: (open) => set({ isDrawerOpen: open }),

      resetForPost: () => set({ ...initialState }),
    }),
    {
      name: 'review-store',
      storage: createJSONStorage(() => idbStorage),
      // Don't persist ephemeral loading state
      partialize: (state) => ({
        postId: state.postId,
        activeBlockId: state.activeBlockId,
        reviews: state.reviews,
        threads: state.threads,
        isDrawerOpen: state.isDrawerOpen,
      }),
    }
  )
);
