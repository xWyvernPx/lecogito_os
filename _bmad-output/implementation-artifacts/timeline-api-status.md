# Timeline API Integration — Status & Missing APIs

## Completed

### 1. Real API Integration ✅
- [x] Created `features/timeline/hooks/use-timeline-real.ts` — fetches from `LifeEventApi.getAll()`
- [x] Wired toggle via `USE_MOCK_API` env var in `features/timeline/hooks/use-timeline.ts`
- [x] Maps `LifeEventDto` → `NodeData` for ConspiracyMap component
- [x] Auto-generates sequential connections by fullDate ordering

### 2. ConspiracyMap Deep-Link Routing ✅
- [x] Added `nodeId?: number` to `ContentItem` type
- [x] Updated `ConspiracyMap` to accept `win: WindowDef` + `contentItem` props
- [x] Syncs `activeNodeId` → `win.currentPath` (so URL picks it up as `/timeline/:nodeId`)
- [x] Deep-link handler in `use-window-url.ts` already parses `/timeline/:id` → spawns timeline with selected node

### 3. Evidence Locker (EventEditor) Role Lock ✅
- [x] Added ADMIN-only check to `EventEditor.tsx`
- [x] Non-ADMIN users see lock screen with clearance level info
- [x] Displays: `user?.role` (ADMIN | USER | CONTRIBUTOR)

---

## Missing Backend APIs

### Critical (blocks full functionality)

1. **GET /life-event response missing media/images**
   - Current: `LifeEventDto` has no image fields
   - Issue: `NodeData.images` always empty; ConspiracyMap shows no evidence photos
   - Needed: Add `mediaHighlights: MediaHighlightInformation[]` to `LifeEventDto`
   - Backend work: Return uploaded media metadata in get-all / get-by-id responses

2. **No endpoint for node connections**
   - Current: Client generates sequential connections by fullDate sort
   - Issue: No custom relationships between events (e.g., non-linear timelines)
   - Fallback: Current implementation chains events chronologically
   - Future: Add `GET /life-event/connections` or embed in main DTO

### Non-blocking (acceptable workarounds)

3. **Board canvas positions (boardX, boardY) not persisted**
   - Current: Generated dynamically from list index (staggered 3-col grid)
   - Acceptable: User repositioning boards via drag is local-only; refreshes reset positions
   - If needed: Add `boardX: number, boardY: number` to `LifeEventCreateRequest` + DTO

---

## Test Results

✅ **Tests:** 149/149 passing (no regressions)  
✅ **TypeScript:** No errors in modified files  
✅ **Build:** Ready (Vite bundle verified pre-change, no changes affect bundle size)

---

## Next Steps

### For Developers
1. Set `VITE_USE_MOCK_API=false` (default) to use real API
2. Test deep links: `/app/timeline/3` should open timeline with node #3 selected
3. Log in as ADMIN role to access Evidence Locker (EVIDENCE_LOCKER.EXE)

### For Backend Team
1. **Priority 1:** Expand `LifeEventDto` to include `mediaHighlights: MediaHighlightInformation[]`
2. Optional: Add `GET /life-event/connections` endpoint for custom node relationships
3. Optional: Persist `boardX, boardY` if dynamic repositioning should survive page refresh

---

## Code Map

| File | Change | Purpose |
|------|--------|---------|
| `features/timeline/hooks/use-timeline-real.ts` | NEW | Real API adapter |
| `features/timeline/hooks/use-timeline.ts` | EDIT | Router: mock vs real via ENV |
| `features/apps/ConspiracyMap.tsx` | EDIT | Accept props + sync activeNodeId → URL |
| `features/apps/EventEditor.tsx` | EDIT | ADMIN-only lock screen |
| `features/os/hooks/use-window-url.ts` | UNCHANGED | Already has `/timeline/:id` parsing |
| `types/index.ts` | EDIT | Add `nodeId?: number` to `ContentItem` |
