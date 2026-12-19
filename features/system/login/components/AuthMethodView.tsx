import React from 'react';
import { motion } from 'framer-motion';
import { User as UserIcon, Github, Mail, ChevronLeft, Loader2, AlertCircle } from 'lucide-react';
import type { SocialAuthProvider } from '@/types/api';

interface GoogleLogoProps {
    className?: string;
}

const GoogleLogo: React.FC<GoogleLogoProps> = ({ className }) => (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path fill="#4285F4" d="M21.35 11.1h-8.67v2.9h4.99c-.22 1.31-1.01 2.42-2.13 3.16v2.63h3.44c2.01-1.85 3.17-4.58 3.17-7.84 0-.74-.07-1.45-.2-2.15Z" />
        <path fill="#34A853" d="M12.68 22c2.87 0 5.28-.95 7.04-2.58l-3.44-2.63c-.95.64-2.17 1.02-3.6 1.02-2.77 0-5.12-1.87-5.96-4.39H3.15v2.76A10 10 0 0 0 12.68 22Z" />
        <path fill="#FBBC05" d="M6.72 13.42a5.96 5.96 0 0 1 0-3.84V6.82H3.15a10 10 0 0 0 0 10.04l3.57-2.76Z" />
        <path fill="#EA4335" d="M12.68 5.04c1.56 0 2.96.54 4.06 1.6l3.04-3.04A9.97 9.97 0 0 0 12.68 2 10 10 0 0 0 3.15 6.82l3.57 2.76c.84-2.52 3.19-4.54 5.96-4.54Z" />
    </svg>
);

interface AuthMethodViewProps {
    handleSocialLogin: (provider: SocialAuthProvider) => void;
    socialLoadingProvider: SocialAuthProvider | null;
    error: string | null;
    onEmailClick: () => void;
    onBack: () => void;
}

export const AuthMethodView: React.FC<AuthMethodViewProps> = ({
    handleSocialLogin, socialLoadingProvider, error, onEmailClick, onBack,
}) => {
    const githubLoading = socialLoadingProvider === 'github';
    const googleLoading = socialLoadingProvider === 'google';

    return (
        <motion.div 
            key="auth-method"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-black/40 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl flex flex-col items-center w-80"
        >
            <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mb-6">
                <UserIcon size={32} className="text-white" />
            </div>
            <h2 className="text-xl font-bold mb-6">Sign In</h2>
            
            <div className="flex flex-col gap-3 w-full">
                <button 
                    onClick={() => handleSocialLogin('github')}
                    disabled={githubLoading}
                    className="flex items-center justify-between gap-3 bg-[#24292e] hover:bg-[#2f363d] disabled:hover:bg-[#24292e] p-3 rounded-lg transition-all font-bold text-sm shadow-lg border border-white/5 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                    <span className="flex items-center gap-3">
                        {githubLoading ? <Loader2 size={18} className="animate-spin" /> : <Github size={18} />}
                        Continue with GitHub
                    </span>
                    {githubLoading && <span className="text-[10px] uppercase tracking-[0.25em] text-white/60">Connecting</span>}
                </button>
                <button 
                    onClick={() => handleSocialLogin('google')}
                    disabled={googleLoading}
                    className="flex items-center justify-between gap-3 bg-white hover:bg-gray-100 disabled:hover:bg-white text-gray-900 p-3 rounded-lg transition-all font-bold text-sm shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                >
                    <span className="flex items-center gap-3">
                        {googleLoading ? <Loader2 size={18} className="animate-spin text-gray-700" /> : <GoogleLogo className="w-[18px] h-[18px]" />}
                        Continue with Google
                    </span>
                    {googleLoading && <span className="text-[10px] uppercase tracking-[0.25em] text-gray-500">Connecting</span>}
                </button>
                <div className="flex items-center gap-2 py-2 opacity-50">
                    <div className="h-px bg-white flex-1" />
                    <span className="text-[10px] font-bold">OR</span>
                    <div className="h-px bg-white flex-1" />
                </div>
                {error && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                        <AlertCircle size={14} className="mt-[1px] shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
                {socialLoadingProvider && (
                    <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-center text-[10px] font-black uppercase tracking-[0.25em] text-white/60">
                        Continuing with {socialLoadingProvider === 'github' ? 'GitHub' : 'Google'}
                    </div>
                )}
                <button 
                    onClick={onEmailClick}
                    className="flex items-center gap-3 bg-blue-600 hover:bg-blue-500 p-3 rounded-lg transition-all font-bold text-sm shadow-lg"
                >
                    <Mail size={18} /> Continue with Email
                </button>
            </div>

            <button 
                onClick={onBack}
                className="mt-6 text-xs text-white/50 hover:text-white transition-colors flex items-center gap-1"
            >
                <ChevronLeft size={12} /> Back to Users
            </button>
        </motion.div>
    );
};
