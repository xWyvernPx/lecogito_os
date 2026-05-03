---
title: 'Project App Enrichment'
slug: 'project-app-enrichment'
status: 'ready-for-dev'
created: '2026-05-03'
stepsCompleted: [1, 2, 3, 4]
tech_stack: ['React 18.3', 'TypeScript 5.8', 'Vite 6.x', 'Tailwind CSS', 'React Query 5.24', 'Zustand 5.x', 'BlockNote']
files_to_modify: ['types/api.ts', 'features/apps/blog/BlogEditor.tsx', 'features/apps/blog/components/EditorToolbar.tsx', 'features/apps/blog/hooks/use-blog-editor.ts', 'features/apps/ProjectList.tsx', 'features/apps/ProjectDetail.tsx', 'features/apps/registry.ts']
files_to_create: ['components/editor/EntityEditor.tsx', 'components/editor/use-entity-editor.ts', 'features/apps/ProjectEditor.tsx', 'features/projects/hooks/use-project-editor.ts']
code_patterns: ['State-driven view switching', 'BlockNote rich entity editor', 'Admin check via currentUser?.type === "admin"', 'React Query bulk upload via useCreateBatchPresignUpload']
test_patterns: ['Vitest with RTL']
---

# Tech-Spec: Project App Enrichment

**Created:** 2026-05-03

## Overview

### Problem Statement
The current Project App is simple, showing only a list and view details. It needs to be enriched to match the Blog App's capabilities, specifically adding a "writing place" for admins to create and edit projects featuring BlockNote-based rich text and image uploads.

## Context for Development

### Codebase Patterns
- **Roles:** The app checks admin roles using `const isAdmin = currentUser?.type === "admin"` via the global Zustand state.
- **Rich Editor:** The Blog uses a BlockNote-based hook (`useBlogEditor`) that manages uploading media via `useCreateBatchPresignUpload`. We need to extract this into a generic layout.
- **Registries:** Projects are split into multiple apps (`ProjectList`, `ProjectDetail`), unlike Blog which handles navigation locally within `BlogNews.tsx`.
- **API Types:** `ProjectDto` requires `slug`, and we need an abstracted `RichEntityEditor` layout to be used for both Blogs and Projects.

### Files to Reference
| File | Purpose |
|------|---------|
| `types/api.ts` | Base definitions for `ProjectDto` |
| `features/apps/blog/BlogEditor.tsx` | The existing blog editor to be refactored |
| `features/apps/blog/BlogArchive.tsx` | Example of the admin checks |
| `features/apps/blog/hooks/use-blog-editor.ts` | The hooks for editor and upload |
| `features/apps/ProjectList.tsx` | Needs 'Create Project' admin button and Type filter |
| `features/apps/ProjectDetail.tsx` | Needs 'Edit Project' admin button |

### Technical Decisions
1. **Refactor Editor:** Extract `BlogEditor`'s core logic into a reusable `components/editor/EntityEditor.tsx` component.
2. **Project Editor:** Introduce `features/apps/ProjectEditor.tsx` wrapping the core editor. Add it to the registry.
3. **Filtering:** Add `ProjectType` dropdown filter to `ProjectList`.

## Implementation Plan

- [ ] Task 1: Update Project DTO
  - File: `types/api.ts`
  - Action: Add `slug: string;` to `ProjectDto`.
  - Notes: Ensure the backend DTO matches exactly.

- [ ] Task 2: Extract Reusable Entity Editor Hook
  - File: `components/editor/use-entity-editor.ts`
  - Action: Extract logic from `use-blog-editor.ts` to handle generic BlockNote instantiation, media upload via `useCreateBatchPresignUpload` parameterized path, and cover image tracking.
  
- [ ] Task 3: Extract Reusable Entity Editor Component
  - File: `components/editor/EntityEditor.tsx`
  - Action: Create a generic UI scaffolding for the editor including the title input, cover image uploader, and BlockNote `BlockNoteView`.

- [ ] Task 4: Refactor BlogEditor
  - File: `features/apps/blog/BlogEditor.tsx`
  - Action: Replace current markup and hooks with `EntityEditor` and `useEntityEditor`. Map blog-specific fields to it.

- [ ] Task 5: Implement ProjectEditor
  - File: `features/apps/ProjectEditor.tsx`
  - Action: Create `ProjectEditor` that consumes `EntityEditor`. Add extra project inputs: `demoUrl`, `sourceUrl`, `description`, `type` dropdown. Send payload using a new mutation hook (e.g. `useCreateProject`/`useUpdateProject` in `services/`).
  
- [ ] Task 6: Register ProjectEditor
  - File: `features/apps/registry.ts`
  - Action: Add `project-editor` pointing to `loadApp(() => import('./ProjectEditor'), 'ProjectEditor')`.

- [ ] Task 7: Update ProjectList
  - File: `features/apps/ProjectList.tsx`
  - Action: 
    1. Import `useOSStore` and evaluate `currentUser?.type === "admin"`.
    2. Add a `ProjectType` filter dropdown to standardly filter the listed projects.
    3. If admin, render a "New Project" `<RetroButton>` that triggers `openWindow('project-editor')`.

- [ ] Task 8: Update ProjectDetail
  - File: `features/apps/ProjectDetail.tsx`
  - Action: Read `isAdmin`. Provide an "Edit" `<RetroButton>` that triggers `openWindow('project-editor', { projectId })`.

## Acceptance Criteria

- [ ] AC 1: Given I am an admin, when viewing `ProjectList`, then I see a "Create New Project" button and a Project Type generic dropdown.
- [ ] AC 2: Given I select "Create New Project", when the editor opens, then I can attach a cover thumbnail, add a title, configure a demo/source URL, define the Project Type, write rich text with BlockNote, and upload in-line images.
- [ ] AC 3: Given I am inside `BlogEditor`, when I edit or publish a blog, then its core upload behaviors perform functionally identical to before the refactor.
- [ ] AC 4: Given I am an admin on `ProjectDetail`, when I click "Edit", I am brought to `ProjectEditor` prepopulated with the project's payload.

## Additional Context

### Dependencies
- `@blocknote/react` and existing `useCreateBatchPresignUpload` backend endpoint logic.

### Testing Strategy
- Ensure image upload paths properly separate "blogs" vs "projects" under the hood without breaking old blogs.
- Manual testing of BlogEditor creation/update to prevent regressions.
- Integration tests simulating admin status for Create/Edit button appearance.

### Notes
- We must make sure existing blogs aren't corrupted when reading/writing generic media URLs.
