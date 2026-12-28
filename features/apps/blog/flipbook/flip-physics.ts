/**
 * Pure interactive page-flip physics helpers for Issuu-style
 * cursor & touch drag-to-turn tracking.
 */

export type FlipDirection = 'next' | 'prev';

export interface DragProgressInput {
    pointerX: number;
    grabStartX: number;
    bookLeft: number;
    bookWidth: number;
    pageWidth: number;
    direction: FlipDirection;
}

/**
 * Maps current cursor/touch X position to normalized flip progress t in [0, 1].
 * Guarantees t === 0 at the exact grab point (zero snap/jump on press) and reaches
 * t === 1 cleanly as the cursor crosses toward the opposite outer edge of the book.
 */
export function computeDragFlipProgress({
    pointerX,
    grabStartX,
    bookLeft,
    bookWidth,
    pageWidth,
    direction,
}: DragProgressInput): number {
    const minSpan = Math.max(120, pageWidth * 0.82);

    if (direction === 'next') {
        const targetLeftX = bookLeft + pageWidth * 0.08;
        const travelSpan = Math.max(minSpan, grabStartX - targetLeftX);
        const raw = (grabStartX - pointerX) / travelSpan;
        return Math.max(0, Math.min(1, raw));
    }

    const targetRightX = bookLeft + bookWidth - pageWidth * 0.08;
    const travelSpan = Math.max(minSpan, targetRightX - grabStartX);
    const raw = (pointerX - grabStartX) / travelSpan;
    return Math.max(0, Math.min(1, raw));
}

/**
 * Decides on pointer release whether the page should commit to the target spread
 * (animate to t = 1) or spring gently back to its resting side (animate to t = 0).
 */
export function shouldCommitFlip(params: {
    progress: number;
    velocityPxPerMs: number;
    direction: FlipDirection;
    wasQuickEdgeClick?: boolean;
}): boolean {
    const { progress, velocityPxPerMs, direction, wasQuickEdgeClick } = params;
    if (wasQuickEdgeClick) return true;

    const flickThreshold = 0.35;
    const flickedForward =
        direction === 'next'
            ? velocityPxPerMs <= -flickThreshold
            : velocityPxPerMs >= flickThreshold;

    if (flickedForward && progress >= 0.06) return true;
    return progress >= 0.34;
}

/** Smooth cubic ease-out curve for spring-settle release animations */
export function easeOutCubic(t: number): number {
    const clamped = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - clamped, 3);
}

/** Smooth cubic ease-in-out curve for programmatic button/keyboard turns */
export function easeInOutCubic(t: number): number {
    const clamped = Math.max(0, Math.min(1, t));
    return clamped < 0.5
        ? 4 * clamped * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}
