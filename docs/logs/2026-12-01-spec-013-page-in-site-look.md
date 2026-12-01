---
date: 2026-12-01
spec: SPEC-013
branch: feat/SPEC-013-page-in-site-look
status: complete
---

# Log: the whole page in the site's own look (SPEC-013)

## What changed & why

The second step of JNY-010 as the operator revised it: a re-built copy of the page in the
site's own colours and fonts. The operator decided on 2026-12-01 that the original plan keeps
its order, so this comes before the set-up work of JNY-011.

- **Mock-ups first.** Three questions, each with a preview. Chosen: the whole page drawn up
  front and faded; NVDA's words in a column beside each line; in the panel with the closest
  available font. The third question came from a limit found before the spec: fonts a page
  downloads cannot be used in the panel without fetching them.
- **Spec.** `SPEC-013-whole-page-in-the-sites-look.md`, with its Stage 2.5 review (four HIGH,
  resolved in the spec: untrusted style values, fonts and the network, a second renderer,
  predicted shown as heard).
- **In the tab.** `look.ts` (new): for each expected line, a fixed list of computed style
  properties of the element it reads, the colour behind it, a box for a link or control drawn
  as one, and the names of the fonts the page loaded itself. Returned with the lines.
- **In the panel.** `sitePage.ts` (new): one row per line, words on the left, the line
  re-built on the right by the existing `MirrorPage`, styled from the look. Faded until
  heard. Unmatched speech gets a marked row of its own. A third choice in the live view.
  The tab read that the outline uses now also serves this view.
- JNY-010 has a backfill note: its first success criterion is reworded, since this view draws
  before the screen reader speaks. README describes the view and its limits.
- Core is not changed. No changeset.

## Tests

- `pnpm verify`: green. 375 passed, 4 expected failures, 27 files (376 after the second round below).
- New: `look.test.ts` (8), `sitePage.test.ts` (17); additions to `extract.test.ts`,
  `read.test.ts`, `manifest.test.ts`, and a wording change in `follow.test.ts`.
- On a live site in headless Edge (one-off scripts, not committed): the built `extract.js`
  returned 72 lines with a look for each, and named the site's downloaded font. That data was
  drawn by `sitePage.ts` with the panel's style sheet and looked at as screenshots, at full
  tab width and in a 400 pixel column. The rows took the site's dark background, text
  colours, sizes, and weights; the call to action was a filled, rounded button; heard rows
  were solid, the rest faded; the current row had its marker; a row said differently showed
  both wordings; an unmatched utterance had its marked row.
- Two faults found in those screenshots and fixed:
  1. Dark text on a filled button made its dark row turn white, because the contrast check
     judged the text against the row and not against the button. AC-6 now excludes text in a
     filled box; a test pins it.
  2. Long words lines could push a row wider than the panel. The grid columns now have a
     minimum of zero.
- **Not checked:**
  - With a running NVDA, and the panel's wiring end to end (the choice, the read on choosing
    it, the row following speech, "Keep the newest line in view", Clear, the font note). The
    toolbar icon cannot be pressed from a script here.
  - Sites other than the one above. How close the result looks to a given site is the
    operator's eye.
  - Light-theme sites, pages with background images behind text (unit-tested only), frames,
    and shadow DOM.

## Self code review

Stage 5.5, 2026-12-01, on the working tree against `main`.

HIGH: none open.

MEDIUM, fixed:

1. After Pause or Clear the tab forgets its nodes and the panel reads it again on the next
   utterance. That read replaced the rows, so everything heard went back to faded. The rows
   are now kept when the same tab gives the same lines.
2. After such a re-read with changed lines, the utterance that caused it was outlined on the
   page but not marked in the new rows. It is now.

MEDIUM, kept:

3. `panel.ts` has no unit test, as before. The row logic, the look, and the matching are
   tested as their own modules.
4. A row is styled from the first of several things on its line, and structure across rows
   (lists, tables) is not drawn. Both are in the spec and the README.

LOW, kept:

5. `font-family` lists from some build tools include declared fallback faces
   ("Inter Fallback: Segoe UI"). They are treated as the page's own and skipped; the list's
   generic family then applies, which gave the right font on the site checked.
6. The contrast check reads `rgb()` and `rgba()` only. A colour in a newer notation is left
   as the page gave it.

Privacy: no network, no new permission, manifest unchanged, nothing stored. Style values from
the page are applied from a fixed list, one property at a time, with a guard against values
that could load or carry anything else; a test checks the two new files contain no code that
fetches.

## Second round: the left column (operator)

The operator ran the view with NVDA. It works, and the right column was "perfect". The left
column, plain words, had "lost the visualisation of what the screen reader sees": they asked
for what was read to be drawn in HTML.

- Mock-up shown first, three versions. Chosen: the left side drawn as HTML with NVDA's role
  and state words as small tags, in the panel's neutral look; the expected line drawn the same
  way, faded, until heard; no separate line of plain words.
- `sitePage.ts`: the left column is now drawn by `MirrorPage`, from the expected parts and
  then from NVDA's own parts once heard. A row for unmatched speech is drawn on the left only.
  Styles, the hint, the README, and a backfill section in SPEC-013 follow.
- Tests updated for the new left column and one added (18 in `sitePage.test.ts`).
  `pnpm verify`: 376 passed, 4 expected failures.
- Looked at again as a screenshot with the live site's data: the left shows a linked name
  under a "banner landmark" rule, an outlined button with "button, collapsed", a large heading
  with "heading 1", and a list rule with its item; the right is unchanged.
- Not checked: this second round with a running NVDA.

## Third round: too much going on (operator)

The operator ran the second round. It "looks really good" and is "beginning to take shape",
but there was a lot of drawing, the highlighted row was hard to keep hold of, it took a few
minutes to understand, and the same line drawn twice could look like a bug.

- Mock-ups shown first, two questions. Chosen: NVDA's words as chips with one drawing per
  row; unheard lines faint and compact. Both come with headings, a status word per row, and a
  strong mark on the current row.
- `sitePage.ts`: rows are status, NVDA's words (chips for what it adds), and one drawing.
  A line not heard is one line of plain text. The current row carries "NVDA is here".
  `panel.ts` tells the style sheet the height of the controls, so the headings stay in view
  under them, and the current row is centred when followed.
- `mirror.ts`: a link keeps that NVDA said "graphic" inside it, and an image with no alt
  keeps Chrome's hint sentence. Found by a new test that no recorded word is lost in the
  chips.
- `pnpm verify`: 379 passed, 4 expected failures.
- Looked at as screenshots with the live site's data, full tab and a 400 pixel column. Three
  faults seen and fixed: a tick on a line of its own in the current row; the "Heard
  differently" row coloured throughout by a class name shared with its note; a heading out of
  line with its column.
- Not checked: this round with a running NVDA; the headings staying under the controls while
  scrolling, which needs the real panel.

## Fourth round: the HTML behind a toggle (operator)

The operator ran the third round on eur-lex.europa.eu with NVDA and sent a screenshot: the
three columns, the status words, the chips, the outline on the page, and the current row all
working. They liked it and asked for the next step: an expandable control in the "NVDA said"
column, closed by default, that shows an HTML representation of what was interpreted.

- Mock-up shown first. Chosen: every heard row; both drawings when NVDA's words differ; an
  "Open all" control.
- `sitePage.ts`: the toggle and what it opens, drawn by `MirrorPage`. The container is no
  longer `inert` as a whole, since a toggle must be clickable; each drawing is. A mouse press
  on a toggle does not move the focus, so NVDA does not announce it and feed the view.
- SPEC-013 has a third backfill section with the change to AC-11. README updated.
- Tests: seven added for the toggle (opening, both drawings, unmatched speech, every drawing
  inert, open state kept, open all, no focus on a mouse press). `pnpm verify`: 386 passed, 4
  expected failures.
- Looked at as a screenshot with toggles open: a landmark with its link, a heading, and a
  "Heard differently" row with both drawings labelled.
- Not checked: this round with a running NVDA, including that a mouse click on a toggle adds
  no line to the list.
- Seen in the operator's screenshot and not acted on (each is its own task):
  1. Two expected lines on that site are raw markup as text (`<a href=...>`). Either the page
     has that text in it, or the engine reads something Chrome does not expose.
  2. NVDA said "subMenu" before "link"; the parser knows it only after a role word, so it is
     shown as plain text and not as a chip.
  3. Several lines there were "Not on the page" or "Heard differently" next to an unheard
     expected line for the same thing ("My EUR-Lex"). The predicted wording differs from NVDA
     on that site: a `speak()` question, with a recording to make.

## Fifth round: no button (operator)

The operator ran the toggle with NVDA: "it works now", and asked for the commit and the PR.
One problem: hovering to open the HTML "overwrites what is read", because NVDA's mouse
tracking speaks what is under the pointer and that speech moves the current row. They asked
for the HTML to be open all the time, and noted that any button would have this problem.

- The toggle and "Open all" are removed. The HTML of what NVDA said is always under its
  words; both drawings where the words differ.
- The view is `inert` as a whole again, so NVDA reads nothing from it under the mouse either.
- SPEC-013: fourth backfill section; status done. README updated.
- `pnpm verify`: 384 passed, 4 expected failures.
- Not checked with NVDA: this last change (always shown, inert again). It removes code the
  operator had running and restores the inert state the earlier rounds had.

## Self code review, on the final diff

Stage 5.5, 2026-12-01, `git diff origin/main` on the working tree before the commit.

HIGH: none.

MEDIUM, kept:

1. `panel.ts` has no unit test, as before. Its decisions and the row logic are tested in
   their own modules.
2. Speech NVDA produces from the panel's own controls still lands in the list as "Not on the
   page". Telling it apart needs the source of each utterance from the add-on. Follow-up.
3. Seen on a large public site and not acted on: expected lines that are raw markup as text;
   "subMenu" said before "link" shown as plain text; predicted wording that differs from
   NVDA's there. Each is its own task.

LOW: the two earlier review notes on font fallback names and colour notations stand.

Privacy: unchanged from the first pass. No network, no new permission, manifest unchanged.

## State at end of session

Branch `feat/SPEC-013-page-in-site-look` from `main` at de7b00c, committed and pushed; PR
open for the operator. `pnpm verify` green. Core unchanged, so no changeset.

## Hand-off notes

1. The operator reviews and merges the PR. No release follows from it (core unchanged).
2. A quick look with NVDA at the last change: the HTML under each heard row with no button,
   and the mouse over the view adding nothing to the list.
3. Follow-ups, each its own task, none started:
   - The source of each utterance from the add-on, so the panel's own speech can be left out.
   - Raw markup shown as expected text on eur-lex.europa.eu.
   - "subMenu" before a role word in the parser.
   - Predicted wording against NVDA's on that site (a recording).
4. Then JNY-011 (getting started in one step), once the operator has answered its three open
   questions.
5. Still open with the operator: whether a wording fix to `speak()` is a patch or a minor
   (ADR-0004, point 4), and whether `speak()` stays Chrome-only.
