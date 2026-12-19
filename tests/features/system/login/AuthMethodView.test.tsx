import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthMethodView } from '@/features/system/login/components/AuthMethodView';

describe('AuthMethodView', () => {
    it('renders provider loading and error states without blocking the email fallback', async () => {
        const user = userEvent.setup();
        const handleSocialLogin = vi.fn();
        const onEmailClick = vi.fn();
        const onBack = vi.fn();

        render(
            <AuthMethodView
                handleSocialLogin={handleSocialLogin}
                socialLoadingProvider="github"
                error="Authentication was cancelled."
                onEmailClick={onEmailClick}
                onBack={onBack}
            />
        );

        const githubButton = screen.getByRole('button', { name: /Continue with GitHub/i });
        const googleButton = screen.getByRole('button', { name: /Continue with Google/i });
        const emailButton = screen.getByRole('button', { name: /Continue with Email/i });

        expect(githubButton).toBeDisabled();
        expect(googleButton).toBeEnabled();
        expect(emailButton).toBeEnabled();
        expect(screen.getByText('Authentication was cancelled.')).toBeInTheDocument();

        await user.click(googleButton);
        expect(handleSocialLogin).toHaveBeenCalledWith('google');

        await user.click(emailButton);
        expect(onEmailClick).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole('button', { name: /Back to Users/i }));
        expect(onBack).toHaveBeenCalledTimes(1);
    });
});
