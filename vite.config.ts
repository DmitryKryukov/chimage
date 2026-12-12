import { cpSync, existsSync } from 'node:fs';
import { basename } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fingerprint, stamp } from './scripts/fingerprint';

export default defineConfig({
  // Прототип публикуется в подпапку proto.wb.ru, поэтому ссылки на ассеты
  // должны быть относительными, а не от корня домена.
  base: './',
  plugins: [react(), {
    name: 'chimage-build',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'asset', fileName: stamp, source: fingerprint(process.cwd()) });
    },
    writeBundle({ dir }) {
      if (!dir) return;
      // PNG с одноимённым WebP храним в public как исходники. Отдельные
      // PNG (иконка и шум) нужны редактору и попадают в сборку.
      cpSync('public', dir, {
        recursive: true,
        filter: file => basename(file) !== '.DS_Store' &&
          !(file.endsWith('.png') && existsSync(file.slice(0, -4) + '.webp')),
      });
    },
  }],
  build: {
    copyPublicDir: false,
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
