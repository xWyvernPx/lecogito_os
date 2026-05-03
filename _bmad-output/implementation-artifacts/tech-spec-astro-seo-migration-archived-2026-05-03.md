---
title: 'Astro SEO Migration - Dual-App Architecture'
slug: 'astro-seo-migration'
created: '2026-03-29'
status: 'implemented'
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
tech_stack: ['Astro 4.x', 'React 18.3', 'TypeScript 5.8', 'Vite 6.x', 'Tailwind CSS', 'React Query 5.24', 'Axios 1.6', 'BlockNote 0.47 (content)', 'Framer Motion 11.x']
files_to_create: ['astro/', 'astro/src/', 'astro/src/pages/', 'astro/src/components/', 'astro/src/layouts/', 'astro/src/content/blog/', 'astro/astro.config.mjs']
files_to_modify: ['vite.config.ts', 'package.json', 'tsconfig.json', 'services/api-client.ts', 'types/api.ts']
code_patterns: ['Astro file-based routing', 'React component islands with client:load', 'API DTO conversion (BlogDto → BlogPost)', 'REST endpoint pagination', 'Tailwind design tokens (CSS custom properties)', 'TypeScript path aliases (@/)']
test_patterns: ['Astro .astro file testing', 'SEO metadata validation', 'API integration tests', 'Build output verification']
---

# Tech-Spec: Astro SEO Migration - Dual-App Architecture

**Created:** 2026-03-29

## Overview

### Problem Statement

Your current Vite/React app (client-side rendering) lacks:
- Server-side rendering for SEO metadata (Open Graph, structured data, canonical tags)
- Static HTML generation for public pages (poor crawlability)
- Optimized Core Web Vitals (all JavaScript shipped to browser)
- Separation of concerns between public-facing content and interactive tools

As a result:
- Landing page, blog pages, portfolio pages have minimal SEO value
- Search engines can't index dynamic content
- Performance metrics suffer due to heavy JavaScript bundles

### Solution

**Dual-app architecture:**
1. **Astro App** (new, static): Serves `/` (landing), `/blog/*`, `/portfolio/*` with SSR/SSG
   - Zero JavaScript for static pages (pure HTML/CSS)
   - Embedded React components for interactive sections (only when needed)
   - Deploy as static files to Kubernetes (nginx sidecar)

2. **Vite App** (existing, untouched): Serves `/app/*` for interactive tools
   - Terminal, GenAI, Kanban, FileManager, etc. stay as-is
   - No breaking changes to existing architecture
   - Deploy separately as SPA to Kubernetes

**Outcome:** SEO-optimized public site + fast interactive tools, minimal migration effort.

### Scope

**In Scope:**
- Create Astro project structure alongside Vite app
- Migrate landing page to Astro with SSR metadata
- Migrate blog pages to Astro with Markdown-based content + frontmatter
- Migrate portfolio page to Astro with dynamic data fetching
- Dual build setup (Astro + Vite outputs separate)
- Kubernetes deployment config for dual-app setup (separate Helm values)
- SEO metadata validation (Open Graph, JSON-LD, canonical tags)
- Shared TypeScript types between both apps

**Out of Scope:**
- Authentication/login system changes (remains in Vite app)
- Interactive tool refactoring (Kanban, Terminal, etc. untouched)
- Database schema changes
- Real-time features
- Zustand/IndexedDB migration (only Vite app maintains state)

## Context for Development

### Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| **Separate deployments** | Kubernetes loads Astro static files first (CDN-ready), Vite SPA runs behind auth. Easier rollback, independent scaling. |
| **React islands in Astro** | Only embed React for truly interactive sections (e.g., blog comment form). Most public pages are pure Astro/HTML. |
| **Markdown-based blogs** | Git-versioned content, easy to SEO optimize via frontmatter, no CMS dependency. |
| **Shared types** | `lib/types.ts` used by both apps to ensure API contracts stay in sync. |
| **No state sharing** | Astro pages are static; if user logs in, they route to `/app/*` (Vite) where Zustand takes over. Clean boundary. |

### Current Codebase Patterns to Preserve

From your `project-context.md`:
- **TypeScript 5.8 strict mode** → Astro uses TypeScript by default
- **Tailwind CSS + design tokens** → Shared CSS variables across both apps
- **API service layer** (`services/api/`) → Shared with Astro for blog/portfolio data fetching
- **Vite build optimization** → Astro has similar tree-shaking, keep both configs parallel
- **React Query + Axios** → Only used in Vite app; Astro fetches at build time

### Files to Reference

| File | Purpose | Status |
|------|---------|--------|
| `tsconfig.json` | TypeScript 5.8 strict mode, path aliases (`@/` → project root) | ✅ Extend for Astro |
| `package.json` | Vite + React setup; add Astro scripts | ✅ Modify for dual build |
| `services/api/` | API client layer (Axios-based) with BlogApi, ProjectApi, etc. | ✅ Reuse both apps |
| `types/api.ts` | API DTOs: BlogDto, ProjectDto, UserDto, SerieDto, CategoryDto, ResponseTypes | ✅ Shared by both |
| `theme/design-tokens.ts` | Retro OS colors (#ff7e33 accent, #e8e4d9 bg), shadows, fonts | ✅ Configure Tailwind |
| `vite.config.ts` | Vite config (port 3001), path aliases | ✅ Keep unchanged |
| `features/apps/blog/data.ts` | Mock blog posts (3 posts with metadata) | ℹ️ Reference for content structure |
| `features/projects/hooks/use-projects.ts` | React Query hooks for project data fetching | ℹ️ Reference for Astro API calls |

### Codebase PatternsSingle Git repo with `astro/` subfolder alongside existing Vite root. Avoids creating complex monorepo tooling; keeps CI/CD simple.

2. **Build outputs:**
   - Astro → `astro/dist/` (static HTML/CSS, zero JavaScript for public pages)
   - Vite → `dist/` (SPA bundle, React + interactive tools)

3. **Routing strategy:**
   - **Astro routes:** `/` (landing), `/blog`, `/blog/[slug]`, `/portfolio`, `/portfolio/[slug]`, `/about`, `/contact`, `/sitemap.xml`, `/robots.txt`
   - **Vite routes:** `/app/*` (all interactive tools remain unchanged)
   - **Nginx proxy:** `/app/*` → Vite SPA, `/*` → Astro static files with HTML fallback

4. **API Data Fetching:**
   - **Astro (build-time):** Fetch blog posts + projects from `/api/v1/blog` + `/api/v1/project` during `npm run build`, generate static HTML with pre-rendered metadata
   - **Vite (runtime):** Keep existing React Query + Axios setup for interactive components that fetch fresh data
   - **Shared types:** Import BlogDto, ProjectDto from `types/api.ts` in both apps

5. **Content Management:**
   - **Blog posts:** Store as Markdown files in `astro/src/content/blog/` with YAML frontmatter (id, title, date, author, category, series, thumbnail, etc.)
   - **Projects:** Either Markdown in `astro/src/content/projects/` OR fetch from API at build time (decision: fetch from API for real-time updates)
   - **Landing page:** Pure Astro components + optional React islands for CTAs, forms

6. **CSS & Theming:**
   - Reuse `theme/design-tokens.ts` CSS custom properties in Astro Tailwind config
   - Both apps share the same Tailwind theme (accent color #ff7e33, beige #e8e4d9, retro shadows)
   - No theme switching; maintain consistent retro OS aesthetic

7. **Environment Variables:**
   - Astro build-time: `PUBLIC_API_BASE_URL` (for fetching blog/project data during build)
   - Vite runtime: `VITE_API_BASE_URL` + existing `GEMINI_API_KEY`
   - Docker/K8s: Inject both via environment files or ConfigMaps

8. **SEO Strategy:**
   - **Metadata:** Open Graph tags (title, description, image), canonical URLs, language (en-US)
   - **Structured data:** JSON-LD (Article for blog posts, CreativeWork for projects, Organization for homepage)
   - **Sitemap:** Auto-generated by Astro at build time
   - **Robots.txt:** Crawl public pages, disallow `/app/*`
  category: string,
  author: string,
  thumbnail?: string,
  readTime: string,
  content?: string,
  contentType?: 'RICH_TEXT' | 'MARKDOWN' | 'CODE_BLOCK' | 'BLOCK',
  serieId?: string,
  viewCount?: number
}
```

**Project Structure:**
```typescript
ProjectDto {
  id: number,
  name: string,
  description: string,
  type: 'OFFICIAL' | 'SIDE_PROJECT' | 'OPEN_SOURCE' | 'INTERNAL' | 'CLOSED_SOURCE' | 'EXTENSION',
  thumbnailUrl?: string,
  demoUrl?: string,
  detail?: string (JSON-serialized BlockNote blocks),
  createdDate?: string
}
```

**API Response Patterns:**
```typescript
ApiResponse<T> {
  status: number,
  message: string,
  success: boolean,
  data: T
}

ApiListResponse<T> {
  status: number,
  message: string,
  success: boolean,
  pagination: { pageIndex, pageSize, totalRows, keyword?: string },
  rows: T[]
}
```

**Design System:**
- Colors: Retro OS aesthetic with accent (#ff7e33), beige background (#e8e4d9), black text
- Shadows: `2px 2px 0 0 #121212` (hard corners, retro feel)
- Fonts: Inter (sans), Courier Prime (mono)
- Tailwind configured with CSS custom properties for easy theming

**Current Architecture:**
- Component-based routing (no URL routing; window manager driving UI)
- No traditional landing page exists
- Blog/portfolio accessed via desktop OS window system
- API client: Axios with centralized config (lib/api-client.ts)
- State management: React Query for server state, Zustand for client state (only in Vite app)

### Technical Decisions

1. **Monorepo Structure:** Keep as single Git repo with `astro/` subfolder. Simpler than separate repos for your K8s setup.
2. **Build outputs:**
   - Astro → `astro/dist/` (static HTML/CSS)
   - Vite → `dist/` (SPA bundle)
3. **Routing strategy:**
   - Astro handles: `/`, `/blog`, `/blog/[slug]`, `/portfolio`, `/portfolio/[slug]`
   - Vite handles: `/app`, `/app/terminal`, `/app/kanban`, etc.
   - Proxy rule in nginx: `/app/*` → Vite app, `/` → Astro app
4. **Environment variables:** Separate `.env` files for build-time (Astro) vs runtime (Vite)
5. **Docker build:** Multi-stage Dockerfile builds both, copies outputs to nginx

## Implementation Plan

### Tasks (Ordered by Dependency)

#### Task 1: Scaffold Astro Project Structure
- **File:** `astro/` (new directory)
- **Action:** Create new Astro project with strict TypeScript
  ```bash
  npm create astro@latest astro --template minimal --typescript strict
  cd astro && npm install
  npm install -D @astrojs/react @astrojs/tailwind tailwindcss @types/react
  npm install react react-dom
  ```
- **Dependencies:** None (first task)
- **Notes:** Must complete before any Astro page creation

#### Task 2: Configure Astro TypeScript & Build
- **Files:** 
  - `astro/tsconfig.json` (create)
  - `astro/astro.config.mjs` (modify)
- **Action:** 
  - Copy TypeScript config from root `tsconfig.json` with Astro-specific settings
  - Configure `astro.config.mjs` with React + Tailwind integrations
  - Add path aliases: `@/*` → resolve to root project files
  - Set `vite.ssr.external: ['axios', '@tanstack/react-query']` to avoid duplication
- **Dependencies:** Task 1
- **Notes:** Path aliases allow importing from shared `types/`, `services/`

#### Task 3: Setup Tailwind & Design Tokens in Astro
- **Files:**
  - `astro/tailwind.config.js` (create)
  - `astro/src/globals.css` (create)
- **Action:**
  - Configure Tailwind to import from root `theme/design-tokens.ts`
  - Map CSS custom properties for OS accent (#ff7e33), background (#e8e4d9), shadows
  - Setup font stack (Inter, Courier Prime)
  - Enable Tailwind for `.astro` and `.tsx` files
- **Dependencies:** Task 2
- **Notes:** Must match Vite app's Tailwind theme exactly for consistent styling

#### Task 4: Create Astro Layout Components
- **Files:**
  - `astro/src/layouts/BaseLayout.astro` (create)
  - `astro/src/layouts/BlogLayout.astro` (create)
  - `astro/src/layouts/PortfolioLayout.astro` (create)
- **Action:**
  - **BaseLayout.astro**: HTML skeleton with `<head>` meta tags (title, charset, viewport), `<slot />` for pages, footer
  - **BlogLayout.astro**: Extends BaseLayout, adds Article JSON-LD schema, blog-specific meta tags (author, datePublished, dateModified)
  - **PortfolioLayout.astro**: Extends BaseLayout, adds CreativeWork JSON-LD schema, project-specific metadata
- **Dependencies:** Task 3
- **Notes:** All layouts must output proper `<meta name="description">`, `<meta property="og:*">` tags

#### Task 5: Create Astro Components (Header, Footer, Navigation)
- **Files:**
  - `astro/src/components/Header.astro` (create)
  - `astro/src/components/Footer.astro` (create)
  - `astro/src/components/Navigation.astro` (create)
- **Action:**
  - **Header.astro**: Logo, navigation links, retro styling (black border, 2px shadow)
  - **Footer.astro**: Copyright, links to `/blog`, `/portfolio`, social icons, styled consistently with Vite app
  - **Navigation.astro**: Home, Blog, Portfolio, /app entry point (links to `/app` to redirect to Vite app)
- **Dependencies:** Task 4
- **Notes:** Use Tailwind classes matching design tokens; avoid importing React components here

#### Task 6: Create Blog Content Directory & Schema
- **Files:**
  - `astro/src/content/blog/` (create directory)
  - `astro/src/content/config.ts` (create)
- **Action:**
  - Create directory: `astro/src/content/blog/`
  - Create `config.ts` with Zod schema for blog collection:
    ```typescript
    const blog = defineCollection({
      schema: z.object({
        title: z.string(),
        date: z.date(),
        author: z.string(),
        category: z.string(),
        description: z.string(),
        tags: z.array(z.string()).optional(),
        ogImage: z.string().optional(),
      }),
    });
    ```
  - Migrate 3 existing blog posts from `features/apps/blog/data.ts` to Markdown files in `astro/src/content/blog/`
    - Convert each to format: `slug.md` with YAML frontmatter + Markdown content
- **Dependencies:** Task 4
- **Notes:** Each blog post file must have frontmatter matching the schema

#### Task 7: Create Project Content Directory & Schema
- **Files:**
  - `astro/src/content/projects/` (create directory)
  - `astro/src/content/config.ts` (update to add projects collection)
- **Action:**
  - Create directory: `astro/src/content/projects/`
  - Add projects collection to `config.ts`:
    ```typescript
    const projects = defineCollection({
      schema: z.object({
        title: z.string(),
        description: z.string(),
        type: z.enum(['OFFICIAL', 'SIDE_PROJECT', 'OPEN_SOURCE', 'INTERNAL']),
        date: z.date(),
        thumbnail: z.string().optional(),
        demoUrl: z.string().optional(),
        sourceUrl: z.string().optional(),
        tags: z.array(z.string()).optional(),
      }),
    });
    ```
  - Create sample projects in Markdown format (or configure API fetching in Task 9)
- **Dependencies:** Task 6
- **Notes:** Decide: Git-versioned Markdown or fetch from API during build (recommend API fetching for real-time updates)

#### Task 8: Create Blog Pages & Routing
- **Files:**
  - `astro/src/pages/blog/index.astro` (create) — blog listing
  - `astro/src/pages/blog/[slug].astro` (create) — blog post detail
- **Action:**
  - **`blog/index.astro`**: 
    - Fetch all blog posts from `astro:content`
    - Display as card grid (use Header, Navigation, Footer components)
    - Add pagination if 10+ posts
    - Generate RSS feed via `rss()` function
    - Meta tags: title="Blog", description="All articles"
  - **`blog/[slug].astro`**:
    - Use layout: BlogLayout
    - Parse frontmatter (title, author, date, category, tags)
    - Render Markdown content with syntax highlighting
    - Output JSON-LD Article schema with author, datePublished, dateModified
    - Add related posts section (same category, different slug)
    - Meta tags: use frontmatter description, ogImage
- **Dependencies:** Task 6
- **Notes:** URL structure: `/blog/post-title-slug`; must validate all blog posts render without errors

#### Task 9: Create Portfolio Pages & API Integration
- **Files:**
  - `astro/src/pages/portfolio/index.astro` (create)
  - `astro/src/pages/portfolio/[slug].astro` (create)
  - `astro/src/lib/api.ts` (create) — shared API utilities for Astro
- **Action:**
  - **`astro/src/lib/api.ts`**: 
    - Import `ProjectApi` from root `services/api/project.api.ts`
    - Create fetch wrapper: `getProjects()` → calls `ProjectApi.search()` with pagination
    - Handle API errors gracefully (log, provide fallback)
  - **`portfolio/index.astro`**:
    - Call `getProjects()` during build
    - Loop through projects, render cards (name, description, thumbnail, type badge, links)
    - Meta tags: title="Portfolio", description="My projects and work"
    - JSON-LD CollectionPage schema listing all projects
  - **`portfolio/[slug].astro`**:
    - Use `getStaticPaths()` to pre-generate paths for each project during build
    - Display project detail (name, description, type, links, parsed detail blocks)
    - Output JSON-LD CreativeWork schema
    - Meta tags: use project description, thumbnail as og:image
    - Add "back to portfolio" link
- **Dependencies:** Task 8, shared API client available
- **Notes:** Build-time fetch ensures projects are pre-rendered; fresh data on rebuild

#### Task 10: Create Landing Page
- **Files:**
  - `astro/src/pages/index.astro` (create)
  - `astro/src/components/HeroSection.astro` (create, optional)
  - `astro/src/components/CTAButton.tsx` (create if interactive section needed)
- **Action:**
  - **`pages/index.astro`**:
    - Use BaseLayout
    - Create hero section: title, tagline, call-to-action buttons (links to `/blog`, `/portfolio`, `/app`)
    - Add sections: recent blog posts (list 3 latest), featured projects, about snippet
    - Fetch recent posts: `getCollection('blog')` sorted by date, slice first 3
    - Fetch featured projects: call `getProjects({ featured: true })` or filter
    - Links to `/app` should say "Enter App" or "Launch Interactive Tools"
    - Meta tags: title="Cogito OS - Portfolio & Blog", description="...", og:image
    - JSON-LD Organization schema (name, url, logo, social profiles)
  - **`components/HeroSection.astro`**: Retro OS-styled hero with large text, retro border, shadow
  - If interactive: Create `CTAButton.tsx` React island only if hover effects or animations needed (else pure HTML)
- **Dependencies:** Tasks 4, 6, 8, 9
- **Notes:** Landing page is critical for SEO; must have proper metadata

#### Task 11: Add About & Contact Pages
- **Files:**
  - `astro/src/pages/about.astro` (create)
  - `astro/src/pages/contact.astro` (create)
- **Action:**
  - **`about.astro`**: Static content page with bio, background, skills, links to blog/portfolio
    - Meta tags: title="About", description="About Phong"
  - **`contact.astro`**: Contact form or links (email, social, GitHub)
    - If form is needed: embed React `ContactForm.tsx` component with `client:load`
- **Dependencies:** Task 10
- **Notes:** Optional but recommended for SEO (inbound links from main content)

#### Task 12: Generate Sitemap & Robots.txt
- **Files:**
  - `astro/src/pages/sitemap.xml.ts` (create)
  - `public/robots.txt` (create in astro/public/)
- **Action:**
  - **`sitemap.xml.ts`**: Astro automatically generates; configure in `astro.config.mjs`
    - Include: landing, about, contact, all blog posts, all portfolio items
    - Exclude: `/app/*` routes (interactive tools)
  - **`robots.txt`**:
    ```
    User-agent: *
    Allow: /
    Disallow: /app/
    Sitemap: https://yourdomain.com/sitemap-index.xml
    ```
- **Dependencies:** All page tasks (10, 11)
- **Notes:** Sitemap auto-generated by Astro; robots.txt must be manual

#### Task 13: Update Root package.json for Dual Build
- **File:** `package.json` (root) — modify scripts
- **Action:**
  - Add Astro as dev dependency: `"astro": "^4.x", "@astrojs/react": "^x", "@astrojs/tailwind": "^x"`
  - Update scripts:
    ```json
    {
      "dev": "concurrently 'npm:dev:astro' 'npm:dev:vite'",
      "dev:astro": "cd astro && npm run dev",
      "dev:vite": "vite",
      "build": "npm run build:astro && npm run build:vite",
      "build:astro": "cd astro && npm run build",
      "build:vite": "vite build",
      "preview": "concurrently 'npm:preview:astro' 'npm:preview:vite'",
      "preview:astro": "cd astro && npm run preview",
      "preview:vite": "vite preview"
    }
    ```
  - Add `concurrently` package for parallel builds: `npm install -D concurrently`
- **Dependencies:** Task 1 (Astro project exists)
- **Notes:** Dual dev/build commands allow working on both apps simultaneously

#### Task 14: Configure Nginx Reverse Proxy
- **Files:**
  - `docs/nginx-config.md` (create) — configuration guide
  - `docker/nginx.conf` (create if using Docker)
- **Action:**
  - Document nginx config for routing:
    ```nginx
    server {
      listen 80;
      server_name _;
      
      # Astro static files (public pages)
      location / {
        root /app/astro/dist;
        try_files $uri $uri/ /index.html;
      }
      
      # Vite SPA (interactive tools)
      location /app/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
      }
      
      # API endpoints (if backend is separate)
      location /api/ {
        proxy_pass http://backend-service:8080;
      }
    }
    ```
  - If Docker-based: create `docker/nginx.conf` with above config, COPY into nginx container
- **Dependencies:** Tasks 13 (builds produce dist files)
- **Notes:** This is for K8s deployment; in dev, two separate ports (3000 Astro, 3001 Vite)

#### Task 15: Update Dockerfile for Multi-Stage Build
- **File:** `Dockerfile` (root or `docker/Dockerfile`)
- **Action:**
  - Stage 1 (Astro build):
    ```dockerfile
    FROM node:18 AS astro-build
    WORKDIR /app
    COPY astro/ .
    RUN npm install && npm run build
    ```
  - Stage 2 (Vite build):
    ```dockerfile
    FROM node:18 AS vite-build
    WORKDIR /app
    COPY . .
    RUN npm install && npm run build
    ```
  - Stage 3 (Runtime - nginx + Vite):
    ```dockerfile
    FROM nginx:alpine
    COPY --from=astro-build /app/dist /usr/share/nginx/html
    COPY --from=vite-build /app/dist /usr/share/nginx/html/vite-bundle
    COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
    EXPOSE 80
    ```
- **Dependencies:** Task 14, Tasks 13 (both build systems)
- **Notes:** Multi-stage build reduces final image size; nginx serves Astro, Vite runs separately or bundled

#### Task 16: Verify SEO Metadata Output
- **Action:** Manual verification step (no files created)
  - Build Astro: `cd astro && npm run build`
  - Inspect `astro/dist/index.html`:
    - Check for `<title>`, `<meta name="description">`, `<meta property="og:*">` tags
    - Verify JSON-LD in `<script type="application/ld+json">`
  - Inspect `astro/dist/blog/post-slug/index.html`:
    - Check Article schema with author, datePublished, content
    - Verify canonical URL: `<link rel="canonical" href="...">`
  - Use Google Rich Results Test: paste URL, verify structured data validates
  - Check sitemap: `astro/dist/sitemap-index.xml` and `sitemap-0.xml`
  - Validate robots.txt: `curl https://yourdomain.com/robots.txt`
- **Dependencies:** All page creation tasks
- **Notes:** Critical for SEO; document results before production deployment

#### Task 17: Testing - Verify Vite App Unchanged
- **Action:** Manual verification step
  - Run `npm run dev` at project root
  - Navigate to `/app/terminal`, `/app/kanban`, `/app/blog` in Vite app
  - Verify all features work: terminal I/O, kanban drag-drop, blog editing
  - Check browser console for errors (should be clean)
  - Verify Zustand state persists (use DevTools)
  - Test API calls (Google GenAI, blog fetch) still work
  - Check IndexedDB data is preserved
- **Dependencies:** Task 13 (dual build works)
- **Notes:** Confirms no breaking changes during Astro integration

#### Task 18: Integration Test - Dual-App Routing
- **Action:** Manual test in local dev
  - Start both servers: `npm run dev` (should run Astro + Vite in parallel)
  - Open `/` → should see Astro landing page
  - Open `/blog` → should see Astro blog listing
  - Open `/blog/post-title` → should see Astro blog post with metadata
  - Open `/portfolio` → should see Astro portfolio listing
  - Navigate to `/app` or click "Enter App" → should route to Vite SPA
  - Verify `/app/*` routes work (terminal, kanban, etc.)
  - Check network tab: Astro pages should be HTML + minimal CSS, Vite bundle present for `/app`
  - Verify no CORS errors or 404s
- **Dependencies:** Task 14, 17
- **Notes:** Critical validation; any failures block production deployment

### Phase 5: Kubernetes Deployment

**Task 5.1:** Update Dockerfile
- Multi-stage build: Stage 1 (Astro), Stage 2 (Vite), Stage 3 (nginx)
- Copy Astro `dist/` to nginx public root
- Keep Vite SPA available at separate path/service

**Task 5.2:** Update Helm charts
- Possible options:
  - **Single chart, dual containers:** Nginx (Astro) + Node (Vite) in one pod
  - **Two charts:** Separate Helm releases for Astro (nginx) and Vite (Node)
- Add environment variables for API endpoints, CDN URLs

**Task 5.3:** Setup CI/CD
- GitHub Actions: Build both Astro and Vite
- Push both to container registry
- Deploy via Helm

---

## Acceptance Criteria

### AC-1: Astro Project Builds Successfully
- **Given** Astro project scaffolded at `astro/` with TypeScript strict mode
- **When** running `cd astro && npm run build`
- **Then** build completes without errors and outputs to `astro/dist/` with `index.html`, CSS, and assets
- **And** no TypeScript errors in `astro/src/**/*.{astro,ts,tsx}` files

### AC-2: Landing Page Renders with Full SEO Metadata
- **Given** user navigates to `/` in browser
- **When** page loads from Astro build
- **Then** HTML document includes:
  - `<title>` tag with descriptive text
  - `<meta name="description">` tag
  - `<meta property="og:title">`, `<meta property="og:description">`, `<meta property="og:image">`
  - `<link rel="canonical">` pointing to production URL
  - JSON-LD `<script type="application/ld+json">` with Organization schema (name, url, logo)
- **And** page displays hero section, featured posts (3 latest blogs), featured projects

### AC-3: Blog Listing Page Displays All Posts
- **Given** blog posts exist in `astro/src/content/blog/` as Markdown files
- **When** navigating to `/blog`
- **Then** page loads and displays all posts as cards (name, excerpt, author, date, thumbnail)
- **And** each card links to `/blog/[slug]`
- **And** page includes `<title>`, `<meta description>`, Open Graph tags
- **And** RSS feed is available at `/blog.xml` or `/rss.xml`

### AC-4: Blog Post Detail Page Renders with Article Schema
- **Given** user navigates to `/blog/post-title-slug`
- **When** page loads
- **Then** HTML includes:
  - Post title, author, date, category in `<h1>` and metadata sections
  - Markdown content rendered with syntax highlighting
  - JSON-LD Article schema with author, datePublished, dateModified, content
  - `<meta property="og:type">` set to `article`
  - `<meta property="og:image">` set to post thumbnail
- **And** page displays "related posts" section (same category, different slug)
- **And** 404 error if slug doesn't exist

### AC-5: Portfolio Listing Page Displays All Projects
- **Given** projects are fetched from API endpoint `/api/v1/project` during build
- **When** navigating to `/portfolio`
- **Then** page loads and displays all projects as cards (name, description, type badge, thumbnail, links)
- **And** each card links to `/portfolio/[slug]`
- **And** page includes title, description, Open Graph metadata

### AC-6: Portfolio Detail Page Displays Project with CreativeWork Schema
- **Given** user navigates to `/portfolio/project-slug`
- **When** page loads
- **Then** HTML includes:
  - Project name, description, type, creation date in visible section
  - Project detail blocks (if available) rendered from parsed JSON
  - Links (demo, source code) working and accessible
  - JSON-LD CreativeWork schema with name, description, url, creatorName
  - `<meta property="og:type">` set to `website` or custom type
  - `<meta property="og:image">` set to project thumbnail
- **And** "back to portfolio" link navigates to `/portfolio`
- **And** 404 error if project slug doesn't exist

### AC-7: Shared Types & API Consistency
- **Given** `types/api.ts` imported in both `astro/` and root Vite app
- **When** building both Astro and Vite projects
- **Then** no TypeScript errors due to type mismatches
- **And** both apps use same BlogDto, ProjectDto, ApiResponse interfaces
- **And** API calls from Astro (build-time) and Vite (runtime) use identical DTOs

### AC-8: Tailwind & Design Tokens Consistency
- **Given** both Astro and Vite apps configured with Tailwind
- **When** rendering pages from both apps
- **Then** visual styling is consistent (accent #ff7e33, background #e8e4d9, shadows, fonts)
- **And** no CSS conflicts or duplicate styles
- **And** design tokens from `theme/design-tokens.ts` applied in both build systems

### AC-9: Vite App Routes Unchanged & Functional
- **Given** no modifications made to `src/`, `features/`, `services/` (except for shared layer)
- **When** running `npm run dev` at project root and navigating to `/app/*` routes
- **Then** all routes are accessible:
  - `/app/terminal` → terminal loads with xterm.js
  - `/app/kanban` → kanban board loads with drag-drop
  - `/app/blog` → blog editing interface loads
  - `/app/portfolio` → portfolio management loads
  - All other tools work as before
- **And** Zustand state persists (open windows, positions, settings)
- **And** IndexedDB data readable/writable without errors
- **And** API calls (Google GenAI, Axios-based) function normally

### AC-10: Dual Build System Works
- **Given** root `package.json` updated with dual build scripts
- **When** running `npm run build` at project root
- **Then** both builds execute successfully:
  - Astro build completes: `astro/dist/` contains static files
  - Vite build completes: `dist/` contains SPA bundle
  - No conflicts between output directories
- **And** `npm run dev` starts both servers on different ports (Astro ~3000, Vite 3001)
- **And** `npm run preview` allows local preview of production build

### AC-11: Sitemap & Robots.txt Generated
- **Given** Astro project configured with sitemap plugin
- **When** running `npm run build`
- **Then** output includes:
  - `astro/dist/sitemap-index.xml` listing all sitemap files
  - `astro/dist/sitemap-0.xml` with entries for `/`, `/about`, `/contact`, all `/blog/*`, all `/portfolio/*`
  - Each URL includes `<lastmod>` and `<priority>` tags
  - `/api/*` and `/app/*` routes excluded
- **And** `astro/public/robots.txt` exists with:
  - `User-agent: *`, `Allow: /`, `Disallow: /app/*`
  - `Sitemap:` pointing to production sitemap URL

### AC-12: SEO Validation Passes Google Rich Results Test
- **Given** Astro pages deployed to test endpoint
- **When** running Google Rich Results Test on:
  - Landing page (`/`)
  - Blog post (`/blog/[slug]`)
  - Portfolio item (`/portfolio/[slug]`)
- **Then** all structured data validates without errors:
  - Organization schema recognized on landing page
  - Article schema recognized on blog posts (author, datePublished, headline)
  - CreativeWork schema recognized on portfolio items (name, url)
- **And** no warnings for missing recommended fields

### AC-13: Nginx Proxy Routes Correctly
- **Given** Nginx configured with provided config (Tasks 14-15)
- **When** requests arrive at `/` path
- **Then** nginx routes to Astro static files (`astro/dist/`)
- **When** requests arrive at `/app/*` path
- **Then** nginx routes to Vite SPA (port 3001)
- **When** requests arrive at `/api/*` path
- **Then** nginx routes to backend API service
- **And** no 404s or connection errors for configured routes

### AC-14: Docker Multi-Stage Build Produces Valid Image
- **Given** Dockerfile written with multi-stage build (Task 15)
- **When** running `docker build -t lecogito-os .`
- **Then** build completes without errors
- **And** final image contains:
  - Nginx serving Astro static files on port 80
  - Astro `dist/` copied to nginx public root
  - Vite bundle available for SPA routing
- **When** running `docker run -p 80:80 lecogito-os`
- **Then** container starts and health checks pass
- **And** navigating to `http://localhost` shows landing page
- **And** navigating to `http://localhost/app/terminal` serves Vite SPA

### AC-15: No Broken Links or 404s on Public Pages
- **Given** Astro build completed and deployed
- **When** crawling all pages (landing, blog index, all blog posts, portfolio index, all portfolio items)
- **Then** HTTP status for each page is 200
- **And** internal links (`<a href="/blog">`, `<a href="/portfolio">`, etc.) resolve correctly
- **And** external links (social, project links) are present and formatted
- **And** no console errors or missing assets (images, CSS, fonts)

---

## Additional Context

### Dependencies

**System Requirements:**
- Node.js 18+
- npm or pnpm package manager
- Docker (for containerization)
- Git (version control)

**NPM Dependencies to Install (Astro):**
```json
{
  "dependencies": {
    "astro": "^4.11.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@astrojs/react": "^3.1.0",
    "@astrojs/tailwind": "^0.4.0",
    "@types/react": "^18.2.0",
    "tailwindcss": "^3.4.0",
    "typescript": "~5.8.2"
  }
}
```

**Root Project Dependencies (new):**
- `concurrently` → parallel script execution
- Existing: React, TypeScript, Vite, Tailwind, React Query, Axios (all maintained)

**External Services/APIs:**
- `/api/v1/blog` → BlogApi endpoint (must be accessible during Astro build)
- `/api/v1/project` → ProjectApi endpoint (must be accessible during Astro build)
- Google Rich Results Test API (for SEO validation, tool-based not code-based)

**Peer Dependencies:**
- Astro build process depends on `BASEURL` env var for production URLs (for Open Graph image URLs)
- Vite app unchanged; no new dependencies required

### Testing Strategy

#### 1. Unit Tests (Per Component)
- **Blog component tests:**
  - Verify Markdown content renders without errors
  - Test frontmatter parsing (title, author, date extracted correctly)
  - Test category/tags filtering
- **Portfolio component tests:**
  - Verify project data mapping from API DTO to component props
  - Test project type badge color mapping
  - Test URL generation for detail pages
- **Layout tests:**
  - Verify BaseLayout includes required meta tags
  - Test BlogLayout generates correct Article JSON-LD

**Test Tool:** Use Astro's built-in testing (or Jest + ts-node for `.ts` files)

#### 2. Integration Tests
- **Build-time data fetching:**
  - Mock `/api/v1/blog` and `/api/v1/project` endpoints
  - Verify Astro `getStaticPaths()` generates correct routes
  - Test fallback behavior if API is unavailable
- **Routing validation:**
  - Verify blog slug routes map to correct posts
  - Verify portfolio slug routes map to correct projects
  - Test 404 handling for invalid slugs

**Test Tool:** Vitest + custom Astro test utilities

#### 3. SEO Validation (Manual)
- **Metadata checks:**
  - Use Chrome DevTools to inspect `<head>` on each page
  - Verify `<title>`, `<meta description>`, Open Graph tags present
  - Validate canonical URLs match expected domain
- **Structured data validation:**
  - Use Google Rich Results Test tool
  - Paste URLs for landing, blog post, portfolio item
  - Verify JSON-LD schemas validate (Organization, Article, CreativeWork)
- **Sitemap & robots.txt:**
  - Download `sitemap.xml` and verify all pages listed
  - Check each URL has `<lastmod>` and `<priority>`
  - Verify `robots.txt` has correct Disallow rules

**Test Tool:** Google Rich Results Test, SEO audit tools (Lighthouse, PageSpeed Insights)

#### 4. Performance Testing
- **Lighthouse audit:**
  - Run on landing page, blog post, portfolio item
  - Target: Performance 90+, SEO 100, Accessibility 90+
  - Check Core Web Vitals (LCP, FID, CLS)
- **Bundle size analysis:**
  - Verify Astro pages serve minimal JavaScript (~0 KB for pure HTML pages)
  - Verify Vite bundle size unchanged (no regression)

**Test Tool:** Lighthouse (Chrome DevTools), bundlesize, webpack-bundle-analyzer

#### 5. End-to-End Tests (Local Dev)
- **Dual-app routing:**
  - Navigate `/` → verify Astro landing loads
  - Navigate `/blog` → verify blog listing loads
  - Navigate `/blog/[slug]` → verify individual post loads
  - Navigate `/portfolio` → verify portfolio listing loads
  - Navigate `/portfolio/[slug]` → verify portfolio detail loads
  - Navigate `/app/terminal` → verify Vite app loads
  - Verify no console errors, 404s, or asset failures
- **Cross-app navigation:**
  - From Astro landing, click "Enter App" → should route to Vite `/app`
  - From Vite app, click "Home" → should route to Astro `/`
  - Verify smooth transition between apps

**Test Tool:** Playwright or Cypress (optional for automated E2E)

#### 6. Production Deployment Test
- **Docker image validation:**
  - Build image, run container, test routes
  - Verify Astro static files served via nginx
  - Verify Vite SPA functionality under `/app/*`
  - Check logs for errors
- **Kubernetes deployment:**
  - Deploy via Helm to test cluster
  - Verify pods start, health checks pass
  - Test DNS routes, ingress setup
  - Verify both Astro and Vite services accessible

**Test Tool:** Docker CLI, kubectl, Helm CLI

### Notes

#### High-Risk Items (Pre-Mortem)

1. **API Unavailability During Build:**
   - **Risk:** If `/api/v1/blog` or `/api/v1/project` is unreachable, Astro build fails
   - **Mitigation:** Add error handling in Astro `getStaticPaths()` with fallback to mock data; log warnings but don't fail build
   - **Testing:** Simulate API timeout in CI/CD

2. **Path Alias Resolution:**
   - **Risk:** TypeScript path aliases (`@/`) may not resolve correctly between Astro and Vite
   - **Mitigation:** Explicitly configure `jsconfig.paths` / `tsconfig.paths` in both projects; test import resolution
   - **Testing:** Verify imports compile without `Cannot find module` errors

3. **CSS Cascade/Conflicts:**
   - **Risk:** Tailwind configurations in Astro and Vite might generate duplicate CSS classes
   - **Mitigation:** Use CSS modules or scoped imports; ensure both use same Tailwind config
   - **Testing:** Inspect final CSS files; check for duplication with diff tool

4. **SEO Metadata Consistency:**
   - **Risk:** Open Graph image URLs might be incorrect if `BASEURL` env var not set properly
   - **Mitigation:** Inject `BASEURL` from environment at build time; validate in post-build script
   - **Testing:** Check `og:image` content in built HTML files

5. **Docker Build Complexity:**
   - **Risk:** Multi-stage Docker build might have ordering issues or incorrect path copying
   - **Mitigation:** Test Dockerfile locally with `docker build` before pushing; verify output structure
   - **Testing:** Manual inspection of image layers with `docker inspect`

6. **K8s Ingress Routing:**
   - **Risk:** Nginx proxy rules might not route `/app/*` correctly to Vite service
   - **Mitigation:** Use separate K8s Services for Astro (nginx) and Vite (Node); test ingress rules in dev cluster
   - **Testing:** `curl` test from inside K8s pod to verify routing

#### Known Limitations

- **Blog/Portfolio Content Sync:** If blog posts are edited in Vite app (interactive editor) AND Markdown files in Astro, content can drift. Recommend: Single source of truth (either API-driven or Git-versioned Markdown, not both)
- **Real-Time Updates:** Astro pages are static (generated at build time). Changes to blog/project data require rebuild to appear on public site. For real-time content, consider CDN cache invalidation or hybrid ISR (if migrating to hybrid).
- **Analytics Split:** Public pages (Astro) and interactive tools (Vite) will have separate GA4 properties unless unified with a shared tag manager. Recommend: Single GTM container with custom events.

#### Out of Scope (Future Work)

- **Admin Dashboard for Blog/Portfolio:** Currently managed via Vite app interactive editors. Could migrate to Astro admin panel in future.
- **Comment System on Blog Posts:** Currently not implemented. Could add Disqus, Giscus, or custom solution.
- **Internationalization (i18n):** Currently English only. Astro supports i18n but not configured in this spec.
- **Preview Deployments:** Currently no staging environment. Could integrate with Vercel, Netlify, or custom preview deployments.
- **Image Optimization:** Currently images served as-is. Could implement Astro Image component with srcset, lazy loading for production.

#### Future Enhancements (Not Required)

1. **Hybrid Rendering:** Migrate from static to Astro hybrid mode (ISR) to support real-time blog/project updates without full rebuild
2. **CMS Integration:** Connect to headless CMS (Contentful, Sanity, Strapi) instead of Git-versioned Markdown for content management
3. **Comment System:** Add Giscus or Disqus for user comments on blog posts
4. **Search Functionality:** Implement Algolia or Pagefind for full-text search across blog posts
5. **Analytics:** Unified Google Analytics + custom event tracking for user behavior across Astro and Vite apps

#### Rollback Strategy

If issues arise post-deployment:

1. **Quick Rollback:** Keep previous Vite-only version tagged in Git; if Astro breaks, revert to old tag and deploy
2. **Feature Flag:** Use DNS to toggle between Astro (new) and old URL; if critical issues, switch traffic back to old deployment
3. **Blue-Green Deployment:** Deploy Astro alongside old app; switch ingress rule once verified
4. **Gradual Rollout:** Deploy Astro to 10% of traffic first (via canary ingress), monitor errors, increase to 100% after validation

#### Monitoring & Observability

- **Logs:** Capture Astro build logs in CI/CD; monitor nginx access/error logs in production
- **Metrics:** Track build time, bundle size, page load time (via Lighthouse); alert if regression
- **Errors:** Monitor browser console errors via error tracking service (Sentry, LogRocket)
- **Crawlability:** Setup Google Search Console for indexing status; alert on crawl errors

---

## Final Notes

This spec represents a **zero-assumptions, implementation-ready** migration plan. Each task is discrete, ordered logically (no parallelization required), and includes specific files, actions, and acceptance criteria. A fresh developer can follow this spec sequentially without reading conversation history or making guesses about architecture.

**Key Success Metrics:**
- ✅ Landing page, blog posts, portfolio items are SEO-crawlable (100% of pages pass Google Rich Results Test)
- ✅ All Vite app features continue working unchanged (terminal, kanban, GenAI tools)
- ✅ Deployment to Kubernetes succeeds with both Astro (static) and Vite (SPA) services running
- ✅ Build time baseline established (Astro + Vite combined build time should be < 5 min)
- ✅ No 404s, broken links, or console errors on public pages
