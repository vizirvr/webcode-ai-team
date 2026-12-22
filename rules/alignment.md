# Alignment (design agents, builders, critic)

A layout looks right when its edges agree. These rules hold for every direction; the direction decides the style, not whether edges line up. `tools/shoot.mjs` measures rules 2, 3 and 5 at six widths; the rest is checked by eye.

1. **One set of content edges.** Every section shares the same left and right content lines (the container or the grid's outer columns). A block may leave those lines only on purpose: full-bleed to the screen edge, or offset by at least one grid column.
2. **No near misses.** Two blocks in the same section either share an edge exactly or differ by a clear, deliberate step (one column or gutter, at least 24 px). A 2–12 px difference reads as a mistake.
3. **Sequences span the row.** A row that reads as one sequence (a timeline, numbered steps, markers joined by a line, a progress track) is balanced against the content edges: either
   - it starts on the left content line and ends on the right one (the connector runs to the right edge, or the last step sits on it), or
   - it is centred, with equal space left and right (markers centred in equal columns, the line running from the first marker's centre to the last one's).
   A sequence that starts at the left edge and stops short of the right one is a defect.
4. **Rows of equal items fill their row.** Card rows sit on the content lines at one height. Equal columns hold equal-weight content; no column is left visibly empty.
5. **No orphan rows.** A grid of equal items doesn't end with one lonely item: choose a count that fills the rows, let the last item span, or centre the last row.
6. **Pairs align at the top.** Side-by-side text and media (splits) align their tops; a button next to text aligns to the text's first line or centre, consistently across the site. Icons sit centred on the first line of their label.
7. **One alignment per block.** Don't mix a centred heading with left-aligned text in the same block, unless the whole section is centred. Headlines broken across lines start on the same left line (no zigzag).
8. **Optical corrections.** Very large type and round or pointed shapes (O, A, arrows, circles) may need a small optical shift to look aligned; apply it to the element, never by moving its neighbours off the grid.
9. **Same gaps for the same relation.** Spacing comes from the tokens: the same relation (heading → text, card → card, section → section) uses the same gap everywhere.
10. **Deliberate asymmetry is documented.** An intentionally unbalanced composition is fine when DESIGN.md describes it: mark the container `data-align-ok`. Never use the marker to silence a real problem.

Borrowed in part from Taste Skill's "equal edges" rules (Leonxlnx/taste-skill, MIT).
