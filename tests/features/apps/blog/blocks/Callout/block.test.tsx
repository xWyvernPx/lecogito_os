import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CalloutBlock } from '@/components/ui/CalloutBlock';
import { CalloutBlockView } from '@/features/apps/blog/blocks/Callout/block';

describe('Callout block', () => {
    it('renders a React element for external HTML export', () => {
        const contentRef = vi.fn();

        const element = CalloutBlockView({
            block: {
                props: {
                    calloutType: 'warning',
                    title: 'Heads up',
                },
            },
            contentRef,
        } as any);

        expect(React.isValidElement(element)).toBe(true);

        render(<>{element}</>);

        expect(screen.getByText('Heads up')).toBeInTheDocument();
        expect(contentRef).toHaveBeenCalled();
    });

    it('renders Obsidian-style markdown callouts in preview', () => {
        render(
            <CalloutBlock>
                <p>[!info] System notice</p>
                <p>Preview content</p>
            </CalloutBlock>
        );

        expect(screen.getByText('System notice')).toBeInTheDocument();
        expect(screen.getByText('Preview content')).toBeInTheDocument();
    });

    it('renders the editable callout shell with a fallback label and full width classes', () => {
        const contentRef = vi.fn();

        const { container } = render(
            <CalloutBlockView
                block={{
                    props: {
                        calloutType: 'tip',
                        title: '',
                    },
                } as any}
                contentRef={contentRef}
            />
        );

        expect(screen.getByText('Tip')).toBeInTheDocument();
        expect(contentRef).toHaveBeenCalled();
        expect(container.firstChild).toHaveClass('w-full', 'min-w-0');
    });
});
