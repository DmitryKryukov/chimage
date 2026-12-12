import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { json } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';

// Встроенный data URL работает и в редакторе, и в CLI после переноса JSON.
async function embedFile(image) {
  if (image.mode !== 'upload' || 'src' in image) {
    throw new Error('Для image.file нужен режим upload без поля src');
  }
  const formats = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp' };
  const format = formats[extname(image.file).toLowerCase()];
  if (!format) throw new Error('Укажите файл PNG, JPEG или WebP');
  const bytes = await readFile(image.file);
  image.src = `data:image/${format};base64,${bytes.toString('base64')}`;
  delete image.file;
}

// Строгий режим CLI допускает пустой текст и неактивные секции редактора.
function checkContent({ type, title, image, ...sections }) {
  if (Object.keys(sections).length !== 1) {
    throw new Error(`Оставьте только текстовую секцию ${type}`);
  }
  if (!title.trim()) throw new Error('Нужен заголовок обложки');
  const rows = type === 'plaintext' ? [sections.plaintext] : sections[type].items;
  if (!rows.length || rows.some(row => !row.text.trim())) {
    throw new Error('Нужен хотя бы один пункт с текстом. Удалите пустые строки');
  }
  if (image.mode === 'upload' && !image.src) {
    throw new Error('Для upload укажите свой файл или полный data URL');
  }
}

function chimage(args, input) {
  const bin = fileURLToPath(new URL('../../../bin/chimage', import.meta.url));
  const local = existsSync(bin);
  const run = spawnSync(local ? process.execPath : 'chimage', local ? [bin, ...args] : args, {
    input, stdio: [input ? 'pipe' : 'ignore', input ? 'ignore' : 'inherit', 'inherit'],
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`Chimage не выполнил команду ${args[0]}`);
}

async function prepareCover(cover) {
  if (cover?.image?.file !== undefined) await embedFile(cover.image);
  if (cover?.image?.mode === 'placeholder') {
    if (cover.image.src != null) throw new Error('Для встроенной иллюстрации укажите src: null');
    cover.image.src = null;
  }
  const result = JSON.stringify(cover, null, 2) + '\n';

  // Проверяем именно те байты, которые получит пользователь. CLI декодирует
  // изображение и проверяет соответствие объявленному формату.
  chimage(['validate', '-', '--strict'], result);
  checkContent(cover);
  return result;
}

// CLI заменяет существующие PNG. Для каждого выпуска резервируем свою папку.
async function releaseDirectory(base) {
  await mkdir(dirname(base), { recursive: true });
  for (let i = 1; ; i++) {
    const dir = i === 1 ? base : `${base}-${i}`;
    try {
      await mkdir(dir);
      return dir;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

async function release(output, { cover, changelog }) {
  const blocks = Array.isArray(changelog) ? changelog : [changelog];
  if (!cover || !blocks.length || blocks.some(block => typeof block !== 'string' || !block.trim())) {
    throw new Error('Передайте cover и непустой changelog в виде Markdown или массива абзацев');
  }
  const dir = await releaseDirectory(resolve(output));
  const notes = join(dir, 'CHANGELOG.md');
  const file = join(dir, 'cover.json');
  // Полный текст из исходных заметок остаётся доступен и без CLI или Chromium.
  await writeFile(notes, blocks.join('\n\n').trim() + '\n', { flag: 'wx' });
  console.log(notes);
  await writeFile(file, await prepareCover(cover), { flag: 'wx' });
  console.log(file);
  chimage(['render', file, '--strict', '--scale', 'both', '-o', join(dir, 'cover.png'), '--meta']);
}

async function prepare() {
  const [output, ...rest] = process.argv.slice(2);
  if (!output || rest.length) throw new Error('node prepare.mjs <папка-релиза|файл.json|-> < черновик.json');
  const draft = await json(process.stdin);
  if (output !== '-' && !output.endsWith('.json')) return release(output, draft);

  // Явный запрос только JSON. В этом режиме браузер не требуется.
  const result = await prepareCover(draft);
  if (output === '-') return process.stdout.write(result);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, result, { flag: 'wx' });
}

prepare().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
