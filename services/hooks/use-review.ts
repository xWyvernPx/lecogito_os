import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReviewApi } from '../api/review.api';
import type { Review } from '@/types/api';

// ==================== Query Keys ====================

export const reviewKeys = {
  all: ['reviews'] as const,
  byPost: (postId: number) => [...reviewKeys.all, 'post', postId] as const,
  detail: (reviewId: string) => [...reviewKeys.all, 'detail', reviewId] as const,
};

// ==================== Query Hooks ====================

export const usePostReviews = (postId: number, enabled = true) => {
  return useQuery({
    queryKey: reviewKeys.byPost(postId),
    queryFn: () => ReviewApi.getReviews(postId),
    enabled: enabled && postId > 0,
    select: (data) => data.data as Review[],
  });
};

// ==================== Mutation Hooks ====================

export const useRunReviews = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: number) => ReviewApi.runReviews(postId),
    onSuccess: (data, postId) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.byPost(postId) });
      // Cache the fresh result immediately
      queryClient.setQueryData(reviewKeys.byPost(postId), data);
    },
  });
};

export const useRespondToReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reviewId, message }: { reviewId: string; message: string }) =>
      ReviewApi.respondToReview(reviewId, message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
};

export const useResolveReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reviewId: string) => ReviewApi.resolveReview(reviewId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
};
