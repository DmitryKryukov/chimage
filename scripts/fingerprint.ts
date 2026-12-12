import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const stamp = '.chimage-build';

// Одна и та же проверка в Vite и CLI. Не зависит от mtime после checkout в CI.
export function fingerprint(root: string) {
  const digest = createHash('sha256');
  function add(relative: string) {
    const file = join(root, relative);
    if (statSync(file).isDirectory()) {
      for (const name of readdirSync(file).sort()) {
        if (name !== '.DS_Store') add(join(relative, name));
      }
    } else {
      digest.update(relative).update('\0').update(readFileSync(file)).update('\0');
    }
  }
  ['src', 'public', 'index.html', 'render.html', 'tsconfig.json', 'vite.config.ts',
    'scripts/fingerprint.ts', 'package.json', 'package-lock.json'].forEach(add);
  return digest.digest('hex');
}
