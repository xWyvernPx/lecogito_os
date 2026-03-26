---
title: 'AI Reviewer Cockpit'
slug: 'ai-reviewer-cockpit'
created: '2026-03-25'
status: 'ready-for-dev'
stepsCompleted: [1, 2, 3, 4]
tech_stack: ['React 18.3', 'TypeScript 5.8', 'Vite 6.x', 'BlockNote 0.47.x', 'Zustand 5.x', 'idb-keyval', 'React Query 5.24', 'Axios', 'Vitest', 'Google GenAI SDK 1.33', 'Spring AI + Langchain4J (backend)']
files_to_modify: ['types/api.ts', 'features/apps/blog/BlogEditor.tsx', 'features/apps/blog/BlogNews.tsx', 'lib/api-client.ts']
files_to_create: ['features/apps/blog/stores/review-store.ts', 'services/api/review.api.ts', 'services/hooks/use-review.ts', 'features/apps/blog/components/ReviewDrawer.tsx', 'features/apps/blog/ReviewPage.tsx']
code_patterns: ['Zustand + idb-keyval persist middleware', 'React Query mutation + queryKey invalidation', 'Facade pattern (review data dispatch)', 'API service → hooks → components']
test_patterns: ['Vitest with idb-keyval mock', 'useStore.getState() for assertions', 'resetStore() before each test', 'React Query mock responses']
---

# Tech-Spec: AI Reviewer Cockpit

**Created:** 2026-03-25

## Overview

### Problem Statement

Blog post creators need real-time, block-aware editorial feedback from AI agents. Currently, the blog editor has no review system. Writers must manually request feedback externally or rely on basic spell-checking. This delays iteration and prevents collaborative refinement within the editing experience.

### Solution

Build a **block-aware editorial review system** that mirrors Google Docs feedback threads. Users select blocks in the editor, trigger AI reviews, receive structured feedback (issues + suggestions), reply to AI (with corrections), and iterate. Reviews persist across sessions and sync between frontend (IndexedDB) and backend (API) for multi-user/multi-device support.

**Architecture:**
- **UI Layer**: Overlay drawer + dedicated review route (both sync via Zustand store)
- **State**: Zustand store (activeBlockId, reviews list, review threads) with idb-keyval persistence
- **Persistence**: Dual-layer (IndexedDB for offline, API for multi-user truth)
- **AI Backend**: Spring AI + Langchain4J via REST API (not direct SDK)
- **Block Identity**: BlockNote native UUIDs (stable, no mapping layer needed)

### Scope

**In Scope:**
- Zustand store for review state + activeBlockId sync
- Review overlay drawer within BlogEditor.tsx (non-disruptive)
- Dedicated `/blog/:id/review` route for deep analysis & thread discussion
- Manual "Run Reviews" button (user-triggered, not auto-save batched)
- Review thread UI (issue card → replies → AI response → suggestion box → resolve action)
- IndexedDB + API sync strategy (offline write, online sync)
- Backend API endpoint: `POST /api/reviews/:postId/run` (run all reviews), `POST /api/reviews/:reviewId/respond` (AI reply)
- System prompt memory storage server-side (linked to reviewId for RAG context)
- Block highlighting on review card click + editor scroll sync

**Out of Scope:**
- Multi-user conflict resolution (assume serial editing)
- Real-time collaboration signals (presence, live cursors)
- Custom AI model selection (use project's default GenAI config)
- Batch scheduling (manual trigger only)
- Review export/share workflows
- Analytics on review frequency/patterns

## Context for Development

### Codebase Patterns

**1. Zustand + idb-keyval Persistence**:
```typescript
// Pattern from features/os/stores/system-store.ts:
import { persist, createJSONStorage } from 'zustand/middleware';
import { idbStorage } from './idb-storage'; // shared adapter

export const useReviewStore = create<ReviewStore>()(
  persist(
    (set) => ({
      postId: null,
      activeBlockId: null,
      reviews: [],
      setActiveBlockId: (id) => set({ activeBlockId: id }),
      // ... more actions
    }),
    {
      name: 'review-store', // IndexedDB key
      storage: createJSONStorage(() => idbStorage),
    }
  )
);
```

**2. React Query Pattern**:
```typescript
// Pattern from services/hooks/use-blog.ts:
export const reviewKeys = {
  all: ['reviews'] as const,
  byPost: (postId: number) => [...reviewKeys.all, 'post', postId] as const,
  detail: (reviewId: string) => [...reviewKeys.all, 'detail', reviewId] as const,
};

export const useRunReviews = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ReviewApi.runReviews,
    onSuccess: (data, postId) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.byPost(postId) });
    },
  });
};
```

**3. API Service Pattern**:
```typescript
// Pattern from services/api/blog.api.ts:
export const ReviewApi = {
  runReviews: async (postId: number): Promise<ApiResponse<Review[]>> => {
    const response = await apiClient.post<ApiResponse<Review[]>>(
      `/reviews/posts/${postId}/run`
    );
    return response.data;
  },
  respondToReview: async (reviewId: string, message: string) => {
    const response = await apiClient.post(`/reviews/${reviewId}/respond`, { message });
    return response.data;
  },
};
```

**4. BlockNote Block Access**:
```typescript
// From features/apps/blog/hooks/use-blog-editor.ts:
// Access block IDs: editor.document.map(block => block.id)
// Update activeBlockId from editor:
blocknote?.onChange((editor) => {
  const selection = editor.getSelection();
  if (selection) {
    const blockId = selection.blocks[0]?.id;
    useReviewStore.setState({ activeBlockId: blockId });
  }
});

// Highlight block in editor:
if (activeBlockId) {
  blocknote?.setSelection({
    from: { blockId: activeBlockId, index: 0 },
    to: { blockId: activeBlockId, index: 0 },
  });
}
```

### Files to Reference

| File | Purpose |
| ---- | ------- |
| `features/os/stores/idb-storage.ts` | Shared IndexedDB adapter wrapping idb-keyval (import & reuse for review store) |
| `features/os/stores/ui-store.ts` | Non-persistent Zustand store pattern (no persist middleware) |
| `features/os/stores/system-store.ts` | Persistent store with `persist(createJSONStorage(() => idbStorage))` middleware |
| `features/apps/blog/hooks/use-blog-editor.ts` | Editor state + save logic; reference for hydration pattern |
| `features/apps/blog/BlogEditor.tsx` | Editor UI; location for review drawer overlay (right side, absolute positioning) |
| `features/apps/blog/BlogNews.tsx` | App shell; route to `/blog/:id/review` for dedicated review view |
| `features/apps/blog/blog-content-facade.ts` | Content abstraction with `slugify()` helper (use for review heading IDs) |
| `features/apps/blog/components/BlogContentRenderer.tsx` | Dispatch render pattern; reference for review content rendering |
| `lib/api-client.ts` | Axios + auth interceptors; all review API calls use this client |
| `services/api/blog.api.ts` | API service pattern: export const BlogApi = { search, create, update, ... } |
| `services/hooks/use-blog.ts` | React Query pattern: queryKeys, useQuery, useMutation with onSuccess invalidation |
| `services/api/index.ts` | Export all API services (export ReviewApi from './review.api') |
| `services/hooks/index.ts` | Export all hooks (export * from './use-review') |
| `types/api.ts` | API response types; add Review, ReviewThread, ReviewReply, ReviewCorrection here |
| `tests/stores/ui-store.test.ts` | Store test pattern: describe blocks, beforeEach reset, useStore.getState() assertions |
| `tests/setup.ts` | Vitest setup with idb-keyval mock (already in place for review store tests) |

### Technical Decisions (From Clarifications & Investigation)

#### 1. Block ID Strategy: **Use BlockNote Native UUIDs**
- ✅ BlockNote generates stable UUIDs: `editor.document[i].id` on each block
- ✅ Reviews keyed by blockId: `{ blockId: string, postId: number, ...review }`
- ✅ No separate mapping layer (simpler, no duplication)
- ❌ Don't hash content (fragile on block edits)

#### 2. Review Persistence: **Dual-Layer (API + IndexedDB)**
- **API**: Source of truth
  - Stores: review records, thread replies, system prompt corrections
  - Endpoints: `POST /api/reviews/posts/{postId}/run`, `POST /api/reviews/{reviewId}/respond`
- **IndexedDB**: Local cache via `review-store` (Zustand + idb-keyval)
  - Zustand store: `features/apps/blog/stores/review-store.ts`
  - Use `persist(createJSONStorage(() => idbStorage))` middleware pattern (see `system-store.ts`)
  - Hydrate from IndexedDB on app startup
- **Sync Strategy**: Write to IndexedDB immediately (optimistic), background sync to API

#### 3. AI Backend: **REST API Endpoint**
- ✅ Frontend calls: `POST /api/reviews/posts/{postId}/run`
- ✅ Response: `{ reviewId, blockId, issue, suggestions, aiGeneratedAt }`
- ❌ Frontend does NOT call Google GenAI SDK directly (already in stack but used server-side)
- Backend handles Spring AI + Langchain4J + system prompt memory

#### 4. Active Block Sync: **Zustand Store with Subscription**
- Store module: `features/apps/blog/stores/review-store.ts`
- State: `activeBlockId: string | null, reviews: Review[], threads: ReviewThread[]`
- Update triggers: Block click event in editor, scroll debounce (throttle to 100ms)
- Subscription pattern: `useReviewStore.subscribe(state => state.activeBlockId, callback)` for drawer/editor sync
- No React Context needed (decoupled components via Zustand)

#### 5. UI Integration: **Both Overlay + Dedicated Route**
- **Overlay Drawer** (in `BlogEditor.tsx`):
  - Toggle via "Show Reviews" button in toolbar
  - Positioning: `absolute inset-y-0 right-0` (matches preview drawer pattern)
  - Shows review cards list
  - Click card → updates `activeBlockId` in store → editor scrolls + highlights block
- **Dedicated Route** (`/blog/:id/review` in `BlogNews.tsx`):
  - Read-only editor on left side
  - Full review threads on right side
  - "< Return to Editing" button routes back with drawer visible

#### 6. Review Trigger & Persistence: **Manual Button + Persistent Sessions**
- Trigger: "Run Reviews" button (user controls resource usage)
- Scope: Runs on all blocks in current post (full-post batch)
- Persistence: Stored in API (permanent) + IndexedDB cache
- Recalculation: NO — reviews persist; reload fetches from API (reads, not recalc)
- History: Timestamp with `aiGeneratedAt`; track improvements over time

#### 7. API & State Management Implementation Details**
- **API Service** (`services/api/review.api.ts`):
  ```typescript
  export const ReviewApi = {
    runReviews: (postId: number) => POST `/reviews/posts/{postId}/run`
    respondToReview: (reviewId: string, message: string) => POST `/reviews/{reviewId}/respond`
    resolveReview: (reviewId: string) => PATCH `/reviews/{reviewId}/resolve`
  }
  ```
- **React Query Hooks** (`services/hooks/use-review.ts`):
  ```typescript
  export const reviewKeys = { all: ['reviews'], ... }
  export const useRunReviews = () => useMutation(ReviewApi.runReviews)
  export const useRespondToReview = () => useMutation(ReviewApi.respondToReview, onSuccess: invalidate)
  ```
- **Zustand Store** (`features/apps/blog/stores/review-store.ts`):
  ```typescript
  interface ReviewState {
    postId: number | null
    activeBlockId: string | null
    reviews: Review[]
    threads: ReviewThread[]
    isLoading: boolean
  }
  interface ReviewActions {
    setActiveBlockId: (id: string | null) => void
    loadReviews: (reviews: Review[]) => void
    addThread: (reviewId: string, thread: ReviewThread) => void
  }
  ```
  - Persist to IndexedDB via `persist(createJSONStorage(() => idbStorage), { name: 'review-store' })`

#### 8. Types & Interfaces** (in `types/api.ts`):
```typescript
export interface Review {
  id: string
  postId: number
  blockId: string
  issue: string
  suggestions: string[]
  severity: 'info' | 'warning' | 'error'
  aiGeneratedAt: string
}

export interface ReviewThread {
  reviewId: string
  replies: ReviewReply[]
}

export interface ReviewReply {
  id: string
  content: string
  role: 'user' | 'assistant'
  createdAt: string
}

export interface ReviewCorrection {
  id: string
  reviewId: string
  userFeedback: string
  context: string // RAG context for backend
}
```

#### 9. Component Architecture**
- **ReviewDrawer** (`features/apps/blog/components/ReviewDrawer.tsx`):
  - Overlay drawer component (import + render in BlogEditor)
  - Maps `reviews` from store, renders review cards
  - Click card → `setActiveBlockId` in store
  - "View in Detail" link → navigate to `/blog/:id/review`
  
- **ReviewPage** (`features/apps/blog/ReviewPage.tsx`):
  - Read-only editor + thread UI
  - Fetch review details from API (if not in store)
  - Render full reply threads
  
- **BlogEditor** modifications:
  - Add "Run Reviews" + "Show Reviews" buttons to toolbar
  - Render ReviewDrawer conditionally
  - Subscribe to `activeBlockId` from store → highlight block via BlockNote selection API

#### 10. Testing Strategy**
- **Unit**: Store mutations (setActiveBlockId, loadReviews) using `useStore.getState()`
- **Integration**: ReviewDrawer + store sync via mock API responses
- **E2E**: Run reviews → appear in drawer → click → editor scrolls & highlights
- Mock API via `vi.fn()` in tests

## Implementation Plan

## Implementation Plan

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                   BlogEditor.tsx                             │
│  ┌─────────────────┬──────────────────────────────────────┐ │
│  │  BlockNote      │  ReviewDrawer (toggle via button)    │ │
│  │  Editor         │  ┌──────────────────────────────────┐ │ │
│  │  (editable)     │  │ Review Cards List                │ │ │
│  │                 │  │ [Issue 1] → click → scroll to B1 │ │ │
│  │ Block 1         │  │ [Issue 2] → click → scroll to B2 │ │ │
│  │ Block 2         │  │ [Issue 3] → click → scroll to B3 │ │ │
│  │ Block 3         │  │ "View in Detail" → /blog/:id/...  │ │ │
│  │                 │  └──────────────────────────────────┘ │ │
│  │ Toolbar:        │                                        │ │
│  │ [Run Reviews]   │                                        │ │
│  │ [Show Reviews]  │                                        │ │
│  └─────────────────┴──────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                           ↓ (navigate)
┌─────────────────────────────────────────────────────────────┐
│              /blog/:id/review (ReviewPage)                  │
│ ┌──────────────────┬──────────────────────────────────────┐ │
│ │ BlockNote Editor │ Review Thread UI                     │ │
│ │ (read-only)      │ ┌──────────────────────────────────┐ │ │
│ │ Shows all blocks │ │ [Issue Header]                   │ │ │
│ │ with highlights  │ │ AI: [Initial response]           │ │ │
│ │                  │ │ User: [Correction to AI]         │ │ │
│ │                  │ │ AI: [Updated response]           │ │ │
│ │                  │ │ [Suggestion Box]                 │ │ │
│ │                  │ │ [Resolve Button]                 │ │ │
│ │                  │ └──────────────────────────────────┘ │ │
│ │ "< Return"       │ "Next Review →"                      │ │
│ └──────────────────┴──────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### State Flow

```
UI Event (click "Run Reviews")
  ↓
useRunReviews() mutation
  ↓ (calls ReviewApi.runReviews)
  ↓ React Query onSuccess
  ↓ invalidates reviewKeys.byPost(postId)
  ↓
API returns Review[]
  ↓
Zustand: loadReviews(data) → updates store → persists to IndexedDB
  ↓
ReviewDrawer (subscribes to store) re-renders with new reviews
```

### Tasks

**Phase 0: Types & API Contracts**

- [ ] **T0.1: Add Review types to `types/api.ts`**
  - File: `types/api.ts`
  - Action: Add interfaces after existing BlogDto definitions:
    - `Review` interface: `{ id: string; postId: number; blockId: string; issue: string; suggestions: string[]; severity: 'info' | 'warning' | 'error'; aiGeneratedAt: string; }`
    - `ReviewThread` interface: `{ reviewId: string; replies: ReviewReply[]; }`
    - `ReviewReply` interface: `{ id: string; content: string; role: 'user' | 'assistant'; createdAt: string; }`
    - `ReviewCorrection` interface: `{ id: string; reviewId: string; userFeedback: string; context: string; }`
  - Export all 4 types from module

- [ ] **T0.2: Create `services/api/review.api.ts`**
  - File: `services/api/review.api.ts` (NEW)
  - Action: Export `ReviewApi` object with 3 methods:
    - `runReviews(postId: number)`: `POST /reviews/posts/{postId}/run` → returns `ApiResponse<Review[]>`
    - `respondToReview(reviewId: string, message: string)`: `POST /reviews/{reviewId}/respond` → returns `ApiResponse<ReviewReply>`
    - `resolveReview(reviewId: string)`: `PATCH /reviews/{reviewId}/resolve` → returns `ApiResponse<Review>`
  - Use `apiClient` from `lib/api-client`; match blog.api.ts pattern

- [ ] **T0.3: Create `services/hooks/use-review.ts`**
  - File: `services/hooks/use-review.ts` (NEW)
  - Action: Define React Query hooks:
    - `reviewKeys` object with caching shape: `all`, `byPost(postId)`, `detail(reviewId)`
    - `useRunReviews()`: mutation calling `ReviewApi.runReviews`, `onSuccess` invalidates `reviewKeys.byPost(postId)`
    - `useRespondToReview()`: mutation calling `ReviewApi.respondToReview`, `onSuccess` invalidates related queries
    - `useResolveReview()`: mutation calling `ReviewApi.resolveReview`, `onSuccess` invalidates
  - Export all 4 (keys + 3 hooks) as named exports

- [ ] **T0.4: Update `services/api/index.ts`**
  - File: `services/api/index.ts`
  - Action: Add line `export * from './review.api';` after existing exports
  - Verify no import errors

- [ ] **T0.5: Update `services/hooks/index.ts`**
  - File: `services/hooks/index.ts`
  - Action: Add line `export * from './use-review';` after existing exports
  - Verify no import errors

**Phase 1: State Management**

- [ ] **T1.1: Create `features/apps/blog/stores/review-store.ts`**
  - File: `features/apps/blog/stores/review-store.ts` (NEW)
  - Action: 
    - Import: `create` from zustand, `persist, createJSONStorage` from zustand/middleware, `idbStorage` from `features/os/stores/idb-storage`, `Review, ReviewThread` types from `types/api`
    - Create store interface `ReviewState` with fields: `postId: number | null`, `activeBlockId: string | null`, `reviews: Review[]`, `threads: ReviewThread[]`, `isLoading: boolean`
    - Create store interface `ReviewActions` with methods: `setPostId(postId: number)`, `setActiveBlockId(id: string | null)`, `loadReviews(reviews: Review[])`, `addThread(reviewId: string, thread: ReviewThread)`, `resetForPost()`
    - Export `useReviewStore` using `create(persist((set) => {...}), { name: 'review-store', storage: createJSONStorage(() => idbStorage) })`
  - Match pattern from `features/os/stores/system-store.ts`

- [ ] **T1.2: Create `tests/stores/review-store.test.ts`**
  - File: `tests/stores/review-store.test.ts` (NEW)
  - Action: Create Vitest test suite:
    - `describe('ReviewStore')` block
    - `beforeEach(() => useReviewStore.setState(useReviewStore.getInitialState()))` to reset
    - Test: `setActiveBlockId` updates state correctly
    - Test: `loadReviews` stores and retrieves reviews
    - Test: `addThread` appends to threads array
    - Test: `resetForPost` clears store state
    - Test: Persistence (mock idb-keyval via setup.ts, verify getItem/setItem called)
  - Use same test pattern as `tests/stores/ui-store.test.ts`

**Phase 2: UI Components**

- [ ] **T2.1: Create `features/apps/blog/components/ReviewDrawer.tsx`**
  - File: `features/apps/blog/components/ReviewDrawer.tsx` (NEW)
  - Action:
    - Props: `{ visible: boolean; isLoading?: boolean; reviews: Review[]; onSelectBlock: (blockId: string) => void; onViewDetail: () => void; }`
    - Render `absolute inset-y-0 right-0 w-80 bg-white border-l shadow-lg` drawer div
    - Header: "Reviews" title + close button
    - Body: Map reviews → group by blockId → render review cards
    - Card: shows issue, severity badge (color-coded), click → call `onSelectBlock(blockId)`
    - Footer: "View in Detail" link → call `onViewDetail()`
    - Show loading spinner when `isLoading` is true
    - Use Tailwind for styling (match design system)

- [ ] **T2.2: Create `features/apps/blog/ReviewPage.tsx`**
  - File: `features/apps/blog/ReviewPage.tsx` (NEW)
  - Action:
    - Props: `{ postId: number; onBack: () => void; }`
    - State: `useReviewStore` for reviews; `useQuery` or store state for post data
    - Layout: Two-column (left: editor, right: thread UI)
    - Left: Read-only BlockNote editor (use `useCreateBlockNote` with `isEditable: false`), render via `BlogContentRenderer`
    - Right: Active review thread (fetch from store, display issue + all replies + suggestion input + resolve button)
    - Toolbar: "< Return to Editing" button → call `onBack()`
    - Toolbar: "← / →" navigation between reviews
  - Position: `fixed` or full-screen overlay

- [ ] **T2.3: Update `features/apps/blog/BlogEditor.tsx`**
  - File: `features/apps/blog/BlogEditor.tsx`
  - Action:
    - Import: `useReviewStore` from new store, `useRunReviews` from services, `ReviewDrawer` from components, `useEffect` for subscription
    - Add state: `const [showReviewDrawer, setShowReviewDrawer] = useState(false)`
    - Add to toolbar: Button "Run Reviews" (disabled during mutation.isPending) + Button "Show Reviews" (toggle)
    - Add effect: Subscribe to `activeBlockId` from store → when it changes, use `blocknote.setSelection()` to highlight the block
    - Add effect: On "Run Reviews" click → call `useRunReviews` mutation with current `postId`
    - Render `ReviewDrawer` as sibling of editor (absolute positioning won't conflict)
    - Wire drawer callbacks: `onSelectBlock` → `useReviewStore.setState({ activeBlockId })`, `onViewDetail` → navigate to `/blog/:id/review`

- [ ] **T2.4: Update `features/apps/blog/BlogNews.tsx`**
  - File: `features/apps/blog/BlogNews.tsx`
  - Action:
    - Import: `ReviewPage` component from new file
    - Add case in route switch: when route is `/blog/:id/review` → render `<ReviewPage postId={postId} onBack={() => navigate('/blog/:id/edit')} />`
    - Ensure post context is available for ReviewPage to access

**Phase 3: Integration & Finalization**

- [ ] **T3.1: Wire active block highlighting in BlogEditor**
  - File: `features/apps/blog/BlogEditor.tsx` (modify)
  - Action:
    - In `useEffect`, subscribe to `useReviewStore` state changes on `activeBlockId`
    - When `activeBlockId` changes: `if (activeBlockId && blocknote) { blocknote.setSelection({ from: { blockId: activeBlockId, index: 0 }, to: { blockId: activeBlockId, index: 0 } }); }`
    - Optionally add CSS class to editor viewport to scroll into view
  - Note: Handle case where block not found gracefully

- [ ] **T3.2: Implement review fetch on post load**
  - File: `features/apps/blog/BlogEditor.tsx` (modify)
  - Action:
    - On mount, check if `postId` prop exists and is different from store's `postId`
    - If different: `useReviewStore.setState({ postId })`
    - Fetch reviews via `useQuery` hook (hook not yet created, but idea: call API to get reviews for post)
    - On success: `useReviewStore.setState({ reviews: data })`
  - Note: This can be deferred to after store tests pass; MVP can start empty

- [ ] **T3.3: Add error handling to review mutations**
  - File: `features/apps/blog/components/ReviewDrawer.tsx` (modify)
  - Action:
    - Catch mutation errors via React Query `error` field
    - If `useRunReviews.error` exists: show Sonner toast: `toast.error("Failed to run reviews. Check your internet.")`
    - Same for `respondToReview` mutation
  - Pattern from existing blog mutations in `use-blog-editor.ts`

- [ ] **T3.4: Finalize TypeScript types and imports**
  - File: ALL TypeScript files modified/created above
  - Action:
    - Run `npx tsc --noEmit` → should have 0 new errors (pre-existing framer-motion errors OK)
    - Run `pnpm test --run` → all 14 test files + new review-store tests should pass
    - Run `pnpm build` → should succeed with no new errors

### Acceptance Criteria

- [ ] **AC 1.0: Types module exports all Review interfaces**
  - Given: `types/api.ts` has been updated with Review types
  - When: Import `Review, ReviewThread, ReviewReply, ReviewCorrection` from `types/api`
  - Then: All imports resolve without TS errors

- [ ] **AC 1.1: ReviewApi service callable**
  - Given: `services/api/review.api.ts` is created
  - When: Call `ReviewApi.runReviews(123)`, `ReviewApi.respondToReview('abc', 'msg')`, `ReviewApi.resolveReview('abc')`
  - Then: Each method initializes HTTP request (can mock `apiClient` to verify)

- [ ] **AC 2.0: useRunReviews mutation works**
  - Given: `services/hooks/use-review.ts` exports `useRunReviews`
  - When: Call hook in a test component, then call `mutation.mutate(postId)`
  - Then: Mutation calls `ReviewApi.runReviews(postId)`, updates query cache via `onSuccess`, no TS errors

- [ ] **AC 2.1: useReviewStore initializes with defaults**
  - Given: `features/apps/blog/stores/review-store.ts` is created
  - When: Get store state: `const state = useReviewStore.getState()`
  - Then: `state.postId === null`, `state.activeBlockId === null`, `state.reviews === []`, `state.isLoading === false`

- [ ] **AC 2.2: useReviewStore mutations update state**
  - Given: Store exists with test in place
  - When: Call `useReviewStore.setState({ activeBlockId: 'block-123' })`
  - Then: `useReviewStore.getState().activeBlockId === 'block-123'`

- [ ] **AC 2.3: useReviewStore persists to IndexedDB**
  - Given: Test setup mocks idb-keyval
  - When: Update store state and wait a tick
  - Then: `idbStorage.setItem` was called with key `'review-store'`

- [ ] **AC 3.0: ReviewDrawer renders review list**
  - Given: `ReviewDrawer` component with some reviews in props
  - When: Render component with `{ visible: true, reviews: [{ id: 'r1', blockId: 'b1', issue: 'test', ... }], ... }`
  - Then: Component displays review card(s) showing issue text

- [ ] **AC 3.1: ReviewDrawer card click triggers callback**
  - Given: `ReviewDrawer` rendered with `onSelectBlock` callback
  - When: User clicks a review card
  - Then: `onSelectBlock` is called with correct `blockId`

- [ ] **AC 3.2: ReviewPage renders editor + thread**
  - Given: `ReviewPage` component for a post
  - When: Render component with mock post and review data
  - Then: Left side shows editor, right side shows review thread

- [ ] **AC 4.0: BlogEditor toolbar has Run/Show buttons**
  - Given: `BlogEditor` component updated
  - When: Render editor
  - Then: Toolbar displays "Run Reviews" button and "Show Reviews" toggle button

- [ ] **AC 4.1: Run Reviews button calls mutation**
  - Given: `BlogEditor` with review store + mutation hook wired
  - When: User clicks "Run Reviews" button
  - Then: `useRunReviews` mutation is called with current `postId`

- [ ] **AC 4.2: ReviewDrawer toggles visibility**
  - Given: `BlogEditor` with "Show Reviews" button and `ReviewDrawer` rendered
  - When: User clicks "Show Reviews" button
  - Then: `ReviewDrawer` visibility toggles on/off

- [ ] **AC 4.3: Active block selection is highlighted**
  - Given: `useReviewStore.getState().activeBlockId === 'block-123'` and review drawer is visible
  - When: User clicks a review card
  - Then: Editor highlights the corresponding block in BlockNote (visual + selection API)

- [ ] **AC 5.0: View in Detail link navigates**
  - Given: `ReviewDrawer` displayed in `BlogEditor`
  - When: User clicks "View in Detail" link
  - Then: App navigates to `/blog/:id/review` route

- [ ] **AC 5.1: Return to Editing navigates back**
  - Given: `ReviewPage` displayed
  - When: User clicks "< Return to Editing"
  - Then: App navigates back to `/blog/:id/edit`

- [ ] **AC 6.0: App reload preserves reviews**
  - Given: Reviews loaded and stored via `useReviewStore`
  - When: Close app and reopen
  - Then: IndexedDB hydrates store state, reviews are visible without re-fetching API

- [ ] **AC 7.0: TypeScript compilation passes**
  - Given: All code written
  - When: Run `npx tsc --noEmit`
  - Then: No new TypeScript errors (pre-existing non-AI-Reviewer errors OK)

- [ ] **AC 7.1: All tests pass**
  - Given: All unit + integration tests written
  - When: Run `pnpm test --run`
  - Then: All test files pass (130+ tests), no failures

- [ ] **AC 7.2: Build succeeds**
  - Given: All code complete
  - When: Run `npm run build`
  - Then: Build completes without errors

## Additional Context

### Dependencies

**Frontend:**
- `Zustand 5.x` + `idb-keyval` — State management with IndexedDB persistence (already in stack)
- `React Query 5.24` — API call caching & mutations (already in stack)
- `BlockNote 0.47.x` — Block-aware editor library (already in stack)
- `Axios` — HTTP client via `lib/api-client` (already in stack)
- `Sonner` — Toast notifications for errors (already in stack)

**Backend (Assumed Available):**
- `Spring AI 1.x` + `Langchain4J` — LLM integration framework
- `PostgreSQL` (or equivalent DB) — Store reviews, threads, corrections
- Rest API framework (Spring Boot, FastAPI, etc.)

**Test Dependencies:**
- `Vitest 1.x` — Test framework (already in stack)
- `idb-keyval` mock in `tests/setup.ts` (already in place)
- `React Query` mock patterns (use `vi.fn()` for API calls)

### Testing Strategy

**Phase 1: Unit Tests**

1. **Store Tests** (`tests/stores/review-store.test.ts`):
   - Initial state is empty with nulls
   - `setActiveBlockId` mutation works
   - `loadReviews` mutation persists data
   - `addThread` appends to threads
   - `resetForPost` clears state
   - Persistence to IndexedDB (mock idb-keyval in tests/setup.ts)

2. **API Service Tests** (in `services/api/review.api.ts` or `services/__tests__/review.api.test.ts`):
   - `ReviewApi.runReviews(123)` constructs POST request to `/reviews/posts/123/run`
   - `ReviewApi.respondToReview('id', 'msg')` constructs POST request
   - `ReviewApi.resolveReview('id')` constructs PATCH request
   - All methods type-check with `ApiResponse`

3. **React Query Hooks Tests** (in `services/hooks/use-review.ts` or `services/__tests__/use-review.test.ts`):
   - `useRunReviews()` returns mutation object
   - Mutation `onSuccess` invalidates correct query keys
   - `useRespondToReview()` works similarly

**Phase 2: Component Integration Tests**

4. **ReviewDrawer Tests** (`features/apps/blog/components/ReviewDrawer.test.tsx`):
   - Given array of reviews, renders all as cards
   - Card click calls `onSelectBlock` callback with correct blockId
   - "View in Detail" link calls `onViewDetail` callback
   - Loading state shows spinner

5. **ReviewPage Tests** (`features/apps/blog/ReviewPage.test.tsx`):
   - Renders two-column layout (editor + thread)
   - "< Return to Editing" button calls `onBack` callback
   - Navigation buttons between reviews work

6. **BlogEditor Integration** (`features/apps/blog/BlogEditor.test.tsx` or within existing tests):
   - "Run Reviews" button is present
   - "Show Reviews" toggle controls ReviewDrawer visibility
   - Clicking run buttons initiates mutation
   - Store subscription updates highlight block

**Phase 3: E2E / Manual Testing**

7. **Happy Path Flow**:
   - Open blog post in editor
   - Click "Run Reviews" button → loading state shown
   - Reviews appear in drawer after 2-3 seconds
   - Click review card → editor scrolls to block, block is highlighted
   - Click "View in Detail" → navigate to review page
   - Review thread displayed with full history
   - Click "< Return to Editing" → back to editor

8. **Persistence Testing**:
   - Run reviews
   - Close dev server and browser
   - Reopen both → reviews still visible (IndexedDB cache)
   - This validates offline-first architecture

### Notes

**High-Risk Items:**
- **Block ID Stability**: BlockNote UUIDs must be stable across editor sessions. If block IDs change on reload, reviews will orphan. Test this during development.
- **Zustand Persistence Race Condition**: Ensure `persist` middleware is initialized before any component subscribes. Test hydration order.
- **API Contract Mismatch**: Backend API shape for reviews must match TypeScript interfaces. Coordinate with backend team on exact response format early.

**Known Limitations:**
- **No Multi-User Handling**: Assumes serial editing only. If multiple users edit simultaneously, reviews can become stale or conflict. Future: add post lock or OCC.
- **No Review Merging**: If user runs reviews twice, old reviews are replaced. No history or comparison. Future: add review versioning.
- **Block Content Not Stored**: Reviews reference blockId, but block content is not cached. If block deleted, review becomes orphaned. Future: store block content snapshot with review.

**Future Considerations** (Out of Scope):
- Review export (PDF, Markdown) for sharing with non-technical reviewers
- AI role selector (choose between grammar checker, style guide enforcer, fact checker, etc.)
- Batch review scheduling (e.g. "run reviews daily at 9am")
- Review priority sorting + filtering (by severity, by topic, etc.)
- Integration with external tools (Slack notification when reviews ready, GitHub PR comment with reviews)
- Collaborative review threads (multiple reviewers comment on same issue)

**Performance Considerations:**
- Debounce `activeBlockId` updates on scroll to avoid excessive re-renders (target: throttle to 100ms)
- Lazy-load review threads (don't load all replies upfront, fetch on demand)
- Consider virtualizing long review lists if a post has 50+ reviews

**Accessibility Requirements:**
- Review cards must be keyboard navigable (arrow keys to move between, Enter to select)
- Block highlights must have sufficient color contrast ratio (WCAG AA minimum)
- Screen reader support for review text (test with common readers: NVDA, JAWS, VoiceOver)
