# GitHub publishing / Публикация на GitHub

## Repository metadata / Метаданные

- **Repository name:** webcode-ai-team
- **Display name:** WebCode AI Team
- **Description (EN):** Multi-agent website pipeline for Claude Code and Codex: three design concepts, Astro or Next.js, automated responsive QA, reviews and release artifacts.
- **Описание (RU):** Мультиагентный пайплайн сайтов для Claude Code и Codex: три дизайн-концепции, Astro или Next.js, адаптивный QA, ревью и релизные артефакты.
- **Topics:** ai-agents, agentic-workflow, claude-code, codex, astro, nextjs, typescript, drizzle-orm, postgresql, playwright, web-design, responsive-design, visual-testing, accessibility, website-generator
- **README:** README.md (English by default / английский по умолчанию), docs/README.ru.md (Russian / русский), docs/TOOLS.md (bilingual CLI reference / двуязычный справочник).
- **Release asset:** WebCode AI Team.zip (optional distributable containing the clean toolkit / опциональный архив чистого набора).

## Publication checklist / Чек-лист

1. Unpack archive to a new folder, initialize Git there (not in the private project directory). / Распакуйте архив в новую папку; инициализируйте Git именно там, не в приватном рабочем проекте.
2. Choose a license for your original code, e.g. MIT or Apache-2.0 if that matches your intent. No license has been presumed. Keep third-party notices and verify redistribution rights. / Самостоятельно выберите лицензию собственного кода (например MIT или Apache-2.0, если это соответствует намерению). Лицензия не назначена автоматически. Сохраните сторонние лицензии и проверьте права на распространение.
3. Review files and git status before the first commit; keep client briefs, projects, captures, registry history, credentials, local configs and dependencies private. / Проверьте файлы и git status перед коммитом; клиентские ТЗ, проекты, референсы, историю, секреты и локальные настройки в Git не добавляйте.
4. Review the five included showcases before publication; add live demo or video links only if approved. / Проверьте пять уже включённых примеров перед публикацией; при необходимости добавьте разрешённые ссылки на демо или видео. Большие видео можно разместить в GitHub Releases.
5. Create an empty GitHub repository named webcode-ai-team, set description/topics, and make public only after reviewing the content. / Создайте пустой репозиторий webcode-ai-team, заполните описание/topics, сделайте его публичным после проверки.

Suggested commands / Пример команд (replace YOUR_USERNAME / подставьте имя пользователя):
```sh
git init --object-format=sha1 -b main
git add .
git status --short
git commit -m "Initial public release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/webcode-ai-team.git
git push -u origin main
```

No repository has been created or published by preparing this package. / Подготовка этого пакета не создавала и не публиковала репозиторий.
