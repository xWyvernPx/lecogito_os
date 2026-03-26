import { apiClient } from '@/lib/api-client';
import type { ApiResponse, Review, ReviewReply } from '@/types/api';

export const ReviewApi = {
  // POST /api/v1/reviews/posts/{postId}/run — Trigger AI review for all blocks
  runReviews: async (postId: number): Promise<ApiResponse<Review[]>> => {
    const response = await apiClient.post<ApiResponse<Review[]>>(
      `/reviews/posts/${postId}/run`
    );
    return response.data;
  },

  // GET /api/v1/reviews/posts/{postId} — Get existing reviews for a post
  getReviews: async (postId: number): Promise<ApiResponse<Review[]>> => {
    const response = await apiClient.get<ApiResponse<Review[]>>(
      `/reviews/posts/${postId}`
    );
    return response.data;
  },

  // POST /api/v1/reviews/{reviewId}/respond — Reply to a review thread
  respondToReview: async (
    reviewId: string,
    message: string
  ): Promise<ApiResponse<ReviewReply>> => {
    const response = await apiClient.post<ApiResponse<ReviewReply>>(
      `/reviews/${reviewId}/respond`,
      { message }
    );
    return response.data;
  },

  // PATCH /api/v1/reviews/{reviewId}/resolve — Mark a review as resolved
  resolveReview: async (reviewId: string): Promise<ApiResponse<Review>> => {
    const response = await apiClient.patch<ApiResponse<Review>>(
      `/reviews/${reviewId}/resolve`
    );
    return response.data;
  },
};
