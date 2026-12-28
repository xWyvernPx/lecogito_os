import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Map dev-watched config/store files to the IndexedDB keys (exact or prefix) they persist.
// On edit, Vite notifies the browser so stale persisted state is cleared and reloaded cleanly.
const IDB_STORE_KEY_RULES: Array<{ match: string; keys: string[] }> = [
  { match: 'config/desktop.ts', keys: ['designeros-desktop', 'designeros-windows'] },
  { match: 'config/apps.ts', keys: ['designeros-windows'] },
  { match: 'features/os/stores/desktop-store.ts', keys: ['designeros-desktop'] },
  { match: 'features/os/stores/filesystem-store.ts', keys: ['designeros-filesystem'] },
  { match: 'features/os/stores/window-store.ts', keys: ['designeros-windows'] },
  { match: 'features/os/stores/system-store.ts', keys: ['designeros-system'] },
  { match: 'features/os/stores/user-store.ts', keys: ['designeros-user'] },
  { match: 'features/os/stores/cursor-store.ts', keys: ['designeros-cursor'] },
  { match: 'features/apps/blog/stores/review-store.ts', keys: ['review-store'] },
  { match: 'lib/stores/audio-store.ts', keys: ['audio-store'] },
  { match: 'features/apps/kanban/', keys: ['flow_board_data_', 'flow_sprint_'] },
];

function idbHmrResetPlugin(enabled: boolean): Plugin {
  return {
    name: 'cogito-idb-hmr-reset',
    apply: 'serve',
    handleHotUpdate({ file, server }) {
      if (!enabled) return;
      const normalized = file.replace(/\\/g, '/');
      const matchedKeys = new Set<string>();
      for (const rule of IDB_STORE_KEY_RULES) {
        if (normalized.endsWith(rule.match) || (rule.match.endsWith('/') && normalized.includes(rule.match))) {
          for (const key of rule.keys) matchedKeys.add(key);
        }
      }
      if (matchedKeys.size > 0) {
        server.ws.send({
          type: 'custom',
          event: 'cogito:reset-idb',
          data: { keys: Array.from(matchedKeys), file: path.basename(normalized) },
        });
        // Prevent a competing partial HMR update before the browser clears IDB & reloads
        return [];
      }
    },
  };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const autoResetIdb = (process.env.VITE_AUTO_RESET_IDB ?? env.VITE_AUTO_RESET_IDB ?? 'true').toLowerCase() !== 'false';
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: true,
      },
      plugins: [react(), idbHmrResetPlugin(autoResetIdb)],
      optimizeDeps: {
        entries: ['index.html'],
        exclude: ['pdfjs-dist'],
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
          '@components': path.resolve(__dirname, 'components'),
          '@services': path.resolve(__dirname, 'services'),
          '@lib': path.resolve(__dirname, 'lib'),
          '@types': path.resolve(__dirname, 'types'),
        }
      },
    };
});
