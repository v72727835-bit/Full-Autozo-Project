import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The shared look lives next to the panels, in anshpath-panels/ui.
  server: { fs: { allow: ['.', '../anshpath-panels/ui'] } },
});
