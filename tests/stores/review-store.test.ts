/**
 * Tests for features/apps/blog/stores/review-store.ts
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useReviewStore } from '@/features/apps/blog/stores/review-store';
import type { Review, ReviewThread } from '@/types/api';

const resetStore = () =>
  useReviewStore.setState(useReviewStore.getInitialState());

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const mockReview: Review = {
  id: 'rev-1',
  postId: 42,
  blockId: 'block-abc-123',
  issue: 'Sentence is too long and hard to read.',
  suggestions: ['Split into two sentences.', 'Use active voice.'],
  severity: 'warning',
  aiGeneratedAt: '2026-03-25T10:00:00.000Z',
  resolved: false,
};

const mockReview2: Review = {
  id: 'rev-2',
  postId: 42,
  blockId: 'block-def-456',
  issue: 'Missing transition word.',
  suggestions: ['Add "However" or "Furthermore".'],
  severity: 'info',
  aiGeneratedAt: '2026-03-25T10:00:01.000Z',
  resolved: false,
};

const mockThread: ReviewThread = {
  reviewId: 'rev-1',
  replies: [
    {
      id: 'reply-1',
      content: 'This sentence reads better when split.',
      role: 'assistant',
      createdAt: '2026-03-25T10:01:00.000Z',
    },
  ],
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ReviewStore', () => {
  beforeEach(resetStore);

  // ------ Initial state --------------------------------------------------
  describe('initial state', () => {
    it('has null postId', () => {
      expect(useReviewStore.getState().postId).toBeNull();
    });

    it('has null activeBlockId', () => {
      expect(useReviewStore.getState().activeBlockId).toBeNull();
    });

    it('has empty reviews array', () => {
      expect(useReviewStore.getState().reviews).toEqual([]);
    });

    it('has empty threads array', () => {
      expect(useReviewStore.getState().threads).toEqual([]);
    });

    it('has isLoading false', () => {
      expect(useReviewStore.getState().isLoading).toBe(false);
    });

    it('has drawer closed', () => {
      expect(useReviewStore.getState().isDrawerOpen).toBe(false);
    });
  });

  // ------ setPostId -------------------------------------------------------
  describe('setPostId', () => {
    it('sets the postId', () => {
      useReviewStore.getState().setPostId(42);
      expect(useReviewStore.getState().postId).toBe(42);
    });
  });

  // ------ setActiveBlockId ------------------------------------------------
  describe('setActiveBlockId', () => {
    it('sets activeBlockId to block UUID', () => {
      useReviewStore.getState().setActiveBlockId('block-abc-123');
      expect(useReviewStore.getState().activeBlockId).toBe('block-abc-123');
    });

    it('clears activeBlockId with null', () => {
      useReviewStore.getState().setActiveBlockId('block-abc-123');
      useReviewStore.getState().setActiveBlockId(null);
      expect(useReviewStore.getState().activeBlockId).toBeNull();
    });
  });

  // ------ loadReviews -----------------------------------------------------
  describe('loadReviews', () => {
    it('stores and retrieves reviews', () => {
      useReviewStore.getState().loadReviews([mockReview, mockReview2]);
      const { reviews } = useReviewStore.getState();
      expect(reviews).toHaveLength(2);
      expect(reviews[0].id).toBe('rev-1');
      expect(reviews[1].id).toBe('rev-2');
    });

    it('replaces previous reviews on reload', () => {
      useReviewStore.getState().loadReviews([mockReview]);
      useReviewStore.getState().loadReviews([mockReview2]);
      expect(useReviewStore.getState().reviews).toHaveLength(1);
      expect(useReviewStore.getState().reviews[0].id).toBe('rev-2');
    });
  });

  // ------ addThread -------------------------------------------------------
  describe('addThread', () => {
    it('appends a new thread', () => {
      useReviewStore.getState().addThread('rev-1', mockThread);
      expect(useReviewStore.getState().threads).toHaveLength(1);
      expect(useReviewStore.getState().threads[0].reviewId).toBe('rev-1');
    });

    it('replaces existing thread with same reviewId', () => {
      const updated: ReviewThread = {
        ...mockThread,
        replies: [
          ...mockThread.replies,
          {
            id: 'reply-2',
            content: 'User correction here.',
            role: 'user',
            createdAt: '2026-03-25T10:02:00.000Z',
          },
        ],
      };
      useReviewStore.getState().addThread('rev-1', mockThread);
      useReviewStore.getState().addThread('rev-1', updated);
      const { threads } = useReviewStore.getState();
      expect(threads).toHaveLength(1);
      expect(threads[0].replies).toHaveLength(2);
    });
  });

  // ------ resolveReview ---------------------------------------------------
  describe('resolveReview', () => {
    it('marks a review as resolved', () => {
      useReviewStore.getState().loadReviews([mockReview, mockReview2]);
      useReviewStore.getState().resolveReview('rev-1');
      const { reviews } = useReviewStore.getState();
      expect(reviews.find((r) => r.id === 'rev-1')?.resolved).toBe(true);
      expect(reviews.find((r) => r.id === 'rev-2')?.resolved).toBe(false);
    });
  });

  // ------ drawer ----------------------------------------------------------
  describe('drawer actions', () => {
    it('toggleDrawer flips isDrawerOpen', () => {
      expect(useReviewStore.getState().isDrawerOpen).toBe(false);
      useReviewStore.getState().toggleDrawer();
      expect(useReviewStore.getState().isDrawerOpen).toBe(true);
      useReviewStore.getState().toggleDrawer();
      expect(useReviewStore.getState().isDrawerOpen).toBe(false);
    });

    it('setDrawerOpen sets drawer state directly', () => {
      useReviewStore.getState().setDrawerOpen(true);
      expect(useReviewStore.getState().isDrawerOpen).toBe(true);
      useReviewStore.getState().setDrawerOpen(false);
      expect(useReviewStore.getState().isDrawerOpen).toBe(false);
    });
  });

  // ------ setIsLoading ----------------------------------------------------
  describe('setIsLoading', () => {
    it('sets isLoading to true', () => {
      useReviewStore.getState().setIsLoading(true);
      expect(useReviewStore.getState().isLoading).toBe(true);
    });

    it('sets isLoading back to false', () => {
      useReviewStore.getState().setIsLoading(true);
      useReviewStore.getState().setIsLoading(false);
      expect(useReviewStore.getState().isLoading).toBe(false);
    });
  });

  // ------ resetForPost ----------------------------------------------------
  describe('resetForPost', () => {
    it('clears all state including reviews and threads', () => {
      useReviewStore.getState().setPostId(42);
      useReviewStore.getState().loadReviews([mockReview]);
      useReviewStore.getState().addThread('rev-1', mockThread);
      useReviewStore.getState().setActiveBlockId('block-abc-123');
      useReviewStore.getState().setDrawerOpen(true);

      useReviewStore.getState().resetForPost();

      const state = useReviewStore.getState();
      expect(state.postId).toBeNull();
      expect(state.activeBlockId).toBeNull();
      expect(state.reviews).toEqual([]);
      expect(state.threads).toEqual([]);
      expect(state.isDrawerOpen).toBe(false);
    });
  });
});
