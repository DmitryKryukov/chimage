import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprint, stamp } from '../scripts/fingerprint';
import type { RenderOptions } from './args';

const root = fileURLToPath(new URL('../', import.meta.url));
export const dist = join(root, 'dist');

export function ensureBuild(mode: RenderOptions['build']) {
  const marker = join(dist, stamp);
  const current = () => existsSync(join(dist, 'render.html')) && existsSync(marker) &&
    readFileSync(marker, 'utf8') === fingerprint(root);
  if (mode !== 'force' && current()) return;
  if (mode === 'skip') throw new Error('Сборка dist/ отсутствует или устарела. Запустите npm run build');
  console.error('Собираю редактор…');
  // Не очищаем dist/ при автоматической сборке. В нём могут быть файлы пользователя.
  const result = spawnSync('npm', ['run', 'build', '--', '--emptyOutDir=false'], {
    cwd: root, stdio: ['ignore', 2, 2],
  });
  if (result.status !== 0 || !current()) throw new Error('Не удалось собрать редактор. Проверьте npm run build');
}
