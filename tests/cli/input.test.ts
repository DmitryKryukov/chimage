import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { readDocument } from '../../cli/input';
import { parseCommand } from '../../cli/args';
import { InputError } from '../../cli/errors';
import { planOutputs } from '../../cli/output';
import { fixture, sandbox } from './support';

test('init каждого типа печатает только канонический JSON, validate --strict читает stdin', t => {
  const { run } = sandbox(t);
  for (const type of ['list', 'plaintext', 'tagline']) {
    const { stdout, stderr } = run(['init', '--type', type]);
    assert.equal(stderr, '');
    const doc = JSON.parse(stdout);
    assert.equal(doc.type, type);
    assert.deepEqual(Object.keys(doc), ['type', 'title', type, 'image']);
    assert.deepEqual(run(['validate', '--strict', '-'], stdout), { stdout: '', stderr: '' });
  }
});

test('неверные флаги, календарная дата, stdin и комбинации команд', () => {
  for (const args of [
    ['render'], ['init', '--type', 'unknown'], ['render', '-', 'two.json'], ['validate', '-', '--scale', '2'],
    ['render', '-', '--scale', '3'], ['render', '-', '--date', '2026-02-29'],
    ['render', '-', '--no-build', '--build'], ['init', '--meta'], ['render', '--no-such-flag'],
  ]) assert.throws(() => parseCommand(args));
  assert.doesNotThrow(() => parseCommand(['render', '-', '--date', '2024-02-29']));
});

test('подстановки, опечатки, явная пустота, миграции и типографика', async t => {
  const { cwd } = sandbox(t);
  const file = join(cwd, 'in.json');
  function read(value: unknown, strict = false, typograf = false) {
    writeFileSync(file, JSON.stringify(value));
    return readDocument(file, strict, typograf);
  }
  const typo = { type: 'list', title: '', list: { itmes: [] }, image: { mode: 'upload', src: null } };
  const partial = await read(typo);
  assert.match(partial.warnings.join(' '), /list.itmes.*list.items/);
  await assert.rejects(read(typo, true), /list.itmes/);
  const empty = await read({ ...typo, list: { items: [] } }, true);
  assert.equal(empty.state.title, '');
  assert.equal(empty.state.image.src, null);
  assert.deepEqual(empty.state.list.items, []);
  await assert.rejects(read({ ...typo, list: { items: [{ text: 'X', other: '' }] } }, true), /list.items\[0\].other.*prefix/);
  await assert.rejects(read({ list: { items: [{ text: 42 }] } }), /list.items\[0\].text/);
  const old = { type: 'tagline', tagline: { text: 'Текст...', captionPrefix: 'Core:' } };
  assert.equal((await read(old)).state.tagline.items[0].text, 'Текст...');
  assert.equal((await read(old, false, true)).state.tagline.items[0].text, 'Текст…');
  const plain = await read({ type: 'plaintext', plaintext: { paragraphs: [{ text: 'Абзац' }] } });
  assert.equal(plain.state.plaintext.paragraphs[0].text, 'Абзац');
});

test('старые пути к образцу в JSON разрешаются в WebP без PNG в сборке', async t => {
  const { cwd } = sandbox(t);
  const file = join(cwd, 'cover.json');
  const doc = JSON.parse(readFileSync(fixture('list'), 'utf8'));
  for (const prefix of ['/', './', '']) {
    doc.image.src = prefix + 'assets/meme-sample.png';
    writeFileSync(file, JSON.stringify(doc));
    assert.equal((await readDocument(file, true, false)).state.image.src, './assets/meme-sample.webp');
  }
});

test('image.file разрешается от JSON. Поддерживаются статические PNG, JPEG и WebP и полный data URL', async t => {
  const { cwd } = sandbox(t);
  mkdirSync(join(cwd, 'art'));
  const file = join(cwd, 'cover.json');
  const card = join(cwd, 'art', 'example');
  const read = (image: unknown) => {
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(fixture('list'), 'utf8')), image }));
    return readDocument(file, true, false);
  };
  for (const type of ['png', 'jpeg', 'webp'] as const) {
    const bytes = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'red' } }).toFormat(type).toBuffer();
    writeFileSync(card, bytes);
    const doc = await read({ mode: 'upload', file: 'art/example' });
    assert.equal(doc.imageFile, card);
    assert.equal(doc.state.image.src, `data:image/${type};base64,${bytes.toString('base64')}`);
    const inline = await read({ mode: 'upload', src: doc.state.image.src });
    assert.deepEqual(inline.state.image, doc.state.image);
  }
  for (const src of ['https://example.org/x.png', 'file:///a.png', 'data:image/png;base64,…',
    'data:image/png;base64,AA==', 'data:image/png;base64,###', 'data:image/svg+xml;base64,PHN2Zz4=']) {
    await assert.rejects(read({ mode: 'upload', src }), InputError);
  }
  await assert.rejects(read({ mode: 'upload', file: 'art/example', src: null }), /одновременно/);
  await assert.rejects(read({ mode: 'placeholder', platform: 'web', file: 'art/example' }), /upload/);
  writeFileSync(card, Buffer.from('89504e470d0a1a0a000000086163544c000000020000000000000000', 'hex'));
  await assert.rejects(read({ mode: 'upload', file: 'art/example' }), /APNG/);
  writeFileSync(card, Buffer.from('89504e470d0a1a0a00000000', 'hex'));
  await assert.rejects(read({ mode: 'upload', file: 'art/example' }), InputError);
});

test('весь пакет проверяется до сборки и записи, код 2 имеет приоритет, base64 не выводится', t => {
  const { run, cwd } = sandbox(t);
  writeFileSync(join(cwd, 'bad.json'), '{"image":{"src":"data:image/png;base64,SECRET"}}');
  const args = ['render', fixture('list'), 'bad.json', '-o', 'out/', '--chrome', 'unavailable'];
  const invalid = run(args, undefined, 1);
  assert.match(invalid.stderr, /bad.json.*image.src/);
  assert.doesNotMatch(invalid.stderr, /SECRET/);
  assert.equal(invalid.stdout, '');
  const failed = run([...args, 'missing.json'], undefined, 2);
  assert.match(failed.stderr, /bad.json/);
  assert.match(failed.stderr, /missing.json/);
  assert.ok(!existsSync(join(cwd, 'out')));
  assert.match(run(['validate', '-'], '{\n  "list": }', 1).stderr, /строка 2/);
});

test('выходные пути, коллизии пакета и защита исходников через символьные ссылки', async t => {
  const { cwd } = sandbox(t);
  const doc = await readDocument(fixture('list'), true, false);
  const plan = (args: string[], docs = [doc]) => {
    const options = parseCommand(['render', 'a.json', '--date', '2026-12-12', ...args]);
    assert.equal(options.command, 'render');
    return planOutputs(docs, options);
  };
  assert.equal((await plan(['--scale', '2']))[0].files[0].path, 'changelog-bullets-2026-12-12@2x.png');
  assert.equal((await plan(['-o', 'a.png', '--scale', '2']))[0].files[0].path, 'a.png');
  await assert.rejects(plan(['-o', 'a.png'], [doc, doc]), /каталог/);
  const alias = join(cwd, 'alias.png');
  symlinkSync(doc.input, alias);
  await assert.rejects(plan(['-o', alias]), /исходный файл/);
});
