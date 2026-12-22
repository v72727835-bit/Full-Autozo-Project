import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// While developing, run anshpath-api on this machine; on the server nginx does the same job.
const proxy = { '/api': 'http://127.0.0.1:4600' };

export default defineConfig({
  plugins: [react()],
  // The shared look lives next to the panels, in anshpath-panels/ui.
  server: { proxy, fs: { allow: ['.', '../anshpath-panels/ui'] } },
  preview: { proxy },
});
