import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { useOSStore } from '@/features/os/stores/os-store';
import { useAuthStore } from '@/features/os/stores/auth-store';
import { UserProfile } from '@/types';
import { useLogin, useSocialLogin, useVerifyToken } from '@/services';
import type { SocialAuthProvider, SocialAuthRequest, UserDto } from '@/types/api';
import { LoginView } from '../constants';

const SOCIAL_LOGIN_MESSAGE_TYPE = 'cogito-social-login' as const;

interface SocialAuthCallbackPayload extends SocialAuthRequest {
    error?: string;
    errorDescription?: string;
}

interface SocialAuthMessage {
    type: typeof SOCIAL_LOGIN_MESSAGE_TYPE;
    payload: SocialAuthCallbackPayload;
}

const isSocialAuthProvider = (provider: string | null): provider is SocialAuthProvider => {
    return provider === 'github' || provider === 'google';
};

const buildUserProfile = (authUser: UserDto, provider: UserProfile['provider']): UserProfile => ({
    id: authUser.id.toString(),
    name: authUser.fullName,
    email: authUser.email,
    avatar: authUser.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${authUser.email}&backgroundColor=ffdfbf`,
    type: authUser.role === 'ADMIN' ? 'admin' : 'user',
    provider,
});

const getErrorMessage = (error: unknown, fallback: string) => {
    if (typeof error === 'object' && error !== null) {
        const maybeError = error as { response?: { data?: { message?: string } }; message?: string };
        return maybeError.response?.data?.message ?? maybeError.message ?? fallback;
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return fallback;
};

const buildOAuthCallbackUrl = (provider: SocialAuthProvider) => {
    const callbackUrl = new URL(`${window.location.origin}${window.location.pathname}`);
    callbackUrl.searchParams.set('oauth_callback', '1');
    callbackUrl.searchParams.set('provider', provider);
    return callbackUrl.toString();
};

const buildOAuthStartUrl = (provider: SocialAuthProvider) => {
    const base = apiClient.defaults.baseURL ?? '';
    // baseURL may be relative (e.g. "/api/v1") in local dev — URL() requires an absolute URL
    const absoluteBase = base.startsWith('http') ? base : `${window.location.origin}${base}`;
    const startUrl = new URL(`${absoluteBase}/auth/oauth/${provider}`);
    startUrl.searchParams.set('redirectUri', buildOAuthCallbackUrl(provider));
    return startUrl.toString();
};

const parseOAuthCallbackPayload = (): SocialAuthCallbackPayload | null => {
    const searchParams = new URLSearchParams(window.location.search);

    if (searchParams.get('oauth_callback') !== '1') {
        return null;
    }

    const provider = searchParams.get('provider');
    if (!isSocialAuthProvider(provider)) {
        return null;
    }

    return {
        provider,
        code: searchParams.get('code') ?? undefined,
        credential: searchParams.get('credential') ?? undefined,
        codeVerifier: searchParams.get('codeVerifier') ?? undefined,
        error: searchParams.get('error') ?? undefined,
        errorDescription: searchParams.get('error_description') ?? undefined,
        redirectUri: `${window.location.origin}${window.location.pathname}`,
    };
};

const isSocialAuthMessage = (value: unknown): value is SocialAuthMessage => {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const maybeMessage = value as { type?: string; payload?: SocialAuthCallbackPayload };
    return maybeMessage.type === SOCIAL_LOGIN_MESSAGE_TYPE && maybeMessage.payload !== undefined;
};

export const useLoginScreen = () => {
    const { login, knownUsers, removeKnownUser, currentUser } = useOSStore();
    const { user: authUser, isAuthenticated } = useAuthStore();
    const authLogin = useAuthStore(state => state.login);

    // State
    const [view, setView] = useState<LoginView>('USER_SELECT');
    const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [socialProvider, setSocialProvider] = useState<SocialAuthProvider | null>(null);

    // Email Flow State
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [emailStep, setEmailStep] = useState<'INPUT' | 'VERIFY'>('INPUT');

    const socialPopupRef = useRef<Window | null>(null);
    const socialPollingRef = useRef<number | null>(null);

    // Auto-login on page reload — handles the case where valid tokens are already stored
    // but systemState is still 'login' (e.g. after a hard refresh).
    // Active login flows (social + email) call login() directly instead.
    useEffect(() => {
        if (isAuthenticated && authUser && !currentUser) {
            login(buildUserProfile(authUser, 'email'));
        }
    }, [authUser, currentUser, isAuthenticated, login]);

    const stopSocialPolling = useCallback(() => {
        if (socialPollingRef.current !== null) {
            window.clearInterval(socialPollingRef.current);
            socialPollingRef.current = null;
        }
    }, []);

    const clearSocialTracking = useCallback((closePopup = true) => {
        stopSocialPolling();

        if (closePopup && socialPopupRef.current && !socialPopupRef.current.closed) {
            socialPopupRef.current.close();
        }

        socialPopupRef.current = null;
        setSocialProvider(null);
    }, [stopSocialPolling]);

    // Reset state when switching views
    useEffect(() => {
        setError(null);
        setIsLoading(false);

        if (view !== 'AUTH_METHOD') {
            clearSocialTracking();
        }
    }, [clearSocialTracking, selectedUser, view]);

    useEffect(() => {
        const callbackPayload = parseOAuthCallbackPayload();

        if (!callbackPayload) {
            return;
        }

        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete('oauth_callback');
        currentUrl.searchParams.delete('provider');
        currentUrl.searchParams.delete('code');
        currentUrl.searchParams.delete('credential');
        currentUrl.searchParams.delete('codeVerifier');
        currentUrl.searchParams.delete('error');
        currentUrl.searchParams.delete('error_description');
        window.history.replaceState({}, document.title, `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);

        if (window.opener) {
            window.opener.postMessage(
                { type: SOCIAL_LOGIN_MESSAGE_TYPE, payload: callbackPayload },
                window.location.origin
            );
            window.close();
            return;
        }

        setView('AUTH_METHOD');
        setSocialProvider(callbackPayload.provider);
        setIsLoading(true);
        void completeSocialLogin(callbackPayload);
    }, []);

    useEffect(() => {
        const handleMessage = (event: MessageEvent<unknown>) => {
            if (event.origin !== window.location.origin) {
                return;
            }

            if (!isSocialAuthMessage(event.data)) {
                return;
            }

            void completeSocialLogin(event.data.payload);
        };

        window.addEventListener('message', handleMessage);

        return () => {
            window.removeEventListener('message', handleMessage);
        };
    }, []);

    // --- API Hooks ---
    const { mutateAsync: loginMutateAsync } = useLogin();
    const { mutateAsync: socialLoginMutateAsync } = useSocialLogin();
    const { mutateAsync: verifyMutateAsync } = useVerifyToken();

    const completeSocialLogin = useCallback(async (payload: SocialAuthCallbackPayload) => {
        stopSocialPolling();
        setError(null);

        if (payload.error || (!payload.code && !payload.credential)) {
            setError(payload.errorDescription ?? payload.error ?? 'Authentication was cancelled.');
            setIsLoading(false);
            clearSocialTracking();
            return;
        }

        try {
            const response = await socialLoginMutateAsync(payload);

            if (response.success) {
                authLogin(response.data);
                // Call OS login directly here — don't rely on the useEffect + batching
                // chain, which has a timing gap between authLogin (Zustand) and the
                // React state update for lastAuthProvider.
                const userProfile = buildUserProfile(response.data.user, payload.provider);
                login(userProfile);
                setIsLoading(false);
                clearSocialTracking();
            } else {
                setError(response.message || 'Failed to complete social login');
                setIsLoading(false);
                clearSocialTracking();
            }
        } catch (error) {
            setError(getErrorMessage(error, 'Failed to complete social login'));
            setIsLoading(false);
            clearSocialTracking();
        }
    }, [authLogin, clearSocialTracking, login, socialLoginMutateAsync, stopSocialPolling]);

    // --- Handlers ---

    const handleLogin = useCallback((user: UserProfile) => {
        setIsLoading(true);
        setTimeout(() => {
            login(user);
        }, 1200);
    }, [login]);

    const handleUserClick = useCallback((user: UserProfile) => {
        setSelectedUser(user);
        if (user.type === 'guest') {
            // Guest logs in immediately
            handleLogin(user);
        } else if (user.provider === 'github' || user.provider === 'google') {
            // Social login users — return to auth method to re-authenticate via the same provider
            setView('AUTH_METHOD');
        } else if (user.email) {
            const knownUserEmail = user.email;
            // Known user - trigger email verification flow
            setEmail(knownUserEmail);
            setView('EMAIL_FLOW');
            setEmailStep('INPUT');
            // Auto-submit to send verification code
            setTimeout(() => {
                handleEmailSubmitForKnownUser(knownUserEmail);
            }, 300);
        }
    }, [handleLogin]);

    const handleEmailSubmitForKnownUser = useCallback(async (userEmail: string) => {
        setError(null);
        setIsLoading(true);
        
        try {
            const response = await loginMutateAsync({ email: userEmail });
            
            if (response.success) {
                setIsLoading(false);
                setEmailStep('VERIFY');
            } else {
                setError(response.message || 'Failed to send verification code');
                setIsLoading(false);
            }
        } catch (err: any) {
            setError(getErrorMessage(err, 'Failed to send verification code'));
            setIsLoading(false);
        }
    }, [loginMutateAsync]);

    const handleSocialLogin = useCallback((provider: SocialAuthProvider) => {
        if (isLoading) {
            return;
        }

        setError(null);
        setIsLoading(true);
        setSocialProvider(provider);

        const startUrl = buildOAuthStartUrl(provider);
        const popup = window.open(startUrl, `cogito-oauth-${provider}`, 'width=600,height=700');

        if (!popup) {
            window.location.assign(startUrl);
            return;
        }

        socialPopupRef.current = popup;
        socialPollingRef.current = window.setInterval(() => {
            if (popup.closed) {
                stopSocialPolling();
                socialPopupRef.current = null;
                setSocialProvider(null);
                setError('Authentication was cancelled.');
                setIsLoading(false);
            }
        }, 500);
    }, [isLoading, stopSocialPolling]);

    const handleAuthMethodBack = useCallback(() => {
        clearSocialTracking();
        setSelectedUser(null);
        setError(null);
        setIsLoading(false);
        setView('USER_SELECT');
    }, [clearSocialTracking]);

    const handleEmailClick = useCallback(() => {
        clearSocialTracking();
        setError(null);
        setIsLoading(false);
        setView('EMAIL_FLOW');
    }, [clearSocialTracking]);

    const handleEmailSubmit = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.includes('@')) {
            setError('Invalid email address');
            return;
        }
        
        setError(null);
        setIsLoading(true);
        
        try {
            const response = await loginMutateAsync({ email });
            
            if (response.success) {
                setIsLoading(false);
                setEmailStep('VERIFY');
            } else {
                setError(response.message || 'Failed to send verification code');
                setIsLoading(false);
            }
        } catch (err: any) {
            setError(getErrorMessage(err, 'Failed to send verification code'));
            setIsLoading(false);
        }
    }, [email, loginMutateAsync]);

    const handleOtpSubmit = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();
        if (otp.length < 6) {
            setError('Enter 6-digit code');
            return;
        }
        
        setError(null);
        setIsLoading(true);
        
        try {
            const response = await verifyMutateAsync({ email, code: otp });

            if (response.success) {
                authLogin(response.data);
                const userProfile = buildUserProfile(response.data.user, 'email');
                login(userProfile);
                setIsLoading(false);
            } else {
                setError(response.message || 'Invalid verification code');
                setIsLoading(false);
            }
        } catch (err: any) {
            setError(getErrorMessage(err, 'Invalid verification code'));
            setIsLoading(false);
        }
    }, [authLogin, email, login, otp, verifyMutateAsync]);

    const handleEmailFlowBack = useCallback(() => {
        if (emailStep === 'VERIFY') {
            setEmailStep('INPUT');
            setOtp('');
            setError(null);
        } else {
            clearSocialTracking();
            setView('AUTH_METHOD');
        }
    }, [clearSocialTracking, emailStep]);

    return {
        view, setView,
        selectedUser,
        isLoading,
        error,
        socialLoadingProvider: socialProvider,
        email, setEmail,
        otp, setOtp,
        emailStep,
        knownUsers,
        removeKnownUser,
        handleUserClick,
        handleSocialLogin,
        handleEmailClick,
        handleAuthMethodBack,
        handleEmailSubmit,
        handleOtpSubmit,
        handleEmailFlowBack,
    };
};
