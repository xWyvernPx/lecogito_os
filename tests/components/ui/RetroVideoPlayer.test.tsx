import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { RetroVideoPlayer } from '@/components/ui/RetroVideoPlayer';
import { VideoPlayer } from '@/features/apps/VideoPlayer';

describe('RetroVideoPlayer', () => {
    it('renders title, subtitle, and formatted time readouts', () => {
        render(
            <RetroVideoPlayer
                src="https://cdn.example.com/evidence.mp4"
                title="CCTV CAM 04"
                subtitle="EVIDENCE DECK"
            />,
        );

        expect(screen.getByText('CCTV CAM 04')).toBeInTheDocument();
        expect(screen.getByText('EVIDENCE DECK')).toBeInTheDocument();
        expect(screen.getAllByText('00:00')).toHaveLength(2);
    });

    it('cycles playback speed, toggles loop, and toggles mute', () => {
        const { container } = render(
            <RetroVideoPlayer src="https://cdn.example.com/evidence.mp4" title="Clip" />,
        );
        const video = container.querySelector('video')!;

        const speedBtn = screen.getByRole('button', { name: 'Playback speed' });
        expect(speedBtn).toHaveTextContent('1x');
        fireEvent.click(speedBtn);
        expect(speedBtn).toHaveTextContent('1.5x');
        fireEvent.click(speedBtn);
        expect(speedBtn).toHaveTextContent('2x');
        fireEvent.click(speedBtn);
        expect(speedBtn).toHaveTextContent('0.5x');
        expect(video.playbackRate).toBe(0.5);

        const loopBtn = screen.getByRole('button', { name: 'Toggle loop' });
        expect(loopBtn).toHaveAttribute('aria-pressed', 'false');
        fireEvent.click(loopBtn);
        expect(loopBtn).toHaveAttribute('aria-pressed', 'true');
        expect(video.loop).toBe(true);

        const muteBtn = screen.getByRole('button', { name: 'Mute' });
        fireEvent.click(muteBtn);
        expect(screen.getByRole('button', { name: 'Unmute' })).toBeInTheDocument();
        expect(video.muted).toBe(true);
    });

    it('shows a signal lost fallback when the video fails to load', () => {
        const { container } = render(
            <RetroVideoPlayer src="https://cdn.example.com/broken.mp4" title="Broken" />,
        );
        const video = container.querySelector('video')!;

        fireEvent.error(video);
        expect(screen.getByText('SIGNAL LOST')).toBeInTheDocument();
    });

    it('removes mock suggestions and promo overlays in standalone VideoPlayer', () => {
        render(
            <VideoPlayer
                win={{ id: 'vid-1', title: 'Demo.mp4' } as any}
                contentItem={{ type: 'video-player', src: 'https://cdn.example.com/demo.mp4', alt: 'Demo Clip' }}
            />,
        );

        expect(screen.getByText('Demo Clip')).toBeInTheDocument();
        expect(screen.queryByText('Video khác')).not.toBeInTheDocument();
        expect(screen.queryByText('Try free')).not.toBeInTheDocument();
    });
});
