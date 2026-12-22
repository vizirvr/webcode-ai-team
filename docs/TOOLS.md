# CLI reference / Справочник CLI

All commands run from the toolkit root. / Все команды запускаются из корня набора.

## Main scripts / Основные скрипты

| Command | EN | RU |
| --- | --- | --- |
| `node tools/roll-direction.mjs <slug> [--count 3] [--seed N] [--recent 10]` | Generates design seeds; count defaults to 3, seeded randomness is reproducible, recent registry lookback defaults to 10. Reads brief/catalog/registry; saves seeds.json. | Генерирует семена дизайна; число 3, воспроизводимый seed, глубина истории 10. Читает brief/catalog/registry; пишет seeds.json. |
| `node tools/compare.mjs <slug> [A B C]` | Combines first two desktop and first mobile prototype frames into compare.png. | Сравнивает первые два десктопных и первый мобильный кадры прототипов в compare.png. |
| `node tools/shoot.mjs <html-or-url> [--out dir] [--segments 4] [--mobile-segments 3] [--widths 390,768,1024,1280,1440,1920] [--quick] [--strict]` | PNG screenshots plus layout diagnostics; see below. | PNG-снимки и layout-диагностика; см. ниже. |
| `node tools/snapshot-site.mjs <slug> --url <url> [--max 60] [--png]` | Full-page desktop/mobile gallery, up to 60 discovered pages; PNG instead of JPEG. | Полностраничная галерея desktop/mobile, до 60 найденных страниц; PNG вместо JPEG. |
| `node tools/record-site.mjs <slug> --url <url> [--device both\|desktop\|mobile] [--speed 0.6] [--hold 1] [--fps 30] [--max 60] [--only /,/uslugi] [--out dir] [--clean] [--webm]` | Video walkthrough with chapters and configurable pace/encoding; see below. | Видеопрогулка с главами и настройками скорости/формата; см. ниже. |
| `node tools/fingerprint.mjs <slug> --url <url> [--append]` | Captures homepage and actual design signals, axes, font pair, colors, header, sections and signature; 3 nearest previous sites; append adds/updates a record for this slug. | Снимает главную, фактические признаки дизайна, оси, шрифты, цвета, шапку, секции и signature; 3 ближайших прошлых сайта; append сохраняет/обновляет запись slug. |
| `node tools/build-font-pool.mjs [path/to/google-fonts.csv]` | Rebuilds fonts-cyrillic.json from curated families and Google Fonts metadata (default third-party/data/google-fonts.csv). | Пересобирает пул из curated-списка и метаданных Google Fonts (по умолчанию third-party/data/google-fonts.csv). |
| `node tools/sync-agents.mjs [--check]` | Regenerates Codex skills/agents from .claude; check mode reports drift with exit 1. Separately installed Impeccable is skipped. | Перегенерирует Codex skills/agents из .claude; check только проверяет drift (код 1). Отдельный Impeccable пропускается. |

## Segmented QA screenshots / Сегментные QA-снимки

| Setting | EN | RU |
| --- | --- | --- |
| Viewports | Desktop 1440×900, mobile 390×844 CSS px; DPR 1. | Десктоп 1440×900, мобильный 390×844 CSS px; DPR 1. |
| --segments / --mobile-segments | Up to 4/3 PNG frames distributed over scroll depth. | До 4/3 PNG-кадров по глубине прокрутки. |
| --out | Default shots/ beside local HTML or under current directory for HTTP targets. | По умолчанию shots/ рядом с HTML либо в текущей папке для HTTP. |
| --widths | Layout widths, comma-separated; default 390,768,1024,1280,1440,1920. Height 844 below 768, otherwise 900; mobile/touch below 1024. | Ширины layout через запятую; по умолчанию 390,768,1024,1280,1440,1920. Высота 844 при ширине меньше 768, иначе 900; mobile/touch ниже 1024. |
| --quick | Layout checks only at 390 and 1440. | Layout только на 390 и 1440. |
| --strict | Exit 1 if layout issues or width-check failures are detected; console errors/overflow are recorded separately. | Код возврата 1 при layout issues или сбоях проверки ширины; ошибки консоли/overflow отдельно в отчёте. |
| Artifacts | desktop-1440-NN.png, mobile-390-NN.png, shoot.json (HTTP status, console/page errors, horizontal overflow, measured fonts and signals, layout findings); layout-WIDTH-issue-NN.png framed crops. | PNG-кадры, shoot.json (HTTP, ошибки, горизонтальный overflow, шрифты, признаки дизайна, layout issues), кропы с рамками. |
| Layout rules | Reduced motion; text overlap/clipping/offscreen, broken media, alignment sequence/near-miss/orphan row. Intentional exceptions only when documented. | Reduced motion; наложения, обрезание, выход текста, сломанные медиа, несбалансированные цепочки, близкие края, одинокий ряд. Исключения только по DESIGN.md. |

## Full-page gallery / Полностраничная галерея

snapshot-site: 1440×900 + 390×844; default JPEG quality 85, --png for PNG; --max 60. Loads lazy images by scrolling (up to 60 steps), waits for images/fonts, reduces motion, places fixed header/bottom bars at corresponding ends. Pages taller than 12,000 px split into tiles. Replaces reports/screenshots/; writes per-page desktop/mobile images, pages.json and index.html, exits 1 if a capture errors.

snapshot-site: 1440×900 + 390×844; JPEG quality 85, --png для PNG; --max 60. Прокручивает для lazy load (до 60 шагов), догружает картинки/шрифты, reduced motion, fixed bars перемещает к краям страницы. Страницы выше 12 000 px делит на части. Заменяет reports/screenshots/; выдаёт изображения, pages.json и index.html, код 1 при ошибке кадра.

## Video walkthrough / Видеопрогулка

| Setting | EN | RU |
| --- | --- | --- |
| --device | both (default), desktop or mobile | оба (по умолчанию), desktop или mobile |
| Resolution | Desktop 1440×900 at 1×; mobile 390×844 at 2× → 780×1688 output. | Desktop 1440×900 1×; mobile 390×844 2× → 780×1688. |
| --speed 0.6 | Screens per second (min 0.1); 1.2 for fast skim. Eased start/stop, real animations; max scroll 180 sec/page. | Экранов в секунду (мин. 0.1); 1.2 для ускорения. Плавный старт/стоп, реальные анимации, макс. прокрутка 180 с/страница. |
| --hold 1 | Seconds at top and bottom of each page, nonnegative. | Секунды пауз сверху/снизу каждой страницы, неотрицательно. |
| --fps 30 | 10–60 target FPS; actual delivery depends on machine. | Целевой FPS 10–60; фактическая частота зависит от ПК. |
| --max 60 | Maximum discovered pages. | Лимит найденных страниц. |
| --only /,/uslugi | Explicit ordered path list instead of crawling. | Явный упорядоченный список страниц вместо обхода. |
| --out dir | Override reports/video/ and allow non-kit sites. | Меняет reports/video/ и позволяет снять сайт вне набора. |
| --clean | Removes the opening page label. | Без ярлыка страницы. |
| --webm | Forces Playwright FFmpeg VP8 instead of MP4 when available. | Принудительный VP8 FFmpeg Playwright вместо MP4. |

Encoding: CDP screencast JPEG frames quality 92 → FFmpeg, silent. H.264 MP4 when ffmpeg with libx264 is in PATH (veryfast, CRF 18, yuv420p, faststart); otherwise Playwright's VP8 WebM (bitrate max of 4 Mbit/s or rounded width × height × FPS × 0.15 / 1e6, CRF 10, qmin 0, qmax 40, realtime, speed 8, up to 8 threads). Actual frames may be duplicated to preserve timeline. Output: desktop.mp4/webm and mobile.mp4/webm, video.json with timecodes, duration, target/captured FPS, encoder, errors; index.html player with clickable chapters. Existing video/gallery filenames are replaced.

Кодирование: CDP screencast с JPEG quality 92 → FFmpeg, без аудио. H.264 MP4 при наличии ffmpeg с libx264 в PATH (veryfast, CRF 18, yuv420p, faststart); иначе VP8 WebM FFmpeg Playwright (битрейт максимум из 4 Мбит/с и округлённого width × height × FPS × 0.15 / 1e6, CRF 10, qmin 0, qmax 40, realtime, speed 8, до 8 потоков). Для сохранения таймлайна кадры могут дублироваться. Результат: desktop/mobile.mp4 или webm, video.json с таймкодами, длительностью, целевым/фактическим FPS, кодировщиком, ошибками, HTML-плеер с главами. Прежние файлы видео и галереи заменяются.

## Inspiration CLI / Инструмент референсов

Prefix / Префикс: `node tools/inspire/cli.mjs`.

| Command | EN | RU |
| --- | --- | --- |
| help | Command listing | Список команд |
| sources [--tags a,b] | Galleries ranked by matching tags | Галереи по совпадению тегов |
| browse <source or url> [--category c] [--screens 6] [--label A] | Numbered gallery cards, screenshots and candidates.json in a session | Нумерованные карточки, снимки и candidates.json сессии |
| capture <n or url ...> [--session s] [--segments 4] [--tags a,b] [--parallel 2] [--force] | Desktop/mobile capture and measured metadata; numbered cards require session; recapture with force | Desktop/mobile и метаданные; для номеров нужна сессия; force переснимает |
| sheet [ids...] [--session s] [--tag t] [--min-score n] | Contact sheets, six references per image | Контактные листы по 6 референсов |
| rate <id> --score 1-5 [--project p] [--direction A] [--take "..."] [--avoid "..."] [--notes "..."] [--tags a,b] | Saves rating, design observations and project usage | Оценка, наблюдения и использование проекта |
| search [--tag t] [--min-score n] [--font f] [--tech gsap] [--text q] [--limit 30] [--unused 3 --project <slug>] | Searches local reference library; omit references used in recent other projects | Поиск по библиотеке, исключение референсов недавних других проектов |
| board <slug> <A or B or C> <ids...> | Moodboard HTML/PNG and refs.json | Мудборд HTML/PNG и refs.json |
| show <id> | Reference metadata and file paths | Метаданные и пути снимков |

## Shared internals / Служебные библиотеки

- browser.mjs: Playwright Chromium first, Chrome/Edge fallback; PW_CHANNEL=chrome or msedge forces channel. RU locale, touch emulation, ignores HTTPS certificate errors (not a TLS test). DOM load 45 s, network idle up to 6 s, typical cookie/entry overlay dismissal, scroll and computed visual signals. / Chromium → Chrome → Edge; PW_CHANNEL задаёт браузер. RU locale, touch, игнорирование TLS-ошибок (не проверка TLS). Ожидание DOM 45 с, network idle до 6 с, закрытие типичных баннеров, прокрутка и визуальные метрики.
- layout.mjs: geometric overlap, clipping, alignment and broken-media diagnostics. / Геометрический анализ пересечений, обрезки, выравнивания и медиа.
- color.mjs: palette generation. / Генерация палитры.
- site-pages.mjs: discovery from sitemap-index.xml/sitemap.xml and same-origin links, normalization, query/hash removal, asset/API filtering, URL/redirect deduplication. No guarantee of discovering hidden/authenticated or unlinked pages. / Обход sitemap и внутренних ссылок, нормализация, удаление query/hash, фильтрация ресурсов/API, дедупликация; скрытые/закрытые/несвязанные страницы требуют отдельной проверки.
- recorder.mjs: CDP frames, timestamps, encoding, pacing and FPS. / CDP-кадры, таймкоды, кодирование и FPS.

## npm commands / npm-команды

- tools: setup (install Chromium/FFmpeg), inspire (CLI), fonts (font pool).
- Astro template: dev, typecheck, lint, test, build, preview, smoke:csp.
- Next template: dev, typecheck, lint, test, build, start, db:generate, db:migrate, test:integration.
- Lead gateway: dev, typecheck, lint, test, build, start.

See each starter README for environment variables and service-specific configuration. / Переменные окружения и настройки конкретных интеграций — в README соответствующих шаблонов.
