---
date: 2026-11-30
spec: SPEC-009
branch: feat/SPEC-009-nvda-reading
status: complete
---

# Log: SPEC-009, `speak()`, what NVDA says line by line

## What changed & why

The operator's goal (2026-11-30): the tool must show every word the screen reader utters. The
operator recorded NVDA 2026.3.1 in Chrome 158 on the reference page; PR #81 (merged) holds the
recording, the rules read from it (SPEC-009 §3, R1 to R24), and the Stage 2.5 review.

- `packages/core/src/stream.ts` (new): the internal event stream, enter and exit for every
  element the walk visits, text, and line break.
- `linearize.ts`: `walkTree` fills the stream when asked (`walkWithStream`, internal). Text
  that the flat reading folds into a name is in the stream; text Chrome drops (the label of a
  check box) is not. With the stream off, nothing changes.
- `packages/core/src/profiles/nvda.ts` (new): turns the stream into lines. Entry words, exit
  words that wait for the next line, lines at blocks and `<br>`, the wrap at 100 characters,
  white space as Chrome gives it, list markers, the flex rule.
- `packages/core/src/speak.ts` (new) and `index.ts`: `speak()`, `SpeakOptions`, `Spoken`,
  `SpokenLine`.
- README section with the limits, ADR-0004 (the new names are in the contract), `minor`
  changeset.

No dependency added. Nothing copied from NVDA's code: the words come from the recording.

## Tests

- `pnpm verify`: green. 242 passed and 4 expected-fail pins, 19 files (19 new tests in
  `speak.test.ts`).
- AC-2: `speak()` on the whole reference page equals the recording on all 76 lines, parts
  included, with no exceptions listed, and `unrecorded` is empty. It matched on the first run,
  which says the rules were read well from the recording; it does not say they hold on other
  pages.
- AC-3: each `data-case` of the page against its stretch of the recording. AC-3b: a table and
  tabs are read as content and listed. A password value is never in the output.
- Changed existing tests: the bundle size limit in `dist-smoke.test.ts` goes from 64 to 96 KiB
  (the bundle is about 72 KiB unminified) and its export list gains `speak`; the every-probe
  sweep in `mismatches.test.ts` gets a 30 s limit, since the new page adds cases and it passed
  5 s only when the machine was idle.
- Not run: `pnpm ax:compare`. `linearize()` and `interpret()` output is unchanged (the stream
  is off for them, and every existing golden and probe test passes untouched).
- Not checked: any page other than the reference page; NVDA in Firefox or Edge; other NVDA
  versions or settings.

## Self code review

Stage 5.5 on `git diff origin/main...HEAD`, 2026-11-30.

- HIGH: none.
- MEDIUM, kept and stated in the README: field values are in the words, as NVDA reads them. A
  password field's value is left out and the field is listed in `unrecorded`.
- LOW, kept: two `<br>` in a row give no blank line (not recorded). An image with the `img`
  role and no name always gets Chrome's "Unlabelled graphic" words, also when it is an SVG
  (not recorded). `countItems` scans forward once per list.
- LOW, kept: in `scripts/nvda-log.mjs`, a line read again with different words replaces the
  lines after it. Right for a static page, which the reference page is.
- Privacy: no network. `new URL()` is used to compare a link's address with the document's;
  neither is put in the output.

## Decisions made by the agent, for the operator to confirm

1. `speak()` has no `browser` option and always reads the tree as Chrome gives it (SPEC-009
   §11, finding 1). This narrows SPEC-006's note that a profile does not pick a browser.
2. ADR-0004 point 4 says changing a profile's phrasing is a minor. A correction that brings
   `speak()` closer to a recording reads more like point 3 (interpretation, a patch). The ADR
   text was not changed on this point; it needs the operator's call before the first such fix.

## State at end of session

Branch `feat/SPEC-009-nvda-reading`, from `main` with `main` merged in after PR #81 landed;
pushed, PR open. The extension panel's "NVDA (in Chrome)" choice (AC-6) is the next PR.

## Hand-off notes

1. Operator: review and merge the PR; a Version Packages PR follows (0.6.0).
2. Next: AC-6, the panel choice, so the words show beside NVDA on any page, including the
   operator's portfolio and the local ERP (nothing from the ERP is to be committed).
3. A second recording page for the guesses listed in SPEC-009 §3 under "to record next", and
   for tables, which real pages will hit first.
4. Then, as before: the label-in-name mismatch spec, the web page and bookmarklet, the bridge.
