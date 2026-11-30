---
id: SPEC-011
title: The mirror drawing, a re-built page from NVDA's live words
status: implemented
journeys: [JNY-010]
target: extension
created: 2026-11-30
---

# SPEC-011: The mirror drawing

> Step one of two agreed with the operator on 2026-11-30: draw the page from the real speech
> itself. Step two (the whole page drawn up front, with a highlight that follows the speech) is
> a later spec.

> **Review applied (2026-11-30).** Checked against `panel.ts`, `render.ts`, `live.ts`, the
> handoff's `MirrorView.dc.html` and `MirrorPanel.dc.html`, and the recording in core's
> fixtures. Findings in §11. Process note: the parser and drawing were written the same
> evening as this spec, alongside it and not after it; the log records that.
> 1. The re-built page is kept away from focus and from screen readers (`inert`), or NVDA would
>    read the panel as a second page and feed the view its own output. The first version did
>    this by drawing with text only; the operator expected real HTML, and `inert` allows it.
> 2. A blank announcement is kept, since it is how NVDA marks an empty control.
> 3. Unknown words are drawn as text, never dropped.

## 1. Summary

In the live view (SPEC-010) each thing NVDA says is also drawn as what it described: a landmark
as a labelled rule, a heading as large text, a link as underlined text, a button as an outlined
chip, a field as a box with its value, an image with no alt as a dashed box. The pieces come
from NVDA's announcements alone. The words-only list stays, one choice away.

## 2. Acceptance criteria

- **AC-1** The live view has a choice, "Mirror, drawn from its words" (the default) and "Words
  only". Both lists are kept up to date, so switching loses nothing. Pause, Clear, and the
  2000-item limit apply to both.
- **AC-2** `mirrorPieces(parts)` turns one utterance into pieces: landmark (with its name),
  container start (region, grouping, list with its size, block quote, figure, caption), container
  end, heading (with its level and whatever is inside it), link (with "same page", "visited",
  "current page"), button (with its kind and states), image, image with no alt, field (name,
  states, value), check box and radio button (checked or not), separator, and plain text. It is
  checked against every kind of line in the recording of NVDA 2026.3.1.
- **AC-3** What is inside a list, region, group, quote, or figure is inside its element, and
  "out of ..." closes it. An "out of ..." for something not open changes nothing, and a
  landmark closes whatever is open.
- **AC-4** Nothing is lost. An announcement that is not one of the words the parser knows is
  drawn as plain text in its place. For every line of the recording, every word of the page
  appears in the drawn row.
- **AC-5** (rewritten 2026-11-30 after the operator's first use: "I expected an html output")
  The re-built page is real HTML: a heading NVDA announced is an `h1` to `h6`, a link an `a`,
  a list a `ul` with one `li` per line read inside it, a button a `button`, a field an `input`,
  `select`, or `textarea` holding its value, a check box an `input`, a landmark a `header`,
  `nav`, `main`, `aside`, or `footer`, a region a `section`, a group a `fieldset`. Containers
  nest as NVDA enters them and close where it says "out of ...". It is shown in the panel's own look (large
  headings, underlined links, outlined controls), which the operator preferred to a white,
  unstyled page: a re-built page on an unfamiliar background does not read as a mirror. Its container is `inert`:
  nothing in it can be focused or clicked, and a screen reader does not read it, so NVDA cannot
  feed the view its own output. The words list is the accessible form of the same content.
  Page text is set as text, never parsed as HTML. It is not a live region (SPEC-010 AC-6).
- **AC-6** A button or control announced with no name, and an image announced with no alt, carry
  a visible flag ("no name", "no alt").

- **AC-7** (added 2026-11-30, from the operator's first use) The live view's controls (pairing
  code, Connect, Pause, Clear, the view choice) stay in view while the list grows. New lines
  bring the newest line into view only while "Keep the newest line in view" is ticked and the
  reader is at the end of the list; after scrolling back, the view stays where it is.
- **AC-8** (added 2026-11-30) "Open in a full tab" opens the live view in a browser tab, wide,
  with the set-up text hidden. A connected panel hands its pairing code to the tab, between the
  extension's own pages and in memory only, and stops listing, so there is one list at a time.

## 3. Design

- `packages/extension/src/mirror.ts`: `mirrorPieces(parts)` and the `Piece` type. Pure. The words it knows are NVDA's English ones: those recorded for SPEC-009
  and those seen in the operator's logs. It is the reverse of core's `profiles/nvda.ts`, and
  shares no code with it: one writes NVDA's words from a page, the other reads them back.
- `mirrorPage.ts`: `MirrorPage`, which builds the HTML: `add(pieces)` per utterance, with a
  stack of the containers now open; `clear()`.
- `panel.ts`, `panel.html`, `panel.css`: the choice, the second list, the styles. The shapes
  follow the handoff's `MirrorView.dc.html` (landmark label over a rule, heading with its role
  beside it, control as an outlined chip, image with no alt as a dashed box, link with "link"
  beside it). The colours are the panel's existing ones; the designed panel (#70) is not part
  of this.

How an utterance is read, in short:

- "X landmark" takes the announcement before it as its name. So do "region" and "grouping".
- "heading", "level N": the rest of the utterance is the heading's line.
- "link", with "visited" and "same page" before it and "current page" after: its text is the
  next announcement. When none follows, the text before it is its name, which is the order
  NVDA uses on Tab ("Skip to content", "link").
- A button, an image, a check box: the same rule for the name. A blank announcement means it is
  empty.
- "edit" and "combo box" take the text before them as the name and the announcement after
  their states as the value.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/extension/src/mirror.ts` | new |
| `packages/extension/src/mirrorPage.ts` | new: the HTML builder |
| `packages/extension/src/panel.ts`, `public/panel.html`, `public/panel.css` | the choice and the drawing |
| `packages/extension/test/mirror.test.ts` | new |
| `packages/extension/README.md` | the view, and what it does not claim |

## 5. Edge cases

- **Speech from other programs, or roles with no drawing** (tabs, menus, trees): plain text.
- **NVDA not in English, or with other verbosity settings:** the words are not recognised and
  everything is plain text. Nothing is lost; nothing is drawn wrongly.
- **A link or button that spans several announcements:** only the first is taken as its text;
  the rest follow as text.
- **Reading out of order** (Up Arrow, quick keys, Tab): rows appear in the order spoken. The
  indent can drift when a list is left without NVDA saying so; a landmark or Clear resets it.
- **Shadow DOM, frames, `aria-hidden`, `alt`, `aria-labelledby`, live regions:** not this
  spec's concern; the words come from NVDA.

## 6. Privacy check (mandatory)

No network beyond SPEC-010's one connection. The drawing shows what the words list already
shows, in memory only. No new permission.

## 7. Task breakdown

- [x] Parser, drawing, the choice in the live view, tests, README, log.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | both lists fill; switching hides one; seen in a real browser | manual end to end | the log |
| AC-2 | each kind of line, from the recording | unit | `packages/extension/test/mirror.test.ts` |
| AC-3 | nested lists; never below zero; a text area's "out of edit"; a landmark | unit | same |
| AC-4 | unknown words; every recorded line keeps every page word | unit, DOM | same |
| AC-5 | real elements for each kind; nesting and closing; markup in speech stays text; the container is `inert` | DOM | same, `manifest.test.ts` |
| AC-6 | "no name" and "no alt" flags | DOM | same |
| AC-7, AC-8 | the bar holds the controls and is sticky (page test); Pause in view after 60 lines, scroll kept after scrolling back, the tab takes over the connection (real browser) | DOM; manual end to end | `manifest.test.ts`; the log |

## 9. Risks & rollback

- **Risk: it reads as the real page.** It shows only what was spoken, in spoken order. The hint
  above it says so.
- **Risk: a word list that goes stale.** NVDA can change its wording. The effect is plain text
  where a drawing was, never a wrong drawing.
- **Rollback:** remove the choice and `mirror.ts`; the words list is untouched.

## 10. Non-goals

- The whole-page drawing with a moving highlight (next spec).
- Linking a drawn piece to its element on the page.
- Other screen readers and languages.

## 11. Review (2026-11-30)

**HIGH, resolved**

1. *A fake page for assistive technology.* Real `<h2>`, `<a>`, `<button>` in the panel would
   be announced and reachable, and would feed NVDA's speech back into the view. AC-5: the
   container is `inert`.
2. *The empty button.* Dropping blank announcements made "button", " ", "Item after..." draw a
   button named by the text after it. Blank announcements are kept and mean "empty".

**MEDIUM**

3. *"out of edit"* after a text area would have reduced the indent of a list it sat in. Only
   exits of things that indent are counted.

**LOW**

4. The parser lives in the extension, not core: it is presentation of live speech, and keeping
   it out of the published API avoids a promise about its shape.

**Verdict:** implemented; see the log.
