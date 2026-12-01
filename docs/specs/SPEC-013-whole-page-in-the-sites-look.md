---
id: SPEC-013
title: The whole page re-built in the site's own look, with NVDA's words beside it
status: done # Stage 2.5 on 2026-12-01, see section 11; confirmed by the operator with NVDA
journeys: [JNY-010]
target: extension
created: 2026-12-01
---

# SPEC-013: The whole page, in the site's look

> The second step of JNY-010 as the operator revised it (JNY-010, backfill). Step one was the
> outline on the real page (SPEC-012). This is the re-built copy of the page "in the site's
> own colours and fonts".

> **Self-review applied (Stage 2.5, 2026-12-01).** Reviewed against `mirror.ts`,
> `mirrorPage.ts`, `follow.ts`, `highlight.ts`, `extract.ts`, `panel.ts`, and the manifest.
> Findings in section 11. Key corrections:
> 1. Style values come from the page, which is not trusted. Only a fixed list of properties is
>    copied, none of which can load anything, and each value is set through the style object,
>    one property at a time.
> 2. Fonts the page downloads cannot be used in the panel without a network request, so they
>    are not. The next font in the page's own list is shown and a note names the missing ones.
> 3. A background image or gradient is not copied, which can leave light text on a light
>    background. The row's background is then replaced by black or white, whichever the text
>    can be read on.
> 4. Rows are drawn by the existing re-built page code, one small page per row. No second
>    renderer.
> 5. What is predicted and what was heard must never be confused: a row is faded and its words
>    marked "expected" until NVDA says it.

## 1. Summary

A third way to show the live view: "Whole page, in the site's look". When the tab has been
read (the toolbar icon, as for the outline), every line NVDA is expected to say is drawn at
once as a row with two columns: on the left the words, on the right the same line re-built as
HTML and styled like the element it comes from on the page (its colour, size, weight, and
background). Rows are faded at first, because they are worked out from the page. As NVDA
speaks, the row it is on turns solid, is marked as the current one, and its left column is
replaced by NVDA's exact words. Speech that belongs to no line gets a row of its own, in the
panel's plain look, marked as not in the page reading.

The operator chose these from mock-ups on 2026-12-01: the whole page up front and dimmed;
NVDA's words in a column beside; in the panel or full tab with the closest available font.

## 2. Acceptance criteria

In the tab:

- **AC-1** In the "nvda" mode the injected script returns, with the lines, a `look`: for each
  line the text style of the element it reads (colour, font family, size, weight, style, line
  height, letter spacing, text decoration) and the background colour behind it; for a link or
  control that is drawn as a box (its own background or border), that box's background,
  border, corner radius, and padding; the names of the fonts the page has loaded itself. The
  result is plain data. Only the properties listed in section 3 are read.
- **AC-2** The element a line is styled from is the first thing the line reads that is not a
  container (as the outline picks it); for a text run, the element holding the text.

In the panel:

- **AC-3** The choice "Whole page, in the site's look" in the live view. Before a page is
  read, a hint says to press the toolbar icon on the page. After a read, one row per expected
  line, in order, each with the expected words on the left (marked "expected") and the line
  re-built on the right. All rows are faded.
- **AC-4** The right column is built by the existing re-built page code from the line's
  parts, so a heading is a heading, a link a link, a button a button. NVDA's small word tags
  are hidden there (the words are in the left column), except in a row that has nothing else
  to show (a landmark on its own).
- **AC-5** The right column takes the line's look: text style and background on the cell, the
  box on the link or control inside it. Style values are applied only from the fixed list,
  one property at a time. A value containing `url(` or `expression(` is dropped.
- **AC-6** When the text colour cannot be read on the copied background (contrast under 2 to
  1, usually because the page had an image or gradient there), the cell's background is black
  or white, whichever gives the higher contrast. Text inside a box with a fill of its own is
  not judged this way: it sits on the fill, not on the cell (found in the first render of a
  real site, where dark text on a green button turned its dark row white).
- **AC-7** When the first font of a line's list is one the page loaded itself, the panel shows
  the next available font, and a note under the controls names those fonts once and says why.
- **AC-8** As NVDA speaks: a matched row becomes solid and current (one current row at a
  time); its left column shows NVDA's exact words; when they differ from the expected ones,
  "expected:" and the expected words stay under them. Speech that matches no row is added as a
  row after the current one, in the panel's plain look, marked "not in the page reading".
- **AC-9** With "Keep the newest line in view" ticked, the current row is brought into view
  under the controls. Unticked, the view is left alone.
- **AC-10** The view needs the tab read whether or not the outline box is ticked. A new read
  replaces the rows, unless it is the same tab with the same lines (the panel reads again by
  itself after Pause or Clear), in which case the rows keep what was heard. Clear returns every row to faded and removes
  the rows added for unmatched speech.
- **AC-11** The drawing is `inert` and not a live region: it cannot be focused, clicked, or
  read by a screen reader, as for the other re-built page. "Words only" stays the accessible
  form.
- **AC-12** No new permission, no network use, nothing stored. The manifest is unchanged. No
  font or image is loaded from the page or anywhere else.

## 3. Design

### The look, read in the tab

`packages/extension/src/look.ts` (new, bundled into `extract.js`):

- `TEXT_PROPERTIES`: `color`, `font-family`, `font-size`, `font-weight`, `font-style`,
  `line-height`, `letter-spacing`, `text-decoration-line`. `text-transform` is left out: the
  lines already carry the text in its shown case (SPEC-008).
- `BOX_PROPERTIES`: `background-color`, `border-top-width`, `border-top-style`,
  `border-top-color`, `border-radius`, `padding-top`, `padding-right`, `padding-bottom`,
  `padding-left`.
- `lookOf(element)`: the text properties from the computed style. The background is the first
  background colour that is not transparent, from the element up through its composed
  parents; none found gives no background, and the panel uses its own.
- A box is taken when the element is a link, button, field, or `summary` (by tag, or
  `role="button"` or `role="link"`) and has a background colour of its own or a visible top
  border. The cell's background is then looked for from the element's parent up.
- `linesLook(lines, sources, document)`: one look per line, using `pickTargets` from
  `highlight.ts` for AC-2, and `webFonts`: the family names in `document.fonts` whose status
  is loaded or loading.

`messages.ts`: `Look`, `PageLook = { lines: Look[]; webFonts: string[] }`, and
`ExtractResult` gains `look?`. `read.ts` passes it through.

### The rows, in the panel

`packages/extension/src/sitePage.ts` (new):

- `SitePage(root)`: `show(lines, look)`, `heard(index, parts, expected?)`,
  `unexpected(parts)`, `reset()`, `clear()`, and `missingFonts` for the note.
- A row is a `div.row` with `div.words` and `div.cell`. The cell is filled by
  `new MirrorPage(cell).add(mirrorPieces(parts))`: the same code as the first re-built page.
- `applyLook(cell, look, options)`: sets the listed properties with `style.setProperty`,
  after `safe(value)`. Font size is capped at 36 pixels in the narrow side panel and left as
  it is in the full tab. The contrast check of AC-6 parses `rgb()` and `rgba()` values; a
  colour in another notation is left as it is.
- Font note: for each line, the first family of its list; when it is in `webFonts` it is
  counted as missing. The cell's `font-family` is the list without the page's own fonts, so
  the next one applies, with the panel's font last.

`panel.ts`: the read that the outline uses (`readForOutline`) becomes the read for both
features: it runs when the outline box is ticked or this view is chosen. Each utterance is
matched once (`nextRequest`, unchanged); the result goes to the outline when its box is ticked
and to `SitePage` always, so switching views loses nothing.

`panel.html`, `panel.css`: the third choice, the container (`inert`), the hint, the font note.
Two columns in the full tab and in a wide panel; under 520 pixels the words sit above the
cell.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/extension/src/look.ts` | new |
| `packages/extension/src/sitePage.ts` | new |
| `packages/extension/src/messages.ts`, `extract.ts`, `read.ts` | the look, passed through |
| `packages/extension/src/panel.ts`, `public/panel.html`, `public/panel.css` | the view |
| `packages/extension/test/look.test.ts`, `sitePage.test.ts` | new |
| `packages/extension/test/extract.test.ts`, `read.test.ts`, `manifest.test.ts` | extended |
| `packages/extension/README.md`, `docs/journeys/JNY-010-*.md` | the view; what "drawn only from what was said" means now |

Core is not changed, so there is no changeset.

## 5. Edge cases

- **Shadow DOM, slots, frames:** the styled element is a real node, so its computed style is
  right wherever it lives. The background search walks composed parents and stops at a frame's
  edge.
- **`aria-hidden`, `display: none`:** not in the reading, so no row.
- **Empty `alt` and missing `alt`:** as the first re-built page draws them; an image is a
  labelled box, never the image itself.
- **Circular `aria-labelledby`:** not affected.
- **Live regions:** an announcement that cuts in is unmatched speech, or matches its own line.
- **Visually hidden text** (a skip link): its row is styled from the hidden element, which
  usually has ordinary text style. It is drawn like any row; the outline on the page is what
  says it is not visible.
- **A line of several things** ("link A, link B"): styled from the first.
- **A list item, a table cell:** each row stands alone, so list and table structure across
  rows is not drawn; the words in the left column carry it ("list with 3 items").
- **A very long page:** every row is drawn. No limit in this version; the live list's limit of
  2000 applies to the rows added for unmatched speech.
- **The page changes and is read again:** the rows are replaced and return to faded.
- **Wording differences between screen readers:** only NVDA.

## 6. Privacy check (mandatory)

- No new permission, no network use. Fonts and images are never fetched: a downloaded font is
  replaced by the next in the list, and an image by a labelled box.
- New data crossing from the tab to the panel: style values of the page's elements. They are
  a fixed list of colour, font, border, and spacing values. None can carry page text. They
  stay in the panel's memory with the lines.
- Nothing flows the other way: this view puts nothing into the page.
- Core is untouched.

## 7. Task breakdown

- [x] This spec and its Stage 2.5 review.
- [x] `look.ts`, messages, extract, read, and tests.
- [x] `sitePage.ts` and tests.
- [x] Panel wiring, page, styles, README, journey note.
- [x] `pnpm verify`, a headless browser check on a real site, Stage 5.5, log.
- [x] The operator's check; then commit, push, PR.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1, AC-2 | text style, background from an ancestor, a box for a styled link and none for a plain one, the target of a line with a container; only listed properties; plain data from the built script | DOM | `look.test.ts`, `extract.test.ts` |
| AC-3, AC-4 | rows from lines of the recording's page: count, order, words marked expected, real heading and link in the cell, tags hidden except in a landmark-only row | DOM | `sitePage.test.ts` |
| AC-5 | properties applied from the list only; a value with `url(` dropped; the box on the control | DOM | same |
| AC-6 | white text over a dropped image gets a dark background; readable pairs are left alone; an unknown colour notation is left alone | unit | same |
| AC-7 | the page's own fonts removed from the list and named once | DOM | same |
| AC-8 | heard, current moves, exact words, "expected:" on a difference, an unmatched row after the current one | DOM | same |
| AC-9 | manual, with the tick box on and off | manual | the log |
| AC-10 | `show` again replaces rows; `reset` fades all and removes added rows | DOM | same |
| AC-11 | the container is `inert`; no `aria-live` on it or above it | DOM | `manifest.test.ts` |
| AC-12 | manifest unchanged; no `fetch`, `FontFace`, or `url(` in the two new files | unit | `manifest.test.ts`, `sitePage.test.ts` |
| all | on a real site in headless Edge; then the operator with NVDA | manual end to end | the log |

## 9. Risks & rollback

- **The drawing is taken for the page.** It is one column in reading order, without layout,
  images, or the page's own fonts when those are downloaded. The hint says so.
- **Predicted rows are taken for fact.** Faded, and labelled "expected", until heard.
- **A look that misleads.** A row styled from the first of several elements, or with a
  replaced background, differs from the page. Stated in the README.
- **Rollback:** remove the third choice and the two new files; the `look` field is optional.

### Backfill after the operator's first run (2026-12-01)

The operator ran the view and found the right column right and the left column wanting: plain
words had "lost the visualisation of what the screen reader sees". From a mock-up they chose:
the left column is what NVDA said drawn as HTML, as the first re-built page draws it (a
heading as a heading, a link as a link, with NVDA's role and state words as small tags), in
the panel's neutral look. Before a line is heard, the expected line is drawn the same way,
faded. No separate line of plain words; "Words only" keeps the transcript.

This replaces "the words on the left" in the summary and in AC-3 and AC-8: the left side is a
drawing by `MirrorPage` of the expected parts, then of NVDA's own parts once heard. A row for
unmatched speech is drawn on the left only. The tag "expected", the note "expected: ..." on a
difference, and the tag "not in the page reading" stay.

### Second backfill, the same day: one drawing, and a calm screen

With the left side drawn as HTML the operator found the view good but busy: "there is a lot
going on and it is hard to keep focused on what is highlighted", it took minutes to
understand, and the two drawings of the same line could be taken for a doubling or a bug. They
asked that what was extracted, what was expected, and what is drawn be evident. From mock-ups
they chose:

- **Three parts under headings that stay in view:** Status, NVDA said, On your page.
- **One drawing per row.** The middle column is NVDA's words, with the words it adds as small
  chips and what it read as text. Only the right column is a drawing.
- **A status word on every row:** "Expected, not heard yet", "Heard", "Heard differently",
  "Not on the page".
- **Unheard lines are one faint line of text** with no drawing. A row opens when heard.
- **The row NVDA is on** has an outline, a tinted background, and the words "NVDA is here".

This replaces the left-column drawing of the first backfill, and AC-3, AC-4, and AC-8 read
accordingly. Added: no word NVDA says is lost in the chips (a test feeds every recorded line
through them). That test found two words the parser dropped, "graphic" inside a link around
an image and Chrome's hint after an image with no alt; `mirror.ts` now keeps both on the
piece.

### Third backfill, the same day: the HTML of what NVDA said, behind a toggle

The operator ran the calmer layout on a large public site and liked it. Next step asked for:
in the "NVDA said" column, an HTML representation of what was interpreted, as an expandable
control that is closed by default. From a mock-up they chose: every row NVDA has said gets the
toggle; opened, it shows NVDA's words re-built as HTML, and when NVDA's words differ from the
expected ones, both drawings, labelled; one "Open all" control in the headings.

- The drawings are made by `MirrorPage`, as everywhere else.
- **AC-11 changes.** A toggle must be clickable, so the container can no longer be `inert` as
  a whole. Each drawing (the right-hand cell, and what a toggle opens) is `inert`; the status
  words, NVDA's words as chips, and the toggles are ordinary content. A test checks that every
  drawn heading, link, and control is inside something inert.
- **A new way for the view to feed itself, closed.** Focusing a toggle makes NVDA announce
  it, and that announcement would arrive as speech that is not the page's. A mouse press on a
  toggle therefore does not move the focus. With the keyboard the announcement is real and is
  listed, as it is for any control in the panel.
- A row said again keeps its toggle open or closed. Clear closes all.

### Fourth backfill, the same day: always shown, and inert again

The operator ran the toggle with NVDA. It worked, and showed its own flaw: "whenever we hover
to open html, it overwrites what is read". NVDA's mouse tracking reads what is under the
pointer, so going to a button in the panel produces speech, which arrives as an utterance that
is not the page's and moves the current row. Keeping the focus off the button on a mouse press
(third backfill) did not cover this: the speech comes from the pointer moving, not from focus.

Decision (operator): no button. The HTML of what NVDA said is always shown under its words,
with both drawings where the words differ.

- The toggle, "Open all", and their state are removed.
- **AC-11 is as first written again:** the container is `inert` as a whole. An inert subtree
  is not in the accessibility tree, so NVDA reads nothing from it under the keyboard or the
  mouse. A test checks the view holds no control of its own.
- Known and open: the rest of the panel (the controls, the status line, "Words only") is not
  inert, and NVDA reading it still lands in the list. A way to tell the panel's own speech
  from the page's needs the source of each utterance, which the add-on could pass on. That is
  a follow-up, not part of this spec.

## 10. Non-goals

- The page's layout: columns, grids, positions.
- Images, icons, background images, gradients.
- Loading the page's fonts.
- Drawing this view on the page itself.
- Other screen readers.

## 11. Stage 2.5 review (2026-12-01)

**HIGH, resolved in the spec**

1. *Untrusted style values.* Computed style strings come from a page that may be hostile, and
   are applied in an extension page. A value set as a whole style attribute could carry other
   properties; a `url()` could make the panel request something. AC-5: a fixed list of
   properties with no property that takes a URL, set one at a time, and a guard on the value.
2. *Fonts would need the network.* Using the page's downloaded fonts in the panel means
   fetching them, which breaks the extension's one promise. AC-7 and AC-12; the operator chose
   the closest font.
3. *A second renderer.* Building rows with new element code would duplicate `mirrorPage.ts`.
   Each cell is a small `MirrorPage`.
4. *Predicted shown as heard.* The whole page is drawn before NVDA says anything, which is
   against JNY-010's first success criterion as first written. Rows are faded and their words
   marked "expected" until heard; the journey gets a note.

**MEDIUM**

5. *Unreadable rows.* Background images are not copied. AC-6.
6. *The read was tied to the outline box.* This view needs it too. AC-10.
7. *NVDA reading the drawing.* `inert`, and not a live region. AC-11.
8. *Huge type in a narrow panel.* Font size capped at 36 pixels there.

**LOW**

9. `document.fonts` lists fonts declared and loaded; a font declared but not yet used is not
   listed and is not a problem, since no line uses it.
10. Structure across rows (lists, tables) is not drawn. Section 5.

**Privacy requirements**

| Concern | Requirement |
|---|---|
| A style value making the panel load something | AC-5, AC-12 |
| Fonts or images fetched | AC-12 |
| New data from the page | a fixed list of style values only (AC-1) |

**Gap analysis:** template complete; every AC has a test; no core change, so no changeset and
no API question; reuse confirmed (`MirrorPage`, `mirrorPieces`, `pickTargets`, `nextRequest`).
Not verifiable here: how close the result looks to a given site, which is the operator's eye.

**Verdict:** ready to implement.
