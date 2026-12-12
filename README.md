# Chimage Editor

[![CI](https://github.com/DmitryKryukov/chimage/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DmitryKryukov/chimage/actions/workflows/ci.yml)

Chimage собирает PNG-обложки для чейнджлогов Wasabi DS. Отредактируйте текст прямо на обложке или сохраните его в JSON и собирайте обложки для каждого релиза из командной строки. Оба способа используют один макет и один механизм экспорта.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/editor-dark.png">
  <img src="docs/images/editor-light.png" alt="Обложка Wasabi DS со списком изменений и изображением кота. Справа открыта панель редактирования и экспорта PNG.">
</picture>

[Работа в редакторе](docs/editor.md) · [Справка CLI](docs/cli.md) · [Дизайн и макеты](docs/design/README.md)

## Быстрый старт

Понадобятся Node.js 20.18 или новее и npm.

```sh
git clone https://github.com/DmitryKryukov/chimage.git
cd chimage
npm ci
npm run dev
```

Откройте адрес из терминала, обычно [localhost:5173](http://localhost:5173). Выберите шаблон, замените текст и перетащите картинку в окно. Вместо файла можно выбрать иллюстрацию iOS, Android или Web.

| Шаблон | Когда использовать | Пример JSON |
| --- | --- | --- |
| Буллиты | Несколько изменений с выделенными названиями компонентов | [list.json](tests/cli/fixtures/list.json) |
| Плейнтекст | Развёрнутое описание с абзацами и подзаголовком | [plaintext.json](tests/cli/fixtures/plaintext.json) |
| Таглайн | Короткий анонс с крупным текстом | [tagline.json](tests/cli/fixtures/tagline.json) |

Нажмите **Скачать PNG** или скопируйте картинку в буфер обмена. Базовый размер — 1600 × 640 px. Высота растёт вместе с текстом. Масштаб 2× удваивает обе стороны.

## Экспорт из терминала

После `npm ci` установите Chromium для Playwright и соберите первую обложку из готового примера.

```sh
npx playwright install chromium
npm run render -- tests/cli/fixtures/list.json -o out/release.png --scale both --strict
```

В каталоге `out/` появятся `release.png` и `release@2x.png`. CLI сам соберёт проект, если сборка отсутствует или устарела. Повторный запуск перезапишет файлы с теми же именами.

Чтобы подготовить собственный релиз, скопируйте JSON из редактора в `cover.local.json` или создайте заготовку командой `init`. Создание и проверка JSON работают без браузера.

```sh
./bin/chimage init --type tagline > cover.local.json
# Замените демонстрационный текст в cover.local.json
./bin/chimage validate cover.local.json --strict
./bin/chimage render cover.local.json -o out/ --strict
```

Git игнорирует каталог `out/`, файлы `cover.json`, `cover.local.json` и PNG в корне проекта. Если хотите хранить описания релизов в Git, положите их в отдельный каталог, например `releases/`.

[Справка CLI](docs/cli.md) описывает формат данных, локальные изображения, пакетный экспорт и запуск в Linux CI.

## Разработка

Редактор написан на React и TypeScript. Vite собирает две страницы — [интерфейс редактора](index.html) и [страницу экспорта](render.html). CLI формирует статическую разметку в Node.js и передаёт её локальному Chromium.

| Команда | Назначение |
| --- | --- |
| `npm run dev` | Запустить редактор с горячей перезагрузкой |
| `npm test` | Проверить логику редактора и входные данные CLI без Chromium |
| `npm run build` | Проверить типы и собрать обе страницы в `dist/` |
| `npm run preview` | Открыть локальный сервер для готовой сборки |
| `npm run test:cli` | Проверить CLI и попиксельно сравнить PNG с экспортом редактора в Chromium |

Основные точки входа — [состояние и схема данных](src/state/), [компоненты обложки](src/components/Cover/), [растеризация PNG](src/utils/coverRaster.ts) и [команды CLI](cli/). Правила русской типографики основаны на [локальном форке Typograf](src/utils/typograf/README.md) с [лицензией MIT](src/utils/typograf/LICENSE.md).
