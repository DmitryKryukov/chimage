# Chimage Editor

[![CI](https://github.com/DmitryKryukov/chimage/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DmitryKryukov/chimage/actions/workflows/ci.yml)

Chimage создаёт PNG-обложки для релизов Wasabi DS. Текст можно редактировать прямо на обложке или хранить в JSON и собирать обложки из командной строки.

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

Откройте в браузере адрес из терминала. Выберите шаблон, замените текст и перетащите картинку в окно. Вместо файла можно выбрать иллюстрацию iOS, Android или Web.

Если обложка уже сохранена в `.json`, перетащите файл в любое место редактора. Он откроет нужный шаблон, применит типографику и обновит картинку.

| Шаблон | Когда использовать |
| --- | --- |
| Буллиты | Несколько изменений с выделенными названиями компонентов |
| Плейнтекст | Развёрнутое описание с абзацами и подзаголовком |
| Таглайн | Короткий анонс с крупным текстом |

Нажмите «Скачать PNG» или скопируйте картинку в буфер обмена. Базовый размер — 1600 × 640 px. Высота растёт вместе с текстом. Масштаб 2× удваивает обе стороны.

## Экспорт из терминала

После `npm ci` установите Chromium для Playwright и соберите обложку из примера с буллитами.

```sh
npx playwright install chromium
npm run render -- tests/cli/fixtures/list.json -o out/release.png --scale both --strict
```

В каталоге `out/` появятся `release.png` и `release@2x.png`. CLI сам соберёт проект, если сборка отсутствует или устарела. Повторный запуск перезапишет файлы с теми же именами.

Чтобы попробовать другой шаблон, замените `list.json` в команде на имя нужного файла.

[list.json](tests/cli/fixtures/list.json) · [plaintext.json](tests/cli/fixtures/plaintext.json) · [tagline.json](tests/cli/fixtures/tagline.json)

Для своего релиза скопируйте JSON из редактора в `cover.local.json` или создайте заготовку командой `init`. Создание и проверка JSON работают без браузера.

```sh
./bin/chimage init --type tagline > cover.local.json
# Замените демонстрационный текст в cover.local.json
./bin/chimage validate cover.local.json --strict
./bin/chimage render cover.local.json -o out/ --strict
```

Git игнорирует каталог `out/`, файлы `cover.json`, `cover.local.json` и PNG в корне проекта. Если хотите хранить описания релизов в Git, положите их в отдельный каталог, например `releases/`.

[Формат JSON](docs/cli.md#что-описывает-json) · [Локальные изображения](docs/cli.md#изображения) · [Пакетный экспорт](docs/cli.md#файлы-и-пакетный-запуск) · [Linux CI](docs/cli.md#пакетный-экспорт-в-linux-ci)

## Обложка и чейнджлог из заметок о релизе

Навык Codex [`$chimage-cover`](skills/chimage-cover/SKILL.md) редактирует чейнджлог, объединяет связанные правки и выбирает шаблон. Передайте ему заметки в свободной форме.

> $chimage-cover Сделай обложку для Wasabi DS 2.7.1 на Android. У Button обрезались длинные подписи, починили, теперь переносятся на следующую строку.

Навык подставит картинку платформы. Если платформа неясна, он уточнит её и при доступном Image Gen предложит иллюстрацию по теме релиза. Собственные изображения встраиваются в JSON.

При каждом запуске навык сохраняет в отдельной папке под `out/` подробный `CHANGELOG.md` со ссылками из заметок и проверенный через `chimage validate --strict` файл `cover.json`. CLI автоматически экспортирует рядом `cover.png` и `cover@2x.png`. Для экспорта нужен Chromium. Повторный запуск сохраняет предыдущую папку и добавляет к имени новой номер.

## Разработка

Редактор написан на React и TypeScript. Vite отдельно собирает интерфейс редактора и страницу экспорта. CLI формирует разметку в Node.js и передаёт её локальному Chromium.

[Интерфейс редактора](index.html) · [Страница экспорта](render.html) · [Команды CLI](cli/)

| Команда | Назначение |
| --- | --- |
| `npm run dev` | Запустить редактор с горячей перезагрузкой |
| `npm test` | Проверить логику редактора и входные данные CLI без Chromium |
| `npm run build` | Проверить типы и собрать обе страницы в `dist/` |
| `npm run preview` | Открыть локальный сервер для готовой сборки |
| `npm run test:cli` | Проверить запуск редактора из подпапки, загрузку ресурсов и совпадение PNG редактора и CLI в Chromium |

Для браузерных тестов нужен Chromium. Команда `npx playwright install chromium webkit` установит оба движка и включит дополнительные проверки редактора в WebKit.

В GitHub Actions модульные тесты, CLI и Chromium запускаются на Ubuntu, а WebKit — на macOS. Чтобы повторить проверку WebKit локально, выполните `CHIMAGE_TEST_BROWSER=webkit node --import tsx --test tests/cli/editor.test.ts`. При явном выборе браузера тесты требуют его установки.

Редактор и CLI проверяют JSON по одной схеме и собирают PNG из одних и тех же компонентов.

[Состояние и схема данных](src/state/) · [Компоненты обложки](src/components/Cover/) · [Растеризация PNG](src/utils/coverRaster.ts)

За расстановку неразрывных пробелов, кавычек и тире в русском тексте отвечает локальная версия Typograf.

[Правила Typograf](src/utils/typograf/README.md) · [Лицензия MIT](src/utils/typograf/LICENSE.md)

## Публикация в подпапке

Выполните `npm run build` и перенесите содержимое `dist/` на хостинг. Настройте перенаправление с адреса без завершающего слеша на адрес со слешем, например с `/chimage` на `/chimage/`. Тогда браузер найдёт ресурсы по относительным путям.

Если в `public/` рядом с PNG есть одноимённый WebP, в сборку попадёт только WebP. Иконка и текстура шума публикуются в PNG.
