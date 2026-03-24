import React from 'react';
import { createBlockConfig } from '@blocknote/core';
import { createReactBlockSpec, ReactCustomBlockRenderProps } from '@blocknote/react';
import { CALLOUT_CONFIG } from '@/features/apps/blog/config';

type CalloutType = 'note' | 'abstract' | 'info' | 'todo' | 'tip' | 'success' | 'question' | 'warning' | 'failure' | 'danger' | 'bug' | 'example' | 'quote';

export const createCalloutBlockConfig = createBlockConfig(() => ({
    type: 'callout' as const,
    propSchema: {
        calloutType: {
            default: 'note' as CalloutType,
        },
        title: {
            default: '',
        },
    },
    content: 'inline' as const,
}));

export const ReactCalloutBlock = createReactBlockSpec(createCalloutBlockConfig, {
    render: ({ block, contentRef }: ReactCustomBlockRenderProps<typeof createCalloutBlockConfig>) => {
        const type = (block.props.calloutType || 'note') as CalloutType;
        const title = (block.props.title || '').trim();
        const config = CALLOUT_CONFIG[type] || CALLOUT_CONFIG.note;

        return (
            <div
                className={`border-l-4 rounded-sm shadow-sm overflow-hidden my-3 ${config.border} ${config.bg}`}
            >
                <div
                    className={`px-3 py-2 flex items-center gap-2 font-bold ${config.color} border-b border-black/5`}
                >
                    <config.icon size={16} />
                    <span>{title || config.label}</span>
                </div>
                <div ref={contentRef} className="px-3 py-3 prose prose-stone prose-sm prose-headings:font-bold max-w-none" />
            </div>
        );
    },
    parse: (element) => {
        if (!(element instanceof HTMLElement) || element.tagName !== 'BLOCKQUOTE') {
            return undefined;
        }

        // Detect Obsidian callout syntax in first paragraph of the blockquote
        const firstParagraph = element.querySelector('p');
        if (!firstParagraph) {
            return undefined;
        }

        const text = firstParagraph.textContent?.trim() || '';
        const match = text.match(/^\[!(\w+)\]\s*(.*)$/);

        if (!match) {
            return undefined;
        }

        const incomingType = match[1].toLowerCase() as CalloutType;
        const calloutType = Object.prototype.hasOwnProperty.call(CALLOUT_CONFIG, incomingType)
            ? incomingType
            : ('note' as CalloutType);

        return {
            calloutType,
            title: match[2] || '',
        };
    },
    toExternalHTML: ({ block }) => {
        const type = (block.props.calloutType || 'note') as CalloutType;
        const title = (block.props.title || '').trim();
        const config = CALLOUT_CONFIG[type] || CALLOUT_CONFIG.note;

        const blockquote = document.createElement('blockquote');
        blockquote.className = `bn-callout ${config.border} ${config.bg}`;

        const titleEl = document.createElement('p');
        titleEl.textContent = `[!${type}] ${title || config.label}`;
        blockquote.appendChild(titleEl);

        const contentEl = document.createElement('div');
        contentEl.className = 'bn-inline-content';
        blockquote.appendChild(contentEl);

        return {
            dom: blockquote,
            contentDOM: contentEl,
        };
    },
});
