import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProfileEditModal } from '@/features/os/top-bar/components/ProfileEditModal';
import { useUpdateProfile } from '@/services/hooks/use-user';
import { useAuthStore } from '@/features/os/stores/auth-store';

// Mock the hooks
vi.mock('@/services/hooks/use-user', () => ({
  useUpdateProfile: vi.fn(),
}));

vi.mock('@/features/os/stores/auth-store', () => ({
  useAuthStore: vi.fn(),
}));

describe('ProfileEditModal', () => {
  const mockOnClose = vi.fn();
  const mockUpdateAuthUser = vi.fn();

  const mockCurrentUser = {
    type: 'user' as const,
    id: '123',
    name: 'John Doe',
    avatar: 'https://example.com/avatar.jpg',
  };

  const mockAuthUser = {
    id: '123',
    email: 'john@example.com',
    fullName: 'John Doe',
    avatarUrl: 'https://example.com/avatar.jpg',
    role: 'USER' as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    (useAuthStore as any).mockImplementation((selector) => {
      const store = {
        user: mockAuthUser,
        updateUser: mockUpdateAuthUser,
      };
      return selector(store);
    });

    (useUpdateProfile as any).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    });
  });

  it('renders nothing when closed', () => {
    const { container } = render(
      <ProfileEditModal
        isOpen={false}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    expect(container.querySelector('[class*="fixed"]')).not.toBeInTheDocument();
  });

  it('renders modal when open', () => {
    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    expect(screen.getByText('Edit Profile')).toBeInTheDocument();
  });

  it('closes modal when close button is clicked', async () => {
    const user = userEvent.setup();

    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const closeButton = screen.getByRole('button', { name: '' }).closest('button');
    if (closeButton) {
      await user.click(closeButton);
      expect(mockOnClose).toHaveBeenCalled();
    }
  });

  it('closes modal when cancel button is clicked', async () => {
    const user = userEvent.setup();

    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    await user.click(cancelButton);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('displays full name from current user', () => {
    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const fullNameInput = screen.getByPlaceholderText('Your display name');
    expect(fullNameInput).toHaveValue(mockCurrentUser.name);
  });

  it('displays avatar URL from current user', () => {
    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const avatarInput = screen.getByPlaceholderText('https://example.com/avatar.jpg');
    expect(avatarInput).toHaveValue(mockCurrentUser.avatar);
  });

  it('shows error when full name is empty', async () => {
    const user = userEvent.setup();
    const mockMutateAsync = vi.fn();

    (useUpdateProfile as any).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    });

    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const fullNameInput = screen.getByPlaceholderText('Your display name');
    await user.clear(fullNameInput);

    const submitButton = screen.getByRole('button', { name: /save/i });
    await user.click(submitButton);

    expect(screen.getByText('Full name is required')).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('submits form with updated profile data', async () => {
    const user = userEvent.setup();
    const mockMutateAsync = vi.fn().mockResolvedValue({
      success: true,
      data: {
        id: '123',
        email: 'john@example.com',
        fullName: 'Jane Doe',
        avatarUrl: 'https://example.com/new-avatar.jpg',
        role: 'USER' as const,
      },
    });

    (useUpdateProfile as any).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    });

    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const fullNameInput = screen.getByPlaceholderText('Your display name');
    const avatarInput = screen.getByPlaceholderText('https://example.com/avatar.jpg');

    await user.clear(fullNameInput);
    await user.type(fullNameInput, 'Jane Doe');

    await user.clear(avatarInput);
    await user.type(avatarInput, 'https://example.com/new-avatar.jpg');

    const submitButton = screen.getByRole('button', { name: /save/i });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        fullName: 'Jane Doe',
        avatarUrl: 'https://example.com/new-avatar.jpg',
      });
    });
  });

  it('disables inputs while submitting', async () => {
    const mockMutateAsync = vi.fn();

    (useUpdateProfile as any).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: true,
    });

    render(
      <ProfileEditModal
        isOpen={true}
        onClose={mockOnClose}
        currentUser={mockCurrentUser}
      />
    );

    const fullNameInput = screen.getByPlaceholderText('Your display name');
    const avatarInput = screen.getByPlaceholderText('https://example.com/avatar.jpg');
    const cancelButton = screen.getByRole('button', { name: /cancel/i });

    expect(fullNameInput).toBeDisabled();
    expect(avatarInput).toBeDisabled();
    expect(cancelButton).toBeDisabled();
  });
});
