import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { before } from 'node:test';
import { chromium, type Browser } from 'playwright';
import sharp from 'sharp';
import { ensureBuild } from '../../cli/build';
import { readDocument } from '../../cli/input';
import { coverMarkup } from '../../cli/markup';
import { serve } from '../../cli/server';
import { fixture, sandbox } from './support';

before(() => ensureBuild('auto'));

async function pixels(path: string) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, hash: createHash('sha256').update(data).digest('hex') };
}

// Независимая контрольная точка — обычная страница редактора и её кнопка скачивания.
async function editorExport(browser: Browser, origin: string, file: string, scale: number) {
  const page = await browser.newPage({ reducedMotion: 'reduce', locale: 'ru-RU' });
  try {
    const { state } = await readDocument(file, true, true);
    await page.addInitScript(({ cover, scale }) => {
      localStorage.setItem('chimage-editor-cover-v1', JSON.stringify(cover));
      localStorage.setItem('chimage-editor-export-scale', String(scale));
    }, { cover: state, scale });
    await page.goto(origin + '/index.html');
    await page.locator('.cover').waitFor();
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('.cover img'), img => img.decode()));
      await document.fonts.ready;
    });
    const download = page.waitForEvent('download', { timeout: 15_000 });
    await page.getByRole('button', { name: 'Скачать PNG', exact: true }).click();
    return await pixels(await (await download).path());
  } finally {
    await page.close();
  }
}

test('пакет с повторами, оба масштаба и попиксельное сравнение с экспортом редактора', async t => {
  const { run, cwd } = sandbox(t);
  const files = ['list', 'plaintext', 'tagline', 'list'].map(fixture);
  const result = run(['render', ...files, '--no-build', '--scale', 'both', '--strict', '--meta',
    '--date', '2026-12-12', '-o', 'out/']);
  assert.equal(result.stderr, '');
  const meta = result.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(meta.length, 8);
  const outputs: Awaited<ReturnType<typeof pixels>>[] = [];
  for (const [i, item] of meta.entries()) {
    const index = Math.floor(i / 2);
    const scale = i % 2 + 1;
    const name = ['bullets', 'plaintext', 'tagline', 'bullets'][index];
    const path = `out/changelog-${name}-2026-12-12${index === 3 ? '-2' : ''}${scale === 2 ? '@2x' : ''}.png`;
    const png = await pixels(join(cwd, path));
    assert.equal(png.width, scale * 1600);
    assert.ok(index === 1 ? png.height > 640 * scale : png.height === 640 * scale);
    if (scale === 2) assert.equal(png.height, outputs[i - 1].height * 2);
    assert.deepEqual(item, { input: files[index], output: path, type: name === 'bullets' ? 'list' : name,
      scale, width: png.width, height: png.height });
    outputs.push(png);
  }
  assert.deepEqual(outputs[0], outputs[6]);
  assert.deepEqual(outputs[1], outputs[7]);
  writeFileSync(join(cwd, 'one.png'), 'previous');
  const single = run(['render', files[0], '-o', 'one.png', '--no-build']);
  assert.equal(single.stdout, 'one.png\n');
  assert.deepEqual(await pixels(join(cwd, 'one.png')), outputs[0]);

  const server = await serve();
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const i of [0, 1, 2]) {
    for (const scale of [1, 2]) {
      const editor = await editorExport(browser, server.origin, files[i], scale);
      assert.deepEqual(outputs[i * 2 + scale - 1], editor, `${files[i]} ${scale}×`);
    }
  }
});

test('изображение из stdin, --no-typograf и автоматическое имя 2×', async t => {
  const { run, cwd } = sandbox(t);
  const texture = await sharp({ create: { width: 120, height: 120, channels: 3, background: 'orange' } }).png().toBuffer();
  writeFileSync(join(cwd, 'image.png'), texture);
  const doc = { type: 'list', title: '"Привет" - тест...', list: { items: [] }, image: { mode: 'upload', file: 'image.png' } };
  const args = ['render', '-', '--strict', '--no-build'];
  run([...args, '-o', 'image.png'], JSON.stringify(doc), 2);
  assert.deepEqual(readFileSync(join(cwd, 'image.png')), texture);
  run([...args, '--no-typograf', '-o', 'unformatted.png'], JSON.stringify(doc));
  run([...args, '-o', 'formatted.png', '--scale', 'both'], JSON.stringify(doc));
  const inline = { ...doc, image: { mode: 'upload', src: `data:image/png;base64,${texture.toString('base64')}` } };
  const { stdout } = run([...args, '--date', '2026-12-01', '--scale', '2'], JSON.stringify(inline));
  assert.equal(stdout, 'changelog-bullets-2026-12-01@2x.png\n');
  assert.deepEqual(await pixels(join(cwd, stdout.trim())), await pixels(join(cwd, 'formatted@2x.png')));
  assert.notEqual((await pixels(join(cwd, 'unformatted.png'))).hash, (await pixels(join(cwd, 'formatted.png'))).hash);
});

test('превышение предела на 2× сохраняет прежнюю 1× и не оставляет частичный результат', t => {
  const { run, cwd } = sandbox(t);
  const doc = JSON.parse(readFileSync(fixture('plaintext'), 'utf8'));
  doc.plaintext.text = Array(215).fill('Строка').join('\n');
  writeFileSync(join(cwd, 'previous.png'), 'previous');
  const { stdout, stderr } = run(['render', '-', '--no-build', '-o', 'previous.png', '--scale', 'both'],
    JSON.stringify(doc), 2);
  assert.match(stderr, /16384.*--scale 1/);
  assert.equal(stdout, '');
  assert.equal(readFileSync(join(cwd, 'previous.png'), 'utf8'), 'previous');
  assert.ok(!existsSync(join(cwd, 'previous@2x.png')));
});

test('страница рендера не сохраняет черновики и отклоняет недоступный шрифт', async t => {
  const server = await serve();
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const { state } = await readDocument(fixture('list'), true, true);
  for (const block of [false, true]) {
    const page = await browser.newPage();
    if (block) await page.route('**/*.woff2', route => route.abort());
    await page.goto(server.origin + '/render.html');
    const set = page.evaluate(value => window.__chimageRender.prepare(value, 1), coverMarkup(state));
    if (block) await assert.rejects(set, /шрифт Google Sans/);
    else await set;
    assert.deepEqual(await page.evaluate(async () => [localStorage.length, (await indexedDB.databases()).length]), [0, 0]);
    await page.close();
  }
});

test('статический рендер не загружает интерфейс и готовит один SVG на оба масштаба', async t => {
  const server = await serve();
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const urls: string[] = [];
  page.on('request', request => urls.push(request.url()));
  await page.goto(server.origin + '/render.html');
  await page.evaluate(() => {
    const serialize = XMLSerializer.prototype.serializeToString;
    let snapshots = 0;
    XMLSerializer.prototype.serializeToString = function (node) {
      if (node instanceof SVGSVGElement && node.querySelector('foreignObject')) {
        document.documentElement.dataset.snapshots = String(++snapshots);
      }
      return serialize.call(this, node);
    };
  });

  const { state } = await readDocument(fixture('list'), true, true);
  for (const type of ['list', 'plaintext', 'tagline'] as const) {
    const markup = coverMarkup({ ...state, type, title: 'A <img src="test"> & B' });
    assert.match(markup, /A &lt;img src=&quot;test&quot;&gt; &amp; B/);
    assert.doesNotMatch(markup, /contenteditable|<input|<canvas|<button|holo-(foil|glare)|data-field/i);
    await page.evaluate(value => window.__chimageRender.prepare(value, 2), markup);
    for (const scale of [1, 2]) {
      const png = await server.receivePng(endpoint => page.evaluate(
        args => window.__chimageRender.render(args.scale, args.endpoint), { scale, endpoint },
      ));
      assert.equal((await sharp(png).metadata()).width, 1600 * scale);
    }
  }
  const stats = await page.evaluate(() => ({
    snapshots: document.documentElement.dataset.snapshots,
    elements: document.querySelectorAll('#root *').length,
    css: Array.from(document.styleSheets, sheet => Array.from(sheet.cssRules, rule => rule.cssText).join('')).join(''),
  }));
  assert.equal(stats.snapshots, '3');
  assert.equal(stats.elements, 0);
  assert.doesNotMatch(stats.css, /@keyframes|blur\(|:hover|holo-foil|--tilt-x|\.sidebar/);
  assert.ok(urls.every(url => new URL(url).origin === server.origin));
  assert.doesNotMatch(urls.join('\n'), /holo-engraving-mask|\/assets\/(index|JsonEditor)-/);
});

test('пустые строки, переносы и специальные символы сохраняют вид экспорта редактора', async t => {
  const { cwd, run } = sandbox(t);
  const docs = [
    { type: 'list', list: { items: [{ prefix: '', text: ' ' }, { prefix: 'Core:', text: '' }] } },
    { type: 'plaintext', plaintext: { subheaderEnabled: true, subheader: '', text: 'A\nB\n\n  \n\nC\n' } },
    { type: 'tagline', tagline: { items: [{ title: '', text: '<div> & "текст"' }, { title: '', text: '' }] } },
  ];
  const files = docs.map(doc => {
    const path = join(cwd, doc.type + '.json');
    writeFileSync(path, JSON.stringify({ ...doc, title: '', image: { mode: 'upload', src: null } }));
    return path;
  });
  const { stdout } = run(['render', ...files, '--strict', '--no-build', '-o', 'out/']);
  const paths = stdout.trim().split('\n');
  const server = await serve();
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const [i, file] of files.entries()) {
    assert.deepEqual(await pixels(join(cwd, paths[i])), await editorExport(browser, server.origin, file, 1), file);
  }
});
