---
date: 2026-11-30
spec: SPEC-011
branch: feat/SPEC-011-live-mirror
status: complete
---

# Log: SPEC-011, the mirror drawing from NVDA's live words

## Why (operator, 2026-11-30)

Asked how far the project is from its goal, the operator named the largest missing piece: tie
the real speech to "a re-built HTML version of the screen reader output", to "mirror visually
what the SR is interpreting", as the design handoff's Preview and MirrorView show. Asked which
of two behaviours they meant, they chose both, this one first: the page drawn from the speech
itself. The whole-page drawing with a moving highlight is the next step.

## What changed & why

- `packages/extension/src/mirror.ts` (new): reads one utterance's announcements into pieces
  (landmark, container start and end, heading, link, button, image, field, check box,
  separator, text) and tracks the indent of lists and regions.
- `render.ts`: `renderMirrorRow`. `panel.html`, `panel.ts`, `panel.css`: a choice in the live
  view between the drawing (default) and the words, both kept up to date.
- JNY-010, SPEC-011, extension README.

The drawing uses no real heading, link, button, or input: text in styled boxes only, so NVDA
reading the panel is not given a second page, and nothing in it takes focus.

## Process note

The parser and the drawing were written the same evening as the journey and spec, alongside
them, not strictly after. The SDLC order is spec first. The spec states this, and its review
section lists what the review changed in the code (blank announcements kept; "out of edit" not
counted as leaving a list).

## Tests

- `pnpm verify`: green, 287 passed and 4 expected-fail pins, 22 files (16 new tests).
- The parser is tested on lines NVDA really said: the recording in core's fixtures. For every
  one of its 76 lines, every word of the page appears in the drawn row.
- End to end in headless Edge (built extension, real helper, 24 sample lines taken from the
  recording and the operator's page): 24 rows drawn, 24 words rows kept, nothing focusable in
  the drawing, the choice switches between them. A screenshot was looked at: landmarks as
  rules, headings large with their level, links underlined, a nameless button and an image
  with no alt flagged.
- Not checked: on screen with a running NVDA (the operator's check); NVDA in another language.

## Self code review

Stage 5.5, 2026-11-30. HIGH: none open (two found and fixed while writing, in SPEC-011 §11).
LOW, kept: a link or button whose content spans several announcements takes only the first as
its text; the indent can drift when reading out of order, and Clear or a landmark resets it;
the word list is English and default settings only, with plain text as the fallback.

## State at end of session

Branch `feat/SPEC-011-live-mirror` from `main`, pushed; PR open. No changeset (extension only).

## Hand-off notes

1. Step two, agreed: the whole page drawn up front (from reading the tab) with a highlight
   that follows NVDA's real speech. It needs the real words matched to nodes; core's `speak()`
   lines, which carry node ranges, are the likely key.
2. The NVDA add-on (local folder `screen-reader-mirror-nvda`, version 0.1.1) works in the
   operator's NVDA; it waits for the operator to create its repository.
3. The panel's status messages still say "helper" and "terminal".
