import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const prepare = fileURLToPath(new URL('../skills/chimage-cover/scripts/prepare.mjs', import.meta.url));
const fixture = type => JSON.parse(readFileSync(new URL(`cli/fixtures/${type}.json`, import.meta.url), 'utf8'));

function run(cwd, draft, output = '-') {
  const input = typeof draft === 'string' ? draft : JSON.stringify(draft);
  const result = spawnSync(process.execPath, [prepare, output], { cwd, input, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'chimage-cover-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

test('навык возвращает один JSON для каждого шаблона и сохраняет платформу', t => {
  const cwd = workspace(t);
  for (const [type, platform] of [['tagline', 'android'], ['list', 'ios'], ['plaintext', 'web']]) {
    const draft = { ...fixture(type), image: { mode: 'placeholder', platform } };
    const { status, stdout, stderr } = run(cwd, draft);
    assert.equal(status, 0, stderr);
    assert.deepEqual(JSON.parse(stdout), { ...draft, image: { ...draft.image, src: null } });
  }
});

test('навык встраивает изображение без потери данных и не заменяет существующий файл', async t => {
  const cwd = workspace(t);
  const bytes = await sharp({ create: { width: 4, height: 5, channels: 3, background: 'green' } }).png().toBuffer();
  writeFileSync(join(cwd, 'my art.png'), bytes);
  const draft = { ...fixture('list'), image: { mode: 'upload', platform: 'web', file: 'my art.png' } };
  const output = 'out/cover.json';
  const first = run(cwd, draft, output);
  assert.equal(first.status, 0, first.stderr);
  assert.notEqual(run(cwd, fixture('tagline'), output).status, 0);
  const saved = JSON.parse(readFileSync(join(cwd, output), 'utf8'));
  assert.deepEqual(saved.image, { mode: 'upload', platform: 'web', src: `data:image/png;base64,${bytes.toString('base64')}` });
});

test('ошибочный черновик не попадает ни в файл, ни в stdout', t => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'bad.png'), 'invalid');
  const valid = fixture('tagline');
  for (const draft of [
    '{', { ...valid, prompt: 'extra' }, { ...valid, image: { mode: 'placeholder' } },
    { ...valid, image: { mode: 'upload', file: 'bad.png' } },
    { ...valid, image: { mode: 'upload', src: 'data:image/png;base64,…' } },
    { ...valid, list: { items: [] } }, { ...valid, tagline: { items: [] } },
    { ...valid, tagline: { items: [{ title: 'Core:', text: '  ' }] } },
  ]) {
    const result = run(cwd, draft, 'cover.json');
    assert.equal(result.status, 1, result.stderr);
    assert.equal(result.stdout, '');
    assert.equal(existsSync(join(cwd, 'cover.json')), false);
  }
});

test('пустой чейнджлог не создаёт папку, ошибочная обложка не попадает в выпуск', t => {
  const cwd = workspace(t);
  const cover = fixture('tagline');
  for (const changelog of [undefined, '  ', [], [null]]) {
    assert.equal(run(cwd, { cover, changelog }, 'release').status, 1);
  }
  assert.deepEqual(readdirSync(cwd), []);
  const result = run(cwd, { cover: { ...cover, prompt: 'extra' }, changelog: '# Release' }, 'release');
  assert.equal(result.status, 1);
  assert.deepEqual(readdirSync(join(cwd, 'release')), ['CHANGELOG.md']);
});

test('без CLI сохраняется Markdown со ссылками, без непроверенного JSON и PNG', t => {
  const cwd = workspace(t);
  const isolated = join(cwd, 'skills', 'chimage-cover', 'scripts');
  mkdirSync(isolated, { recursive: true });
  const script = join(isolated, 'prepare.mjs');
  copyFileSync(prepare, script);
  const changelog = '# iOS · UIKit\n\n[IOS-42](https://tracker.example/issue/IOS-42?view=Short#note)';
  const result = spawnSync(process.execPath, [script, 'release'], {
    cwd, env: { ...process.env, PATH: '' }, encoding: 'utf8',
    input: JSON.stringify({ cover: fixture('list'), changelog }),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /chimage.*ENOENT/);
  assert.deepEqual(readdirSync(join(cwd, 'release')), ['CHANGELOG.md']);
  assert.equal(readFileSync(join(cwd, 'release', 'CHANGELOG.md'), 'utf8'), changelog + '\n');
});
