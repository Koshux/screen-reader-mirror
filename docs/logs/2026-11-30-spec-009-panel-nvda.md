---
date: 2026-11-30
spec: SPEC-009
branch: feat/SPEC-009-panel-nvda
status: complete
---

# Log: SPEC-009 AC-6, the panel's "NVDA (in Chrome)" choice

## What changed & why

The operator merged `speak()` (PR #82) and asked for it in the extension panel, so the words
show beside NVDA on any page.

- `messages.ts`: `Mode` gains `"nvda"`; `ExtractResult` may carry `spoken` (the lines, the
  recording they were checked against, the unrecorded roles; not the nodes, which are sent once
  in the interpretation).
- `extract.ts`: in the nvda mode it returns `speak()`'s lines with Chrome's interpretation, so
  the mismatches beside the words are Chrome's too.
- `render.ts`: `renderLines` (one list item per line, the engine's words as text),
  `spokenSummaryText`, `unrecordedText`; `renderMismatches` links to lines when lines are shown.
- `panel.html`, `panel.ts`, `panel.css`: the third choice; a standing note that the words are
  worked out, not captured; a warning line when the page uses roles with no recorded words.
- Extension README: the "Beside NVDA" steps now use the new choice.

The default stays the W3C reading (operator's decision of 2026-11-30). No core change, so no
changeset (the extension is not published to npm).

## Tests

- `pnpm verify`: green. 248 passed and 4 expected-fail pins, 19 files (6 new tests).
- Real browser: the built `dist/extract.js`, run in headless Chrome 158 on the reference page
  opened from disk, returns 76 lines that equal the recording, parts included, with nothing
  unrecorded. This is the first check of `speak()` with Chrome's own computed styles; the unit
  tests use the test DOM.
- Sanity run on the operator's public portfolio (one page, nothing stored in the repo): 75
  lines, nothing unrecorded, no error. The lines were not compared with NVDA.
- Not checked: the panel on screen (the operator's sign-off, as for every UI change); Edge.

## Self code review

Stage 5.5 on `git diff origin/main...HEAD`, 2026-11-30.

- HIGH: none.
- LOW, fixed: a mismatch with an empty range matched the line around it; it now matches none.
- LOW, kept: the nvda mode walks the page twice (`speak()` and `interpret()`).
- Privacy: no network, no new permission. Page text is set as text, never parsed as HTML
  (tested with markup in a line).

## State at end of session

Branch `feat/SPEC-009-panel-nvda` from `main` at e5e08c6, pushed; PR open.

## Hand-off notes

1. Operator: merge, then `pnpm build`, reload the extension at `chrome://extensions`, choose
   "NVDA (in Chrome)", and compare with NVDA's Speech Viewer on the portfolio and the ERP.
   Differences found there are the input for the next recording page.
2. Next: a second recording page (tables first, then the guesses in SPEC-009 §3).
3. Still open from PR #82: the two decisions (no `browser` option on `speak()`; whether a
   wording fix is a patch or a minor under ADR-0004).
