/**
 * Shared IndexedDB-backed storage adapter for Zustand persist middleware.
 * All split stores reuse this adapter with their own storage key.
 */
import { StateStorage } from 'zustand/middleware';
import { get, set, del, delMany, keys, clear } from 'idb-keyval';

export const idbStorage: StateStorage = {
    getItem: async (name: string): Promise<string | null> => {
        return (await get(name)) || null;
    },
    setItem: async (name: string, value: string): Promise<void> => {
        await set(name, value);
    },
    removeItem: async (name: string): Promise<void> => {
        await del(name);
    },
};

/**
 * Clear specific IndexedDB keys (supports prefix matching for keys ending with '_').
 * When no keys are supplied, clears all idb-keyval entries.
 */
export async function resetIdbKeys(targetKeys?: string[]): Promise<void> {
    if (!targetKeys || targetKeys.length === 0) {
        await clear();
        return;
    }

    const allKeys = await keys();
    const toDelete = allKeys.filter((k) => {
        if (typeof k !== 'string') return false;
        return targetKeys.some((target) =>
            target.endsWith('_') ? k.startsWith(target) : k === target
        );
    });

    if (toDelete.length > 0) {
        await delMany(toDelete);
    }
}

// Dev-only HMR & manual reset hooks (completely stripped in production builds)
if (import.meta.hot && typeof window !== 'undefined') {
    const devWindow = window as typeof window & {
        __resetCogitoIDB?: (targetKeys?: string[]) => Promise<void>;
    };

    devWindow.__resetCogitoIDB = async (targetKeys?: string[]) => {
        await resetIdbKeys(targetKeys);
        window.location.reload();
    };

    // Support one-click reset via ?reset_idb=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset_idb') === '1') {
        params.delete('reset_idb');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        void resetIdbKeys().finally(() => {
            window.location.replace(nextUrl);
        });
    }

    import.meta.hot.on('cogito:reset-idb', (payload: { keys?: string[]; file?: string }) => {
        console.info(`[Cogito HMR] Resetting IndexedDB (${payload.file ?? 'store changed'}):`, payload.keys ?? 'ALL');
        void resetIdbKeys(payload.keys).finally(() => {
            window.location.reload();
        });
    });
}
