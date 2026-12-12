import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fingerprint, stamp } from './scripts/fingerprint';

export default defineConfig({
  plugins: [react(), {
    name: 'chimage-build-stamp',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'asset', fileName: stamp, source: fingerprint(process.cwd()) });
    },
  }],
  build: {
    rollupOptions: { input: ['index.html', 'render.html'] },
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern',
        loadPaths: ['src/styles'],
      },
    },
  },
});
