# Типограф (форк typograf)

Типографирование простого текста: неразрывные пробелы, кавычки-«ёлочки»,
тире вместо дефиса, многоточие, символы (©, ™, ®, ×, ±, ½), нормализация
пробелов вокруг пунктуации, мелкие опечатки (переключение раскладки).

Источник — **[typograf](https://github.com/typograf/typograf)** (MIT,
© Денис Селезнёв), версия с ветки `dev` на 2026-12-11. Лицензия — в
`LICENSE.md`. Структура папки повторяет upstream, чтобы изменения было
легко переносить: `rules/common/*`, `rules/ru/*` — форкнутые правила,
`types.ts` ← `src/main.ts`, `data.ts` ← `src/data*`, `helpers.ts` ←
`src/helpers/*`, `consts.ts` ← `src/consts.ts`, `rules/index.ts` ←
`src/rules/index.ts` + `src/groupIndexes.ts`.

## Отличия от upstream

Упрощено до **plain text** (текстовые поля обложки не содержат HTML):

- нет HTML-движка: безопасные теги (`safeTags`), сущности, очереди
  (`end`, `utf`, `hide-safe-tags-*`), «висячая пунктуация» (`optalign`),
  обработка HTML-атрибутов;
- из `common/punctuation/quote.ts` оставлен только алгоритм расстановки
  кавычек (`setAboveTags`/`getAboveTwoTags` — работа поверх тегов — удалены);
- как и в upstream, URL прячутся от правил за `privateLabel`-метки
  (`hideUrls`/`showUrls` вместо очереди `hide-safe-tags-url`).

**Не форкались** (не нужны для текста обложек или выключены в upstream):
`common/html/*`, `common/punctuation/quoteLink`, `common/nbsp/nowrap`,
`common/nbsp/replaceNbsp`, `ru/optalign/*`, `ru/date/*`, `ru/money/*`,
`ru/other/*` (телефоны — чтобы не ломать артикулы, и ударения),
`ru/dash/de`, `common/nbsp/afterNumber`, `common/number/digitGrouping`,
`common/other/repeatWord`, `common/space/delLeadingBlanks`,
`common/space/insertFinalNewline`, `en-GB/*`, `en-US/*` (правила тире
срабатывают, только когда локаль первая; в приложении первой идёт `ru`).

## Использование

```ts
import { typograf } from './utils/typograf';

typograf('Привет  -  "мир"...'); // 'Привет — «мир»…'
```

`typograf()` — обёртка над общим экземпляром `Typograf({ locale: 'ru' })`.
Класс `Typograf` умеет `enableRule` / `disableRule` (имя или маска
`'common/nbsp/*'`), `getSetting` / `setSetting`, `execute(text, { locale })`.

## Валидация (2026-12-11)

- тест-кейсы правил upstream (`.test.ts`): **422 из 428** совпали;
  6 расхождений — только кейсы на HTML-входе (upstream прячет теги через
  `safeTags`); те же кейсы на plain text совпадают с npm `typograf` байт-в-байт;
- кросс-сверка с npm `typograf` (локаль `['ru', 'en-US']`, выключенные
  правила из списка выше) на 49 реальных строках: **49/49** байт-в-байт;
- полный пайплайн `test/smoke.ru.test.ts`: 15/20; остальные 5 — намеренно
  пропущенные правила (телефоны, даты) и HTML-вход.
