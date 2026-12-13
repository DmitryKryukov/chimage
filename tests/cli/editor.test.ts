import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { after, before, type TestContext } from 'node:test';
import { chromium, webkit, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { dist, ensureBuild } from '../../cli/build';
import { fixture } from './support';

// В CI у каждого движка свой раннер. Явно выбранный браузер обязателен.
const selected = process.env.CHIMAGE_TEST_BROWSER;
if (selected && selected !== 'chromium' && selected !== 'webkit') {
  throw new Error(`Неизвестный браузер для тестов: ${selected}`);
}
const defaultEngine = selected === 'webkit' ? webkit : chromium;

let server: PreviewServer;
let url: string;

before(async () => {
  ensureBuild('auto');
  // Отдаём готовый dist из подпапки. Ссылки от корня домена здесь дадут 404.
  server = await preview({
    configFile: false, base: '/demo/team/chimage/', appType: 'mpa',
    preview: { host: '127.0.0.1', port: 0 },
  });
  url = server.resolvedUrls!.local[0];
});
after(() => server?.close());

async function editor(t: TestContext, engine = defaultEngine) {
  const browser = await engine.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'no-preference' });
  page.setDefaultTimeout(10_000);
  return page;
}

async function hold(page: Page, file: string) {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/' + file, async route => {
    await pending;
    await route.continue();
  });
  return release;
}

for (const engine of selected ? [defaultEngine] : [chromium, webkit]) {
  const skip = !selected && engine === webkit && !existsSync(webkit.executablePath()) && 'Установите WebKit для Playwright';
  test(`${engine.name()} — старт и переключение платформ из подпапки`, { skip }, async t => {
    const page = await editor(t, engine);
    const requests: string[] = [];
    const errors: string[] = [];
    page.on('request', req => requests.push(req.url()));
    page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.locator('.app:not([data-intro]):not([inert]) .cover').waitFor();
    for (const file of ['pattern-mask.svg', 'holo-engraving-mask.webp', 'meme-sample.webp']) {
      assert.equal(requests.filter(path => path === url + 'assets/' + file).length, 1, file);
    }
    assert.doesNotMatch(requests.join('\n'), /-ext\.woff2/);
    await page.locator('.mode-switch').click();
    const json = JSON.parse(await page.locator('.json-editor__input').inputValue());
    assert.equal(json.image.src, './assets/meme-sample.webp');
    await page.locator('.mode-switch').click();
    await page.getByRole('radio', { name: 'Плейсхолдер', exact: true }).click();
    for (const name of ['Android', 'iOS', 'Web']) {
      await page.getByRole('radio', { name, exact: true }).click();
      await page.locator(`.meme-card__placeholder-logo[src$="-${name.toLowerCase()}.webp"]`).waitFor();
      await page.evaluate(() => Promise.all(Array.from(document.images, image => image.decode())));
    }
    assert.deepEqual(errors, []);
    assert.ok(requests.every(path => path.startsWith(url)));
  });

  test(`${engine.name()} — JSON поверх картинки, текста и открытого редактора меняет всю обложку`, { skip }, async t => {
    const page = await editor(t, engine);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    const title = page.locator('.sidebar [data-field="title"]');
    const preview = page.locator('.cover [data-field="title"]');
    const json = page.locator('.json-editor__input');
    const mode = page.locator('.mode-switch');
    const plain = JSON.parse(readFileSync(fixture('plaintext'), 'utf8'));

    const previousTitle = await preview.textContent();
    const releaseLogo = await hold(page, 'placeholder-logo-ios.webp');
    try {
      await Promise.all([
        page.waitForRequest('**/placeholder-logo-ios.webp'),
        page.locator('.file-drop__zone').drop({ files: fixture('plaintext') }),
      ]);
      assert.equal(await preview.textContent(), previousTitle);
      assert.equal(await title.inputValue(), previousTitle);
    } finally {
      releaseLogo();
    }
    await page.locator('.meme-card__placeholder-logo[src$="ios.webp"]').waitFor();
    assert.equal(await title.inputValue(), plain.title);
    assert.equal(await page.getByRole('radio', { name: 'Плейнтекст' }).getAttribute('aria-checked'), 'true');
    assert.ok(await page.getByRole('checkbox', { name: 'Подзаголовок' }).isChecked());
    assert.equal(await page.locator('.sidebar [data-field="subheader"]').inputValue(), 'Обновление для\u00a0iOS');
    assert.equal(await page.locator('.paragraphs-editor__input > div').first().textContent(),
      'Кнопки теперь поддерживают длинные подписи.\nДобавили размеры S и\u00a0XS.');

    await preview.focus();
    await preview.drop({ files: fixture('tagline') });
    await page.locator('.meme-card__placeholder-logo[src$="web.webp"]').waitFor();
    assert.equal(await preview.textContent(), 'Wasabi Web · 2.0');
    assert.equal(await page.locator('.tagline-editor textarea').first().inputValue(), 'Быстрое обновление.');
    await page.keyboard.press('Control+z');
    assert.equal(await title.inputValue(), plain.title);
    await page.keyboard.press('Control+Shift+z');
    assert.equal(await title.inputValue(), 'Wasabi Web · 2.0');

    // Фиксируем содержимое обеих колонок в момент старта каждой фазы без таймеров.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const frames = await page.evaluateHandle(() => {
      const log: string[] = [];
      document.addEventListener('animationstart', event => {
        if (!event.animationName.startsWith('cover-reset-') || !(event.target instanceof Element)) return;
        const content = event.target.matches('.meme-frame')
          ? event.target.querySelector('.meme-card__placeholder-logo') ? 'placeholder' : 'upload'
          : event.target.querySelector('[data-field="title"]')?.textContent;
        log.push(`${event.animationName} ${content}`);
      });
      return log;
    });
    await mode.click();
    await json.fill('{');
    await json.drop({ files: { name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"type":42}') } });
    await page.getByRole('alert').filter({ hasText: 'Неизвестный тип обложки' }).waitFor();
    assert.equal(await json.inputValue(), '{');
    assert.equal(await preview.textContent(), 'Wasabi Web · 2.0');

    const data = readFileSync(join(dist, 'assets/favicon.png'));
    const src = 'data:image/png;base64,' + data.toString('base64');
    const list = JSON.parse(readFileSync(fixture('list'), 'utf8'));
    list.title = '"Привет" - тест...';
    list.image.src = src;
    await json.drop({ files: { name: 'COVER.JSON', mimeType: '', buffer: Buffer.from(JSON.stringify(list)) } });
    await title.waitFor();
    await page.locator('.file-drop__preview').waitFor();
    await page.locator('.cover:not([data-reset-phase]) .meme-card__image').waitFor();
    assert.equal(await title.inputValue(), '«Привет»\u00a0— тест…');
    assert.equal(await preview.textContent(), '«Привет»\u00a0— тест…');
    assert.deepEqual((await frames.jsonValue()).sort(), [
      'cover-reset-out Wasabi Web · 2.0', 'cover-reset-out placeholder',
      'cover-reset-in «Привет»\u00a0— тест…', 'cover-reset-in upload',
    ].sort());
    assert.equal(await page.locator('.meme-card__image').getAttribute('src'), src);
    assert.equal(await page.locator('.file-drop__preview').getAttribute('src'), src);
    assert.equal(await page.locator('.list-editor input').first().inputValue(), list.list.items[0].prefix);
    await mode.click();
    assert.equal(JSON.parse(await json.inputValue()).image.src, 'data:image/png;base64,…');
    await page.locator('.json-editor__fold').click();
    list.title = '«Привет»\u00a0— тест…';
    list.list.items[1].text = 'Исправили отступы в\u00a0Checkbox';
    assert.deepEqual(JSON.parse(await json.inputValue()), list);
    assert.deepEqual(errors, []);
  });

  test(`${engine.name()} — ошибки в тостах, вытеснение, закрытие и таймер`, { skip }, async t => {
    const page = await editor(t, engine);
    await page.clock.install();
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.locator('.cover').waitFor();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const stack = page.locator('.error-toasts');
    const alerts = stack.getByRole('alert');
    const finishMotion = () => stack.evaluate(async node => {
      await Promise.allSettled(node.getAnimations({ subtree: true }).map(animation => animation.finished));
    });
    const motions = await page.evaluateHandle(() => {
      const log: string[] = [];
      document.addEventListener('animationstart', event => {
        if (event.animationName.startsWith('toast-')) log.push(event.animationName);
      });
      return log;
    });
    await page.locator('.file-drop__zone').drop({
      files: { name: 'file.txt', mimeType: 'text/plain', buffer: Buffer.from('test') },
    });
    await alerts.filter({ hasText: 'Перетащите' }).waitFor();
    await page.locator('.meme-frame__input').setInputFiles({
      name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('broken'),
    });
    await alerts.filter({ hasText: 'Не удалось открыть картинку' }).waitFor();
    await page.getByRole('button', { name: 'Скопировать PNG' }).click();
    await alerts.filter({ hasText: 'Копирование недоступно' }).waitFor();
    await finishMotion();
    const spacing = await stack.locator('.toast').evaluateAll(toasts => {
      const boxes = toasts.map(toast => toast.getBoundingClientRect());
      return boxes.map(({ left, bottom }, i) => [left, (boxes[i + 1]?.top ?? innerHeight) - bottom]);
    });
    assert.deepEqual(spacing, [[24, 6], [24, 6], [24, 24]]);

    await page.locator('.mode-switch').click();
    const json = page.locator('.json-editor__input');
    await json.fill('{');
    await page.clock.fastForward(650);
    const syntaxError = alerts.filter({ hasText: /^(Ошибка в JSON на строке \d+|Проверьте формат JSON)$/ });
    await syntaxError.waitFor();
    await finishMotion();
    assert.equal(await alerts.count(), 3);
    assert.equal(await alerts.filter({ hasText: 'Перетащите' }).count(), 0);
    assert.deepEqual(new Set(await motions.jsonValue()), new Set(['toast-grow', 'toast-in', 'toast-collapse', 'toast-out']));
    assert.equal(await json.getAttribute('aria-invalid'), 'true');
    await json.fill('{}');
    await syntaxError.waitFor({ state: 'hidden' });
    await finishMotion();
    await stack.getByRole('button', { name: 'Закрыть уведомление' }).first().click();
    await page.mouse.move(0, 0);
    await finishMotion();
    assert.equal(await alerts.count(), 1);
    await page.clock.fastForward(5_100);
    await stack.locator('.toast').last().waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('alert').count(), 0);
  });

  test(`${engine.name()} — текст тоста растёт вниз, обе иконки остаются у первой строки`, { skip }, async t => {
    const page = await editor(t, engine);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.locator('.app__workspace').drop({
      files: { name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from('{}') },
    });
    const toast = page.locator('.toast');
    const message = toast.getByRole('alert');
    assert.equal(await message.textContent(), 'В файле нет полей обложки Chimage');
    await toast.evaluate(async node => {
      await document.fonts.ready;
      await Promise.all(Array.from(node.querySelectorAll('img'), img => img.decode()));
    });
    const geometry = () => toast.evaluate(node => {
      const rect = node.getBoundingClientRect();
      const parts = Array.from(node.querySelectorAll('img, [role="alert"]'), part => {
        const box = part.getBoundingClientRect();
        return [box.x - rect.x, box.y - rect.y, box.width, box.height];
      });
      return [[rect.width, rect.height], ...parts];
    });
    assert.deepEqual(await geometry(), [[400, 48], [14, 14, 20, 20], [38, 14, 318, 20], [366, 14, 20, 20]]);
    // Многострочный пример из макета.
    await message.evaluate(node => {
      node.textContent = 'А вот так выглядит многострочный тост — крест и иконка находятся вверху, а\u00a0текст растягивает тост вниз';
    });
    assert.deepEqual(await geometry(), [[400, 88], [14, 14, 20, 20], [38, 14, 318, 60], [366, 14, 20, 20]]);
  });
}

test('интро ждёт маску узора и запускается до загрузки бликов', async t => {
  const page = await editor(t);
  const releasePattern = await hold(page, 'pattern-mask.svg');
  const releaseHover = await hold(page, 'holo-engraving-mask.webp');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('.app[data-intro="loading"]').waitFor({ state: 'attached' });
  await page.locator('.meme-card__image').evaluate((image: HTMLImageElement) => image.decode());
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.cover').isVisible(), false);
  releasePattern();
  await page.locator('.app[data-intro="playing"] .cover').waitFor();
  releaseHover();
  await page.locator('.app:not([data-intro]):not([inert]) .sidebar').waitFor();
});

test('при зависшем изображении редактор открывается без броска и не повторяет его после загрузки', async t => {
  const page = await editor(t);
  const release = await hold(page, 'meme-sample.webp');
  await page.addInitScript(() => {
    document.addEventListener('animationstart', event => {
      if (event.animationName === 'intro-flip') document.documentElement.dataset.flipped = '1';
    });
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('.app[data-intro="loading"][inert]').waitFor({ state: 'attached' });
  await page.locator('.app:not([data-intro]):not([inert]) .sidebar').waitFor({ timeout: 7_000 });
  assert.equal(await page.locator('.cover').isVisible(), true);
  release();
  await page.locator('.meme-card__image').evaluate((image: HTMLImageElement) => image.decode());
  assert.equal(await page.locator('html').getAttribute('data-flipped'), null);
  assert.equal(await page.locator('.app').getAttribute('data-intro'), null);
});
