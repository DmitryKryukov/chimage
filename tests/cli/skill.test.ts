import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { fixture, sandbox } from './support';

const prepare = fileURLToPath(new URL('../../skills/chimage-cover/scripts/prepare.mjs', import.meta.url));

test('навык сохраняет исходные ссылки, проверенный JSON и оба масштаба в новой папке', async t => {
  const { cwd, run } = sandbox(t);
  const cover = JSON.parse(readFileSync(fixture('plaintext'), 'utf8'));
  const changelog = [
    '# Wasabi DS · iOS',
    'Появились размеры `S` и `XS`. [IOS-42](https://tracker.example/issue/IOS-42?view=Short#note)',
    'В карточках можно скрыть изображение. [IOS-43](https://tracker.example/issue/IOS-43)',
  ];
  const previous = join(cwd, 'Some Release');
  mkdirSync(previous);
  writeFileSync(join(previous, 'cover.png'), 'original');
  const result = spawnSync(process.execPath, [prepare, 'Some Release'], {
    cwd, input: JSON.stringify({ cover, changelog }), encoding: 'utf8', timeout: 90_000,
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(previous, 'cover.png'), 'utf8'), 'original');

  const dir = previous + '-2';
  assert.deepEqual(readdirSync(dir).sort(), ['CHANGELOG.md', 'cover.json', 'cover.png', 'cover@2x.png']);
  assert.equal(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8'), changelog.join('\n\n') + '\n');
  const json = join(dir, 'cover.json');
  assert.deepEqual(JSON.parse(readFileSync(json, 'utf8')), cover);
  run(['validate', json, '--strict']);
  const normal = await sharp(join(dir, 'cover.png')).metadata();
  const retina = await sharp(join(dir, 'cover@2x.png')).metadata();
  assert.equal(normal.width, 1600);
  assert.equal(retina.width, normal.width * 2);
  assert.equal(retina.height, normal.height * 2);
});
