import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test, { after, before, type TestContext } from 'node:test';
import { chromium, webkit, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { ensureBuild } from '../../cli/build';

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

async function editor(t: TestContext, engine = chromium) {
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

for (const engine of [chromium, webkit]) {
  const skip = engine === webkit && !existsSync(webkit.executablePath()) && 'Установите WebKit для Playwright';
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
