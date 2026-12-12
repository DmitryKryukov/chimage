import { chromium, type Page } from 'playwright';
import type { RenderOptions } from './args';
import { ensureBuild } from './build';
import { message } from './errors';
import { coverMarkup } from './markup';
import { type planOutputs, savePng } from './output';
import { serve } from './server';

type Plans = Awaited<ReturnType<typeof planOutputs>>;
const timeout = 30_000;

// page.evaluate сам по себе не ограничивает время ожидания.
async function step<T>(label: string, operation: Promise<T>) {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Превышено время ожидания (30 с)')), timeout);
      }),
    ]);
  } catch (error) {
    throw new Error(`${label} — ${message(error).replace(/^page\.evaluate: (Error: )?/, '')}`);
  } finally {
    clearTimeout(timer);
  }
}

async function renderPage(page: Page, server: Awaited<ReturnType<typeof serve>>, plans: Plans, meta: boolean) {
  let failure: string | undefined;
  // CSP в render.html ограничивает загрузку локальными ресурсами. Перехват
  // всех запросов через page.route отключал HTTP-кеш и копировал тело PNG.
  page.on('response', response => {
    if (!response.ok()) failure = `Не удалось загрузить ${new URL(response.url()).pathname} (HTTP ${response.status()})`;
  });
  page.on('pageerror', error => { failure = message(error); });
  page.on('requestfailed', request => { failure ??= `Не удалось загрузить ${new URL(request.url()).pathname}`; });
  await step('Загрузка рендера', page.goto(server.origin + '/render.html'));
  if (failure) throw new Error(failure);
  await step('Инициализация рендера', page.waitForFunction(() => window.__chimageRender?.ready));
  for (const { doc, files } of plans) {
    const { input, state } = doc;
    const max = Math.max(...files.map(file => file.scale));
    await step(`${input} → подготовка обложки`, page.evaluate(
      args => window.__chimageRender.prepare(args.markup, args.max), { markup: coverMarkup(state), max },
    ));
    if (failure) throw new Error(failure);
    for (const { scale, path } of files) {
      const png = await step(`${input} → экспорт ${scale}×`, server.receivePng(endpoint => page.evaluate(
        args => window.__chimageRender.render(args.scale, args.endpoint), { scale, endpoint },
      )));
      if (failure) throw new Error(failure);
      const dimensions = await savePng(path, png);
      console.log(meta ? JSON.stringify({ input, output: path, type: state.type, scale, ...dimensions }) : path);
    }
  }
}

export async function render(plans: Plans, options: RenderOptions) {
  ensureBuild(options.build);
  const browser = await chromium.launch({ executablePath: options.chrome, headless: true, timeout })
    .catch(error => {
      if (options.chrome) throw new Error('Не удалось запустить браузер. Проверьте путь и права на запуск --chrome');
      const detail = message(error);
      if (detail.includes("Executable doesn't exist")) {
        throw new Error('Chromium не найден. Выполните npx playwright install chromium');
      }
      throw new Error('Не удалось запустить Chromium. Проверьте права на запуск и системные зависимости Playwright');
    });
  try {
    const server = await serve();
    try {
      const page = await browser.newPage({
        viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1,
        reducedMotion: 'reduce', serviceWorkers: 'block', locale: 'ru-RU',
      });
      await renderPage(page, server, plans, options.meta);
    } finally {
      server.close();
    }
  } finally {
    await browser.close();
  }
}
