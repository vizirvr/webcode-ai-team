# WebCode AI Team

**[English](../README.md) | [Русский](README.ru.md)**

**Мультиагентный пайплайн создания оригинальных сайтов: от брифа и трёх дизайн-концепций до проверенной сборки и документации.**

Локальный набор для Claude Code и Codex. Это не один генератор шаблонов и не SaaS: AI-оркестратор запускает специализированных агентов по этапам, использует Node.js CLI, проверяет промежуточные артефакты (gates) и сохраняет результат на диск.

## Технологии и возможности

| Стек | Для чего | Модули |
| --- | --- | --- |
| Astro + TypeScript | Лендинги, корпоративные, контентные сайты | Статический output, scoped CSS, SEO, sitemap, robots, Open Graph, JSON-LD, Markdown content collections, нативные скрипты, CSP |
| Next.js + TypeScript + PostgreSQL + Drizzle | Личный кабинет, заказы, оплата, динамические данные | App Router, Server Components, Server Actions, CSS Modules, Zod, Auth.js, PostgreSQL, миграции Drizzle |

Подключается только то, что требуется брифом:
- Astro: формы с валидацией, состояниями и защитой от дублей; опциональный Node.js gateway с очередью SQLite для одного основного получателя — Telegram, amoCRM или Битрикс24. Принятие в очередь не равно успешной доставке. Яндекс Метрика после согласия.
- Next: Auth.js (пример GitHub OAuth, сессии в БД), товары, заказы, позиции, платежи; расчёт суммы на сервере, транзакции, проверка прав, идемпотентность; ЮKassa/Т-Банк, hosted checkout, проверка webhook и повторное получение статуса, сверка суммы/валюты/заказа, режим чеков fail-closed.
- Оба стека: дизайн-система, собственные компоненты, CSS motion, self-hosted шрифты (Fontsource, кириллица/латиница), доступность и адаптивность; SEO и проверка качества.
- Реальные интеграции требуют настройки, данных, разрешения и внешних тестов. Доставка, склад, возвраты, подписки, MFA и другие функции реализуются отдельно по требованиям.

## Пайплайн: 10 фаз

```mermaid
flowchart TD
    I["INFO.md"] --> B["0. Анализ брифа"]
    B --> C["1. Sitemap и контент"]
    C --> R["2. Три дизайн-семени"]
    R --> A["3. Прототип A"]
    R --> D["3. Прототип B"]
    R --> E["3. Прототип C"]
    A --> F["4. Сравнение и критик"]
    D --> F
    E --> F
    F --> O{"Выбор владельца"}
    O --> S["5. Дизайн-система"]
    S --> W["6. Реализация сайта"]
    W --> Q["7. Визуальный QA"]
    Q -->|Исправления| W
    Q --> V["8. Ревью кода, a11y/perf, security"]
    V -->|Исправления| W
    V --> Z["9. Финальная проверка и выдача"]
```

| Фаза | Технический процесс | Gate / результат |
| --- | --- | --- |
| 0 — Intake | brief-analyst читает INFO, отделяет факты/пожелания/неизвестное, задаёт до 7 вопросов с дефолтами. Next при login, оплате или request-time данных, иначе Astro. | brief.md с валидным JSON-блоком design |
| 1 — Content first | content-strategist строит sitemap и секции из вопросов посетителей; copywriter пишет реальные тексты каждой страницы; пробелы — [needs data]. | content/sitemap.md, <page>.md, needs-data.md |
| 2 — Roll | roll-direction генерирует 600 кандидатов, выбирает 3 отдалённых друг от друга и недавних работ семени, учитывая требования. | design/seeds.json: оси, шрифты, палитра, motion, теги |
| 3 — Divergence | 3 art-director параллельно исследуют ≥2 галерей каждый, снимают, оценивают 3–6 выбранных референсов, создают автономные HTML/CSS-прототипы (шапка, hero, характерная секция). Снимки и layout на 6 ширинах; до 2 раундов исправлений. | design/A,B,C: DESIGN.md, proto.html, shots, moodboard, refs.json (либо offline с причиной) |
| 4 — Choice | compare собирает сравнение; независимый design-critic ранжирует по соответствию брифу, оригинальности, качеству исполнения, мобильной версии и потенциалу. Владелец выбирает A/B/C или комбинацию. В unattended режиме — выбор критика с отметкой в отчёте. | compare.png, ranking.md, chosen.json, итоговый design/DESIGN.md |
| 5 — System | Копирование чистого шаблона, npm ci, дизайн-система из токенов CSS (цвета, clamp-типографика, отступы, радиусы, тени, motion), шрифты, кнопки, поля, header/footer, временный /system-preview. Next — локальная dev БД при наличии. | output/src/styles/tokens.css, reports/system-shots/ |
| 6 — Build | Главная первой, затем другие страницы. astro-builder — статика; backend-engineer — Drizzle/schema/auth/actions, затем next-builder — страницы, кабинеты и UI-состояния. | output/, typecheck, lint, tests, build; проверки по стеку |
| 7 — Visual QA | Production preview (dev fallback с отметкой), все страницы: снимки и layout. Отдельный критик сравнивает с DESIGN.md, builder исправляет, пересобирает и переснимает. До 3 раундов. | qa-shots/, review-design.md; 0 layout issues, нет critical/major |
| 8 — Code review | Параллельно code-reviewer, a11y-perf-auditor, security-reviewer для Next и Astro с gateway. Исправления, повтор затронутых ревью. | review-code.md, review-a11y-perf.md, при необходимости review-security.md; нет critical/high |
| 9 — Release | Удаление demo и неиспользуемых модулей, повтор сборки/тестов, строгий финальный QA всех страниц (до 2 раундов исправлений). Полностраничная галерея, видео по запросу, DEPLOY.md, fingerprint, объединённый отчёт. | готовые исходники и доказательства проверки |

Оркестратор — навык new-site. 13 специализированных ролей, 19 основных навыков, 9 правил. Продолжение с первого отсутствующего gate; при отсутствии субагентов роли выполняются последовательно, ревью помечаются как не независимые.

## Система вариативности

- 24 направления, 18 архетипов, варианты секций, 142 семейства шрифтов с кириллицей.
- 12 осей: архетип, сетка, плотность, типографика, стратегия палитры, контраст, тема, hero, навигация, форма, изображения, motion.
- Внешний crypto RNG или воспроизводимый seed; учитываются свобода дизайна, обязательные шрифты/цвета, запреты и расстояние между осями. История по умолчанию: 10 прошлых сайтов, шрифты 5 последних.
- Реальные галереи (Awwwards, Siteinspire, Godly, Land-book, Typewolf и др.): поиск, захват desktop/mobile, контактные листы, измерение визуальных признаков, оценки, мудборд. Библиотека референсов растёт локально; чужие материалы не копируются.
- Fingerprint фиксирует реальные признаки готового сайта и сравнивает с прошлыми. Следующие проекты используют историю.
- Опциональный Impeccable: critique/audit и детектор типового дизайна; установка отдельно.

## Адаптация и QA

Смартфоны, планшеты, ноутбуки, desktop и широкие мониторы: 390, 768, 1024, 1280, 1440, 1920 CSS px. Сегментные и полностраничные снимки — 1440×900 и 390×844; промежуточные ширины — автоматические layout checks. Мобильная touch-эмуляция, fluid typography, responsive grid, мобильная навигация.
- Layout: пересечения, обрезание и выход текста за экран, сломанные изображения, несбалансированные последовательности, близкие края 2–12 px, одинокие элементы последнего ряда; горизонтальный overflow. Кропы с рамками, JSON-отчёт; намеренные исключения data-overlap-ok/data-align-ok только с обоснованием в DESIGN.md.
- A11y: keyboard focus, Tab, skip link, touch targets 44×44, контраст 4.5:1 (текст), 3:1 (крупный текст/контролы), labels, reduced motion, размеры медиа против CLS.
- Lighthouse mobile для главной и внутренней: performance, accessibility, best practices, SEO, LCP, CLS, TBT. Цели: a11y ≥95, perf ≥85, CLS <0.1, LCP <2.5 с; axe без critical/serious. Проверяются клавиатура, reduced motion и вес JS/CSS, шрифтов, изображений.
- Security: авторизация/владение, валидация, secrets, CSP, cookies, rate limits, webhook, ограничения БД; Astro smoke:csp, Next тесты на отдельной пустой БД *_test при наличии.
- Это целевые проверки, а не гарантия соответствия всем устройствам, WCAG-сертификации или полной безопасности. Chromium-эмуляция не заменяет Safari/iPhone и реальные устройства. Непроведённые проверки отражаются в отчёте.

## Скрипты

[Полный справочник CLI (RU/EN)](TOOLS.md) — команды, параметры, форматы, размеры изображений, настройки записи и обхода страниц.

## Быстрый старт

Требуется Node.js 22.12+ (22.13+ для gateway), Claude Code или Codex, браузер, сеть для npm/референсов; PostgreSQL для Next; FFmpeg для видео (или FFmpeg Playwright).

```sh
cd tools
npm ci
npm run setup  # установка Chromium/FFmpeg, если требуется
cd ..
node tools/inspire/cli.mjs help
node tools/sync-agents.mjs --check
```

1. Создайте projects/<slug>/ и скопируйте briefs/INFO.ru.md как INFO.md. Заполните.
2. Откройте Claude Code или Codex в корне. Для Codex ознакомьтесь с .codex/config.toml и подтвердите доверие к папке, чтобы загрузить проектных агентов.
3. Claude Code: `/new-site <slug>`; Codex: `$new-site <slug>` (или «Используй new-site для projects/<slug>»). Другой агент: следовать .claude/skills/new-site/SKILL.md.
4. Ответьте на вопросы и выберите концепцию. Для продолжения повторите команду с тем же slug.
5. Доступна ручная съёмка после запуска preview:
```sh
node tools/snapshot-site.mjs my-site --url http://localhost:4321/
node tools/record-site.mjs my-site --url http://localhost:4321/ --speed 0.6
```
Для Next укажите его URL (обычно localhost:3000). Опционально: `npx impeccable install` для Claude Code; `npx impeccable install --providers=codex --scope=project` для Codex.

## Что получаем на выходе

```text
projects/<slug>/
├── INFO.md, brief.md    # исходный и структурированный бриф
├── content/            # sitemap, тексты, недостающие данные
├── design/             # 3 концепции, сравнение, выбор, DESIGN.md
├── output/             # самостоятельный сайт, конфиг, ассеты, тесты
├── reports/
│   ├── system-shots/   # дизайн-система
│   ├── qa-shots/       # визуальная проверка
│   ├── final-shots/    # финальный строгий QA
│   ├── screenshots/   # полностраничная галерея index.html
│   ├── video/         # опциональное видео, главы, плеер index.html
│   ├── fingerprint/  # визуальный отпечаток
│   ├── review-*.md    # отдельные ревью
│   └── review.md      # итоговый отчёт
└── DEPLOY.md           # Ubuntu 22.04
```

Astro: исходники и dist/ после сборки, опционально серверный gateway. Next: исходники, production build, миграции, env-шаблоны, команды Node-сервера и БД. DEPLOY.md включает Nginx, systemd, HTTPS/Let's Encrypt, PostgreSQL (Next), настройку окружения и послерелизные тесты. Публикация, реальные лиды и платежи не выполняются без разрешения; неподтверждённые интеграции и не запущенные проверки отмечаются.

## Структура репозитория

| Путь | Назначение |
| --- | --- |
| .claude/ | Исходные агенты и навыки Claude Code |
| .agents/skills/, .codex/ | Генерируемые Codex skills/agents, config |
| rules/, catalog/ | Правила, дизайн-данные, шрифты и шаблоны секций |
| tools/ | Node.js CLI и Playwright-инструменты |
| stacks/ | Чистые рабочие шаблоны Astro, Next и gateway |
| briefs/ | Пустые RU/EN шаблоны INFO, не клиентские ТЗ |
| inspiration/, registry/ | Источники и локальная память, с нуля |
| projects/ | Локальные сайты, исключены из Git |
| docs/ | Русский README, справочник CLI, публикация и скриншоты |
| third-party/ | Авторство, лицензии и метаданные |

Изменяйте .claude/, затем `node tools/sync-agents.mjs`. Не редактируйте сгенерированные копии вручную.

## Примеры работ

Пять портфолио-проектов на Astro + TypeScript. Скриншоты сняты с готовых локальных сборок в desktop и mobile. Это демонстрация дизайна и вёрстки; наличие скриншотов не означает, что сайт опубликован или интеграции запущены.

### Иртыш-Кожа

Каталог кожаных изделий · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="showcase/irtysh-kozha/desktop.png"><img src="showcase/irtysh-kozha/desktop.png" width="680" alt="Иртыш-Кожа desktop"></a></td><td><a href="showcase/irtysh-kozha/mobile.png"><img src="showcase/irtysh-kozha/mobile.png" width="184" alt="Иртыш-Кожа mobile"></a></td></tr>
</table>

[Полная десктопная страница](showcase/irtysh-kozha/full-desktop.jpg) · [Мобильная страница](showcase/irtysh-kozha/full-mobile.jpg)

### NOKTA

Лендинг беспроводных наушников · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="showcase/nokta/desktop.png"><img src="showcase/nokta/desktop.png" width="680" alt="NOKTA desktop"></a></td><td><a href="showcase/nokta/mobile.png"><img src="showcase/nokta/mobile.png" width="184" alt="NOKTA mobile"></a></td></tr>
</table>

[Полная десктопная страница](showcase/nokta/full-desktop.jpg) · [Мобильная страница](showcase/nokta/full-mobile.jpg)

### Перепайка

Сайт сервиса ремонта электроники · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="showcase/perepaika/desktop.png"><img src="showcase/perepaika/desktop.png" width="680" alt="Перепайка desktop"></a></td><td><a href="showcase/perepaika/mobile.png"><img src="showcase/perepaika/mobile.png" width="184" alt="Перепайка mobile"></a></td></tr>
</table>

[Полная десктопная страница](showcase/perepaika/full-desktop.jpg) · [Мобильная страница 1](showcase/perepaika/full-mobile-1.jpg) · [Мобильная страница 2](showcase/perepaika/full-mobile-2.jpg)

### Сахарная Тайга

Сайт студии тортов на заказ · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="showcase/saharnaya-taiga/desktop.png"><img src="showcase/saharnaya-taiga/desktop.png" width="680" alt="Сахарная Тайга desktop"></a></td><td><a href="showcase/saharnaya-taiga/mobile.png"><img src="showcase/saharnaya-taiga/mobile.png" width="184" alt="Сахарная Тайга mobile"></a></td></tr>
</table>

[Полная десктопная страница](showcase/saharnaya-taiga/full-desktop.jpg) · [Мобильная страница 1](showcase/saharnaya-taiga/full-mobile-1.jpg) · [Мобильная страница 2](showcase/saharnaya-taiga/full-mobile-2.jpg)

### Верста

Сайт студии ремонта квартир · Astro + TypeScript

<table>
<tr><th>Desktop · 1440 px</th><th>Mobile · 390 px</th></tr>
<tr><td><a href="showcase/versta/desktop.png"><img src="showcase/versta/desktop.png" width="680" alt="Верста desktop"></a></td><td><a href="showcase/versta/mobile.png"><img src="showcase/versta/mobile.png" width="184" alt="Верста mobile"></a></td></tr>
</table>

[Полная десктопная страница](showcase/versta/full-desktop.jpg) · [Мобильная страница](showcase/versta/full-mobile.jpg)

## Лицензии

[Сторонние компоненты и лицензии](../third-party/ATTRIBUTION.md). Лицензия оригинального кода не выбрана владельцем; определите её перед публикацией, сохранив сторонние тексты лицензий. Не публикуйте чужие скриншоты или клиентские сведения.
