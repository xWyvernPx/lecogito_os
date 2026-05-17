import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLoginScreen } from '@/features/system/login/hooks/use-login';
import { useAuthStore } from '@/features/os/stores/auth-store';
import { useSystemStore } from '@/features/os/stores/system-store';
import { useUserStore } from '@/features/os/stores/user-store';

const authMocks = vi.hoisted(() => ({
    loginMutateAsync: vi.fn(),
    socialMutateAsync: vi.fn(),
    verifyMutateAsync: vi.fn(),
}));

vi.mock('@/services', () => ({
    useLogin: () => ({ mutateAsync: authMocks.loginMutateAsync }),
    useSocialLogin: () => ({ mutateAsync: authMocks.socialMutateAsync }),
    useVerifyToken: () => ({ mutateAsync: authMocks.verifyMutateAsync }),
}));

const resetStores = () => {
    useAuthStore.setState({
        token: null,
        refreshToken: null,
        tokenExpires: null,
        user: null,
        isAuthenticated: false,
    });
    useUserStore.setState({
        currentUser: null,
        knownUsers: [],
    });
    useSystemStore.setState({
        systemState: 'booting',
        lastBootTime: 0,
        _hasHydrated: false,
        theme: 'bone',
        language: 'en',
        caffeineLevel: 100,
        isCalendarConnected: false,
        desktopSideImage: null,
        currentWorkspace: 1,
    });
};

const createLoginResponse = (overrides?: Partial<{ email: string; fullName: string; role: 'ADMIN' | 'USER' | 'CONTRIBUTOR'; avatarUrl: string }>) => ({
    accessToken: 'token-123',
    refreshToken: 'refresh-456',
    user: {
        id: 42,
        email: overrides?.email ?? 'developer@example.com',
        fullName: overrides?.fullName ?? 'GitHub Dev',
        avatarUrl: overrides?.avatarUrl ?? '',
        role: overrides?.role ?? 'USER',
    },
});

describe('useLoginScreen', () => {
    beforeEach(() => {
        resetStores();
        authMocks.loginMutateAsync.mockReset();
        authMocks.socialMutateAsync.mockReset();
        authMocks.verifyMutateAsync.mockReset();
        window.history.pushState({}, '', '/');
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens a provider popup and completes GitHub login from the callback message', async () => {
        const popupState = { closed: false };
        const popup = {
            close: vi.fn(() => {
                popupState.closed = true;
            }),
            focus: vi.fn(),
            get closed() {
                return popupState.closed;
            },
        } as unknown as Window;

        vi.spyOn(window, 'open').mockReturnValue(popup);
        authMocks.socialMutateAsync.mockResolvedValue({
            status: 200,
            message: 'OK',
            success: true,
            data: createLoginResponse(),
        });

        const { result } = renderHook(() => useLoginScreen());

        act(() => {
            result.current.handleSocialLogin('github');
        });

        expect(result.current.isLoading).toBe(true);
        expect(result.current.socialLoadingProvider).toBe('github');
        expect(window.open).toHaveBeenCalledTimes(1);

        const openUrl = window.open.mock.calls[0][0] as string;
        const parsedUrl = new URL(openUrl);
        expect(parsedUrl.pathname).toContain('/auth/oauth/github');
        expect(parsedUrl.searchParams.get('redirectUri')).toContain('oauth_callback=1');

        act(() => {
            window.dispatchEvent(
                new MessageEvent('message', {
                    origin: window.location.origin,
                    data: {
                        type: 'cogito-social-login',
                        payload: {
                            provider: 'github',
                            code: 'oauth-code',
                            redirectUri: 'https://example.com/callback',
                        },
                    },
                })
            );
        });

        await act(async () => {
            await Promise.resolve();
        });

        expect(authMocks.socialMutateAsync).toHaveBeenCalledWith({
            provider: 'github',
            code: 'oauth-code',
            redirectUri: 'https://example.com/callback',
        });
        expect(useAuthStore.getState().isAuthenticated).toBe(true);
        expect(useUserStore.getState().currentUser).toMatchObject({
            email: 'developer@example.com',
            provider: 'github',
            type: 'user',
        });
        expect(useSystemStore.getState().systemState).toBe('running');
        expect(result.current.socialLoadingProvider).toBeNull();
        expect(result.current.isLoading).toBe(false);
    });

    it('clears loading and reports cancellation when the provider popup is closed', async () => {
        vi.useFakeTimers();

        let popupClosed = false;
        const popup = {
            close: vi.fn(() => {
                popupClosed = true;
            }),
            focus: vi.fn(),
            get closed() {
                return popupClosed;
            },
        } as unknown as Window;

        vi.spyOn(window, 'open').mockReturnValue(popup);

        const { result } = renderHook(() => useLoginScreen());

        act(() => {
            result.current.handleSocialLogin('google');
        });

        expect(result.current.socialLoadingProvider).toBe('google');

        popupClosed = true;

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(result.current.error).toBe('Authentication was cancelled.');
        expect(result.current.isLoading).toBe(false);
        expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    it('keeps the email OTP flow working and logs the user into the OS', async () => {
        authMocks.verifyMutateAsync.mockResolvedValue({
            status: 200,
            message: 'OK',
            success: true,
            data: createLoginResponse({
                email: 'mail@example.com',
                fullName: 'Mail User',
                role: 'ADMIN',
            }),
        });

        const { result } = renderHook(() => useLoginScreen());

        act(() => {
            result.current.setEmail('mail@example.com');
            result.current.setOtp('123456');
        });

        await act(async () => {
            await result.current.handleOtpSubmit({ preventDefault: () => undefined } as React.FormEvent);
        });

        expect(authMocks.verifyMutateAsync).toHaveBeenCalledWith({
            email: 'mail@example.com',
            code: '123456',
        });
        expect(useAuthStore.getState().isAuthenticated).toBe(true);
        expect(useUserStore.getState().currentUser).toMatchObject({
            email: 'mail@example.com',
            provider: 'email',
            type: 'admin',
        });
        expect(useSystemStore.getState().systemState).toBe('running');
    });
});
