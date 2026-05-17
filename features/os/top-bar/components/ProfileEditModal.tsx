import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2 } from 'lucide-react';
import { useUpdateProfile } from '@/services/hooks/use-user';
import { useAuthStore } from '@/features/os/stores/auth-store';
import { UserProfile } from '@/types';

interface ProfileEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
}

export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const authUser = useAuthStore(state => state.user);
  const updateAuthUser = useAuthStore(state => state.updateUser);
  const { mutateAsync: updateProfile, isPending } = useUpdateProfile();

  const [fullName, setFullName] = useState(currentUser?.name || authUser?.fullName || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatar || authUser?.avatarUrl || '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Full name is required');
      return;
    }

    try {
      const response = await updateProfile({
        fullName: fullName.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
      });

      if (response.success && response.data) {
        // Update auth store with new user data
        updateAuthUser(response.data);
        onClose();
      } else {
        setError(response.message || 'Failed to update profile');
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Failed to update profile'
      );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-40"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-os-window border-2 border-os-border shadow-retro-lg z-50"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b-2 border-os-border bg-os-bg">
              <h2 className="font-bold text-sm text-os-text">Edit Profile</h2>
              <button
                onClick={onClose}
                className="p-1 hover:bg-os-window transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              {/* Error Message */}
              {error && (
                <div className="p-2 bg-red-100 border-2 border-red-500 text-red-700 text-xs font-bold rounded">
                  {error}
                </div>
              )}

              {/* Avatar Preview */}
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded border-2 border-os-border overflow-hidden bg-os-bg">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Avatar preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${fullName}&backgroundColor=ffdfbf`;
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-os-muted text-os-text font-bold text-xs">
                      {fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>

              {/* Full Name Input */}
              <div>
                <label className="block text-xs font-bold text-os-text mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.currentTarget.value)}
                  disabled={isPending}
                  className="w-full px-2 py-2 border-2 border-os-border bg-white text-os-text font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:border-os-accent"
                  placeholder="Your display name"
                />
              </div>

              {/* Avatar URL Input */}
              <div>
                <label className="block text-xs font-bold text-os-text mb-1">
                  Avatar URL
                </label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.currentTarget.value)}
                  disabled={isPending}
                  className="w-full px-2 py-2 border-2 border-os-border bg-white text-os-text font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:border-os-accent"
                  placeholder="https://example.com/avatar.jpg"
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isPending}
                  className="flex-1 px-3 py-2 border-2 border-os-border bg-os-bg text-os-text font-bold text-xs hover:bg-os-window disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 px-3 py-2 border-2 border-os-accent bg-os-accent text-white font-bold text-xs hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {isPending && <Loader2 size={14} className="animate-spin" />}
                  Save
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
