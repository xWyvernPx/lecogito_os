---
project_name: 'cogito-os-portfolio'
user_name: 'Phong'
date: '2026-03-21'
sections_completed: ['technology_stack', 'language_specific_rules', 'framework_specific_rules', 'testing_rules', 'code_quality_rules', 'development_workflow_rules', 'critical_dont_miss_rules']
existing_patterns_found: 15
status: 'complete'
rule_count: 25
optimized_for_llm: true
---

# Project Context for AI Agents

_This file contains critical rules and patterns that AI agents must follow when implementing code in this project. Focus on unobvious details that agents might otherwise miss._

---

## Technology Stack & Versions

**Core Framework:** React 18.3 with TypeScript 5.8

**Build & Dev:** Vite 6.x (requires Node.js 18+)

**State Management:** Zustand 5.x with IndexedDB persistence via idb-keyval

**Data Fetching:** React Query 5.24

**UI & Styling:** Tailwind CSS with design tokens system using CSS custom properties for themes, Framer Motion 11.x for animations

**Icons:** Lucide React + custom hand-drawn SVGs

**Specialized Libraries:**
- AI: Google GenAI SDK 1.33
- Terminal: xterm.js 5.3 with xterm-addon-fit 0.8.0
- Markdown: react-markdown 9.0.1 with remark-gfm 4.0.0
- HTTP: Axios 1.6
- Drag & Drop: @hello-pangea/dnd 18.x
- Toast: Sonner 2.x
- Forms: @tanstack/react-form 1.28.3
- Maps: pigeon-maps 0.21.6
- Syntax Highlighting: react-syntax-highlighter 15.5.0
- EXIF: exif-js 2.3.0
- Validation: zod 4.3.6

**Testing:** Vitest with React Testing Library, @testing-library/jest-dom, happy-dom

**Dev Dependencies:** Various testing libraries, TypeScript tools

**Version Constraints:** Pin major versions in package.json to prevent breaking changes. Use ^ for patch updates only on stable libraries.

**Compatibility Notes:** Requires Node.js 18+ for Vite 6.x. Design tokens system integrates with Tailwind via custom CSS properties for theme switching.

## Critical Implementation Rules

### Language-Specific Rules

- TypeScript configuration: ES2022 target, ESNext modules, bundler resolution, isolatedModules enabled, noEmit
- Path aliases: @/* → ./*, @components/* → ./components/*, @services/* → ./services/*, @lib/* → ./lib/*, @types/* → ./types/*
- Named exports only - never use 'export default'
- No 'any' type - use 'unknown' with type guards or define proper types
- No @ts-ignore or @ts-expect-error - fix type issues properly
- Use 'import type' for type-only imports
- Prefer interfaces for component props, types for unions/intersections
- No console.log in production code - remove or use logger with env-gating
- No alert(), confirm(), prompt() - use custom modal/dialog components
- No magic numbers - extract to named constants
- Use structuredClone() for deep cloning, not JSON.parse(JSON.stringify())
- No direct state mutation - use immutable updates with spread, structuredClone(), or Immer

_Documented after discovery phase_

---

## Usage Guidelines

**For AI Agents:**

- Read this file before implementing any code
- Follow ALL rules exactly as documented
- When in doubt, prefer the more restrictive option
- Update this file if new patterns emerge

**For Humans:**

- Keep this file lean and focused on agent needs
- Update when technology stack changes
- Review quarterly for outdated rules
- Remove rules that become obvious over time

Last Updated: 2026-03-21