import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// While developing, run anshpath-api on this machine; on the server nginx does the same job.
const proxy = { '/api': 'http://127.0.0.1:4600' };

/** The website of the customer app: the same screens as on the phone, drawn by react-native-web. */
export default defineConfig(({ mode }) => ({
  root: here('.'),
  plugins: [react()],
  resolve: {
    alias: [{ find: /^react-native$/, replacement: here('./react-native.ts') }],
    // A file.web.tsx next to file.tsx is used here, and file.tsx on the phone.
    extensions: ['.web.tsx', '.web.ts', '.web.js', '.mjs', '.js', '.ts', '.tsx', '.json'],
  },
  define: { global: 'globalThis', __DEV__: JSON.stringify(mode !== 'production') },
  build: { outDir: here('../dist-web'), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { port: 5186, proxy, fs: { allow: [here('..'), here('../../anshpath-panels/ui')] } },
  preview: { port: 5186, proxy },
}));
