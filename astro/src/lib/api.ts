/**
 * Astro build-time API utilities.
 * Uses native fetch (no localStorage, no browser globals).
 * Falls back gracefully when the API is unavailable during build.
 */

const API_BASE =
  import.meta.env.PUBLIC_API_BASE_URL ?? 'https://cogito.wyvernp.id.vn/api/v1';

export interface PaginationMeta {
  pageIndex: number;
  pageSize: number;
  totalRows: number;
}

export interface ApiListResponse<T> {
  success: boolean;
  status: number;
  message: string;
  pagination: PaginationMeta;
  rows: T[];
}

export interface ApiResponse<T> {
  success: boolean;
  status: number;
  message: string;
  data: T;
}

// ── Blog ──────────────────────────────────────────────────────────────────────

export interface BlogDto {
  id: number;
  title: string;
  description: string;
  content?: string;
  contentType?: string;
  status?: string;
  thumbnailUrl?: string;
  published?: boolean;
  uuid: string;
  viewCount?: number;
  author?: { id: number; username: string; fullName?: string };
  serie?: { id: string; title: string };
  category?: { id: string; name: string };
  tags?: { id: string; name: string }[];
  createdDate?: string;
}

export async function getBlogPosts(
  pageSize = 50
): Promise<BlogDto[]> {
  try {
    const res = await fetch(
      `${API_BASE}/blog?pageIndex=0&pageSize=${pageSize}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new Error(`Blog API ${res.status}`);
    const json: ApiListResponse<BlogDto> = await res.json();
    return json.rows ?? [];
  } catch (e) {
    console.warn('[Astro API] getBlogPosts failed, using empty list:', e);
    return [];
  }
}

export async function getBlogPostByUuid(uuid: string): Promise<BlogDto | null> {
  try {
    const res = await fetch(`${API_BASE}/blog/${uuid}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Blog API ${res.status}`);
    const json: ApiResponse<BlogDto> = await res.json();
    return json.data ?? null;
  } catch (e) {
    console.warn('[Astro API] getBlogPostByUuid failed:', e);
    return null;
  }
}

// ── Projects ──────────────────────────────────────────────────────────────────

export interface ProjectDto {
  id: number;
  name: string;
  description?: string;
  type?: string;
  thumbnailUrl?: string;
  demoUrl?: string;
  detail?: string;
  createdDate?: string;
}

export async function getProjects(
  pageSize = 50
): Promise<ProjectDto[]> {
  try {
    const res = await fetch(
      `${API_BASE}/project?pageIndex=0&pageSize=${pageSize}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new Error(`Project API ${res.status}`);
    const json: ApiListResponse<ProjectDto> = await res.json();
    return json.rows ?? [];
  } catch (e) {
    console.warn('[Astro API] getProjects failed, using empty list:', e);
    return [];
  }
}

export async function getProjectById(id: number): Promise<ProjectDto | null> {
  try {
    const res = await fetch(`${API_BASE}/project/${id}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Project API ${res.status}`);
    const json: ApiResponse<ProjectDto> = await res.json();
    return json.data ?? null;
  } catch (e) {
    console.warn('[Astro API] getProjectById failed:', e);
    return null;
  }
}

// ── Slug helpers ──────────────────────────────────────────────────────────────

export function projectToSlug(project: ProjectDto): string {
  return `${project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${project.id}`;
}

export function slugToProjectId(slug: string): number {
  const parts = slug.split('-');
  return parseInt(parts[parts.length - 1] ?? '0', 10);
}
