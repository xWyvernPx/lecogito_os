/**
 * Local Flipbook Sandbox Store & IndexedDB Binary Asset Cache.
 *
 * Enables immediate testing of FLIPBOOK posts (including rendered PDF pages,
 * local videos, and local .glb 3D models) before/alongside backend enum updates.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { idbStorage } from '@/features/os/stores/idb-storage';
import type { BlogPost } from '../utils';
import { SAMPLE_FLIPBOOK_ID, SAMPLE_FLIPBOOK_POST } from './sample-flipbook';

// ---------------------------------------------------------------------------
// IndexedDB Binary Asset Helpers (idb://flipbook_asset_...)
// ---------------------------------------------------------------------------

export const IDB_ASSET_PREFIX = 'idb://';
const ASSET_KEY_PREFIX = 'flipbook_asset_';

// Session cache mapping idb:// keys -> active blob: object URLs
const resolvedBlobUrlCache = new Map<string, string>();

export function isLocalAssetUri(url: string | undefined): boolean {
    return Boolean(url && url.startsWith(IDB_ASSET_PREFIX));
}

/**
 * Persist a Blob or File in IndexedDB and return a stable `idb://` URI
 * that can be safely stored inside FlipbookManifest JSON.
 */
export async function saveLocalFlipbookAsset(blob: Blob): Promise<string> {
    const key = `${ASSET_KEY_PREFIX}${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
    await idbSet(key, blob);
    const uri = `${IDB_ASSET_PREFIX}${key}`;
    const objectUrl = URL.createObjectURL(blob);
    resolvedBlobUrlCache.set(uri, objectUrl);
    return uri;
}

/**
 * Resolve either a normal HTTP/data/blob URL or an `idb://` asset key
 * into a browser-usable URL.
 */
export async function resolveFlipbookAssetUrl(
    urlOrUri: string | undefined,
): Promise<string> {
    if (!urlOrUri) return '';
    if (!isLocalAssetUri(urlOrUri)) return urlOrUri;

    const cached = resolvedBlobUrlCache.get(urlOrUri);
    if (cached) return cached;

    const key = urlOrUri.slice(IDB_ASSET_PREFIX.length);
    const stored = await idbGet<Blob | undefined>(key);
    if (!stored) return '';

    const objectUrl = URL.createObjectURL(stored);
    resolvedBlobUrlCache.set(urlOrUri, objectUrl);
    return objectUrl;
}

/**
 * React hook that resolves normal URLs synchronously and `idb://` URIs asynchronously.
 */
export function useResolvedFlipbookAsset(urlOrUri: string | undefined): {
    url: string;
    isResolving: boolean;
} {
    const isIdb = isLocalAssetUri(urlOrUri);
    const cached = urlOrUri ? resolvedBlobUrlCache.get(urlOrUri) : undefined;

    const [resolved, setResolved] = useState<string>(() =>
        !urlOrUri ? '' : isIdb ? cached || '' : urlOrUri,
    );
    const [isResolving, setIsResolving] = useState<boolean>(
        () => Boolean(isIdb && !cached),
    );

    useEffect(() => {
        if (!urlOrUri) {
            setResolved('');
            setIsResolving(false);
            return;
        }
        if (!isLocalAssetUri(urlOrUri)) {
            setResolved(urlOrUri);
            setIsResolving(false);
            return;
        }
        const hit = resolvedBlobUrlCache.get(urlOrUri);
        if (hit) {
            setResolved(hit);
            setIsResolving(false);
            return;
        }

        let cancelled = false;
        setIsResolving(true);
        void resolveFlipbookAssetUrl(urlOrUri).then(url => {
            if (!cancelled) {
                setResolved(url);
                setIsResolving(false);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [urlOrUri]);

    return { url: resolved, isResolving };
}

// ---------------------------------------------------------------------------
// Zustand Store for Local Flipbook Shelf (Sample + Local Sandbox Drafts)
// ---------------------------------------------------------------------------

interface LocalFlipbookState {
    localFlipbooks: BlogPost[];
    saveLocalFlipbook: (post: BlogPost) => void;
    deleteLocalFlipbook: (id: string) => void;
    resetSampleFlipbook: () => void;
}

export const useLocalFlipbookStore = create<LocalFlipbookState>()(
    persist(
        set => ({
            localFlipbooks: [SAMPLE_FLIPBOOK_POST],

            saveLocalFlipbook: post =>
                set(state => {
                    const exists = state.localFlipbooks.some(
                        p => p.id === post.id || p.uuid === post.uuid,
                    );
                    if (exists) {
                        return {
                            localFlipbooks: state.localFlipbooks.map(p =>
                                p.id === post.id || p.uuid === post.uuid ? post : p,
                            ),
                        };
                    }
                    return {
                        localFlipbooks: [post, ...state.localFlipbooks],
                    };
                }),

            deleteLocalFlipbook: id =>
                set(state => ({
                    localFlipbooks: state.localFlipbooks.filter(p => p.id !== id),
                })),

            resetSampleFlipbook: () =>
                set(state => {
                    const withoutSample = state.localFlipbooks.filter(
                        p => p.id !== SAMPLE_FLIPBOOK_ID,
                    );
                    return {
                        localFlipbooks: [SAMPLE_FLIPBOOK_POST, ...withoutSample],
                    };
                }),
        }),
        {
            name: 'cogito-local-flipbooks',
            storage: createJSONStorage(() => idbStorage),
            merge: (persisted, current) => {
                const p = persisted as Partial<LocalFlipbookState> | undefined;
                const saved = Array.isArray(p?.localFlipbooks)
                    ? p.localFlipbooks
                    : [];
                const hasSample = saved.some(item => item.id === SAMPLE_FLIPBOOK_ID);
                return {
                    ...current,
                    localFlipbooks: hasSample
                        ? saved
                        : [...saved, SAMPLE_FLIPBOOK_POST],
                };
            },
        },
    ),
);
