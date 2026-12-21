import {
    BlockNoteSchema,
    createCodeBlockSpec,
    defaultBlockSpecs,
    defaultStyleSpecs,
} from '@blocknote/core';
import { codeBlockOptions } from '@blocknote/code-block';
import { ReactCalloutBlock } from '@/features/apps/blog/blocks/Callout/block';

/**
 * Shared BlockNote schema used by all editors (Blog, Project, Event)
 * and read-only renderers (BlogContentRenderer, CaseFile).
 */
export const appEditorSchema = BlockNoteSchema.create({
    blockSpecs: {
        ...defaultBlockSpecs,
        callout: ReactCalloutBlock(),
        codeBlock: createCodeBlockSpec(codeBlockOptions),
    },
    styleSpecs: defaultStyleSpecs,
});

export type AppBlockNoteEditor = typeof appEditorSchema.BlockNoteEditor;

/**
 * Insert an Obsidian-style callout block after the current cursor block
 * and move the text cursor into it.
 */
export function insertCalloutBlock(
    editor: AppBlockNoteEditor | null,
    calloutType: string,
): void {
    if (!editor) return;

    const currentBlock = editor.getTextCursorPosition().block;
    const insertedBlocks = editor.insertBlocks(
        [
            {
                type: 'callout',
                props: {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    calloutType: calloutType as any,
                    title: '',
                },
            },
        ],
        currentBlock,
        'after',
    );

    if (insertedBlocks && insertedBlocks.length > 0) {
        editor.setTextCursorPosition(insertedBlocks[0]);
        editor.focus();
    }
}

/**
 * Insert a syntax-highlighted code block after the current cursor block
 * and move the text cursor into it.
 */
export function insertCodeBlock(
    editor: AppBlockNoteEditor | null,
    language = codeBlockOptions.defaultLanguage ?? 'javascript',
): void {
    if (!editor) return;

    const currentBlock = editor.getTextCursorPosition().block;
    const insertedBlocks = editor.insertBlocks(
        [
            {
                type: 'codeBlock',
                props: { language },
            },
        ],
        currentBlock,
        'after',
    );

    if (insertedBlocks && insertedBlocks.length > 0) {
        editor.setTextCursorPosition(insertedBlocks[0]);
        editor.focus();
    }
}
