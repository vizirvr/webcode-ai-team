---
name: content-writing
description: Rules and process for writing website copy in Russian or English from a brief without inventing facts: infostyle, structure by visitor questions, headlines, CTAs, microcopy, and the [needs data] protocol. Use in phase 1 (copywriter) and whenever page text is written or edited.
---

# Content writing

Copy is design material. Generic copy makes generic blocks, and real facts are what make a page unique. Inspired by wshobson `avoid-ai-writing` (MIT) and the Russian infostyle school (М. Ильяхов, «Пиши, сокращай»).

## Process
1. Read `brief.md` and `content/sitemap.md`. For each section, note the visitor question it answers.
2. List the facts available for it (numbers, names, stories, prices, guarantees, addresses). Facts come only from the brief.
3. Write the section answering the question with those facts. If a fact is missing, write `[needs data: what exactly is needed]` and add it to `content/needs-data.md` with the page and section.
4. Re-read each page aloud in your head. Cut every sentence that would fit any competitor's site.

## Rules
- Concrete over abstract: «Диагностика подвески за 40 минут, 1 500 ₽», not «Быстрая и качественная диагностика».
- Banned filler (ru): индивидуальный подход, команда профессионалов, широкий спектр услуг, высокое качество, доступные цены, многолетний опыт (without a number), под ключ (without a scope), лидер рынка, инновационный. (en): seamless, cutting-edge, tailored solutions, world-class, unlock, elevate, empower.
- Active verbs; subject does the action. Short paragraphs: 1–3 sentences.
- Headlines say what the visitor gets or learns. No puns unless the brand voice is playful.
- Buttons say what happens next and keep that name through the flow: «Записаться на диагностику» → success «Вы записаны на диагностику…».
- Numbers: real ones, with units, and where they come from if the visitor might doubt them.
- Errors explain what went wrong and how to fix it, in the site's voice. They never blame the visitor.
- Legal and consent texts come from the owner. Placeholder legal text is marked `[needs data: privacy policy text from the owner]`.
- No em-dash chains, no rhetorical questions in a row, no "In a world where…" openings, no triplets of adjectives.

## Output format (`content/<page>.md`)
```markdown
# <Page title>  (url: /path)
meta-title: …  (≤ 60 characters)
meta-description: …  (≤ 155 characters)

## <section id> — answers: "<visitor question>"
variant hint: <catalog/sections variant, optional>
Headline: …
Text: …
Items: (if a list)
Action: <button text> → <what happens>
```
