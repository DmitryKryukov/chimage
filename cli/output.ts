import { randomUUID } from 'node:crypto';
import { mkdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { coverFileName } from '../src/utils/coverFileName';
import type { RenderOptions } from './args';
import { ioError } from './errors';
import type { Document } from './input';

async function existing(path: string) {
  try {
    return await stat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw ioError('Не удалось проверить путь', path, error);
  }
}

export async function planOutputs(documents: Document[], { date, output, scales }: RenderOptions) {
  const destination = output ? await existing(output) : undefined;
  const explicit = output && !destination?.isDirectory() && /\.png$/i.test(output) ? output : null;
  if (explicit && documents.length !== 1) throw new Error('Для нескольких входов -o должен указывать каталог');
  if (destination && !destination.isDirectory() && !explicit) throw new Error('Укажите имя с расширением .png или каталог');
  const sources = documents.flatMap(doc => [doc.input, doc.imageFile].filter((p): p is string => !!p && p !== '-'));
  const originals = await Promise.all(sources.map(path => stat(path)));
  const counts = new Map<string, number>();
  const plans = [];
  for (const doc of documents) {
    const name = coverFileName(doc.state.type, date);
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    const base = explicit ?? join(output ?? '.', name);
    const suffix = count > 1 ? `-${count}` : '';
    const files = [];
    for (const scale of scales) {
      const retina = scale === 2 && (!explicit || scales.length > 1) ? '@2x' : '';
      const path = base.slice(0, -4) + suffix + retina + base.slice(-4);
      const target = await existing(path);
      if (target && originals.some(s => s.dev === target.dev && s.ino === target.ino)) {
        throw new Error(`Нельзя перезаписать исходный файл «${path}»`);
      }
      if (target && !target.isFile()) throw new Error(`Ожидался файл PNG «${path}»`);
      files.push({ scale, path });
    }
    plans.push({ doc, files });
  }
  return plans;
}

export async function savePng(path: string, png: Buffer) {
  if (png.length < 33 || png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      png.toString('latin1', 12, 16) !== 'IHDR' || png.toString('latin1', png.length - 8, png.length - 4) !== 'IEND') {
    throw new Error('Браузер вернул некорректный PNG');
  }
  const directory = dirname(path);
  const tmp = join(directory, `.chimage-${randomUUID()}.tmp`);
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(tmp, png, { flag: 'wx' });
    await rename(tmp, path);
  } catch (error) {
    await unlink(tmp).catch(() => {});
    throw ioError('Не удалось записать PNG', path, error);
  }
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}
