import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authKeys, useSocialLogin } from '@/services/hooks/use-auth';
import { AuthApi } from '@/services/api/auth.api';

const loginResponse = {
    status: 200,
    message: 'OK',
    success: true,
    data: {
        accessToken: 'token-123',
        refreshToken: 'refresh-456',
        user: {
            id: 42,
            email: 'developer@example.com',
            fullName: 'GitHub Dev',
            avatarUrl: '',
            role: 'USER' as const,
        },
    },
};

describe('useSocialLogin', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('calls the social auth API and invalidates auth me queries on success', async () => {
        const queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false },
                mutations: { retry: false },
            },
        });
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
        const socialLoginSpy = vi.spyOn(AuthApi, 'socialLogin').mockResolvedValue(loginResponse);

        const wrapper: React.FC<React.PropsWithChildren> = ({ children }) =>
            React.createElement(QueryClientProvider, { client: queryClient }, children);

        const { result } = renderHook(() => useSocialLogin(), { wrapper });

        await act(async () => {
            await result.current.mutateAsync({
                provider: 'github',
                code: 'oauth-code',
                redirectUri: 'https://example.com/callback',
            });
        });

        expect(socialLoginSpy).toHaveBeenCalledWith({
            provider: 'github',
            code: 'oauth-code',
            redirectUri: 'https://example.com/callback',
        });
        await waitFor(() => {
            expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: authKeys.me() });
        });
    });
});
