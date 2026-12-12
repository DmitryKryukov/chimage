import { parseArgs } from 'node:util';
import { todayISODate } from '../src/utils/date';
import type { CoverType } from '../src/types/cover';

export const help = `chimage — обложки чейнджлогов Wasabi из JSON

  chimage init [--type list|plaintext|tagline] > cover.json
  chimage validate <файл...|-> [--strict]
  chimage render <файл...|-> [параметры]
  chimage --help | --version

Вместо файла можно передать один JSON через stdin, указав -.
  --strict              Проверять полноту полей и неизвестные ключи

Параметры render
  -o, --output <путь>   Имя PNG или каталог (для пакета только каталог)
  --scale 1|2|both      Масштаб, по умолчанию 1
  --date YYYY-MM-DD     Дата для автоматических имён
  --meta                Вывести размеры и пути в JSON Lines
  --no-typograf         Сохранить исходную типографику
  --chrome <путь>       Исполняемый файл Chromium
  --build | --no-build  Пересобрать редактор или требовать актуальный dist/

Примеры
  chimage render cover.json -o release.png --scale both
  chimage render ios.json web.json -o out/ --strict --meta
  chimage render - -o release.png < cover.json

Коды выхода: 0 — успех, 1 — неверные данные, 2 — аргументы, файлы или экспорт.`;

const options = {
  type: { type: 'string' },
  strict: { type: 'boolean' },
  output: { type: 'string', short: 'o' },
  scale: { type: 'string' },
  date: { type: 'string' },
  meta: { type: 'boolean' },
  'no-typograf': { type: 'boolean' },
  chrome: { type: 'string' },
  build: { type: 'boolean' },
  'no-build': { type: 'boolean' },
} as const;

function flags(args: string[]) {
  try {
    return parseArgs({ args, options, allowPositionals: true });
  } catch (error) {
    const flag = (error as Error).message.match(/'(-[^']+)'/)?.[1];
    throw new Error(`Некорректный параметр ${flag ?? ''}. Проверьте имя и значение в chimage --help`);
  }
}

export function parseCommand(argv: string[]) {
  const [command, ...args] = argv;
  if (!['init', 'validate', 'render'].includes(command)) throw new Error('Неизвестная команда. См. chimage --help');
  const { positionals: inputs, values } = flags(args);
  for (const [key, value] of Object.entries(values)) {
    const allowed = command === 'init' ? key === 'type' : command === 'validate' ? key === 'strict' : key !== 'type';
    if (!allowed || value === '') throw new Error(`Проверьте параметр --${key} для команды ${command}`);
  }
  if (command === 'init') {
    if (inputs.length) throw new Error('init печатает JSON в stdout и не принимает имён файлов');
    if (values.type && !['list', 'plaintext', 'tagline'].includes(values.type)) {
      throw new Error('--type ожидает list, plaintext или tagline');
    }
    return { command, type: (values.type ?? 'list') as CoverType } as const;
  }
  if (!inputs.length) throw new Error('Укажите файл JSON или - для чтения из stdin');
  if (inputs.length > 1 && inputs.includes('-')) throw new Error('stdin нельзя совмещать с другими входами');
  const strict = !!values.strict;
  if (command === 'validate') return { command, inputs, strict } as const;
  if (values.build && values['no-build']) throw new Error('--build и --no-build несовместимы');
  const date = values.date ?? todayISODate();
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    throw new Error('--date ожидает существующую календарную дату YYYY-MM-DD');
  }
  const scale = values.scale ?? '1';
  if (!['1', '2', 'both'].includes(scale)) throw new Error('--scale ожидает 1, 2 или both');
  return {
    command: 'render', inputs, strict, date,
    scales: scale === 'both' ? [1, 2] : [Number(scale)],
    output: values.output, chrome: values.chrome, meta: !!values.meta,
    typograf: !values['no-typograf'],
    build: values.build ? 'force' : values['no-build'] ? 'skip' : 'auto',
  } as const;
}

export type RenderOptions = Extract<ReturnType<typeof parseCommand>, { command: 'render' }>;
