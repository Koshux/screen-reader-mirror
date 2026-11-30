---
date: 2026-11-30
spec: SPEC-012
branch: feat/SPEC-012-highlight-on-page
status: complete
---

# Log: the highlight on the real page (SPEC-012)

## What changed & why

The operator's next step after the live view: outline, on the real page, the element NVDA is
reading, with NVDA's own words in a label beside it.

- **Spec.** SPEC-012 was a draft for a different design (the whole page drawn in the panel). It
  is rewritten for the on-page highlight and renamed to
  `SPEC-012-highlight-on-the-real-page.md`. Stage 2.5 was run on it: four HIGH findings, all
  resolved in the spec (section 11). The one that changed the plan handed over from the
  session before: speech that matches no line is never written into the page, because NVDA
  also speaks other programs and tabs.
- **Mock-up.** Shown to the operator before any code. Chosen: the label beside the element;
  for a line that covers a container and something inside it, the inner element solid and the
  container dashed.
- **Core.** A new option `onNode(index, sources)` on `LinearizeOptions`, called as each node
  is added, with the element or the Text nodes of a text run. It lives on the walk's state,
  so the inner walk in `contentName` does not call it. Works through `linearize()`,
  `interpret()`, and `speak()`. README; a `minor` changeset (ADR-0004, point 2).
- **Extension, in the tab.** `highlight.ts` (new): picks containers and targets, measures
  them, places the label, and draws in a closed shadow root on one element attached to
  `html`, which is `aria-hidden`, `inert`, and never a pointer target. `extract.ts` keeps the
  sources of an "nvda" read and leaves a highlight function in the isolated world.
  `read.ts` gains `highlightTab`.
- **Extension, in the panel.** A tick box "Outline on the page what NVDA is reading" (on by
  default) and a state line under the bar. In the live view a press of the toolbar icon reads
  the tab for its lines; each utterance is matched (`matchUtterance`) and sent to the tab.
  `follow.ts` holds the decisions as pure functions (`nextRequest`, `actionFor`); the unused
  progress line is removed.
- JNY-010 has a backfill note for the changed second step. The extension README describes the
  outline and its limits.
- The local branch `feat/SPEC-012-page-follow` (the same change on an older base) is deleted,
  as the operator said it could be.

## Tests

- `pnpm verify`: green. 345 passed, 4 expected failures (they were there before), 25 files.
- New: `packages/core/test/sources.test.ts` (12), `packages/extension/test/follow.test.ts`
  (14), `packages/extension/test/highlight.test.ts` (22); additions to `extract.test.ts`,
  `read.test.ts`, `manifest.test.ts`.
- The recording (76 utterances, NVDA 2026.3.1, Chrome 158) fed through `matchUtterance`
  against `speak()` of its page: every utterance matches a line, exactly, each further on
  than the one before.
- In headless Edge, with the built `extract.js` run on `nvda-reading.html` (a one-off script,
  not committed):
  - A heading is outlined at its box; a text run is boxed by its text, not its paragraph; a
    landmark is dashed around the solid inner box; the label sits under the outline.
  - A line below the window gets the label at the bottom edge with "Below the view"; the page
    did not scroll.
  - The overlay is shown as a popover (top layer), has no pointer events, and a click point on
    the outline still hits the heading under it. With a modal dialog open, the request still
    draws.
  - Chrome's accessibility tree: the exposed nodes are identical with the overlay shown. The
    overlay adds two ignored `div` nodes, which are not given to a screen reader, and they are
    gone after a clear.
- **Not checked:**
  - With a running NVDA. Whether NVDA's reading is undisturbed by the overlay is inferred from
    Chrome's tree, not heard.
  - The panel's wiring (`panel.ts`) end to end in a browser: the toolbar icon cannot be
    pressed from a script here. It is type-checked, and its decisions are unit-tested in
    `follow.test.ts`, but Pause, Clear, Disconnect, and the tick box clearing the outline have
    not been seen working.
  - That the overlay is drawn above a modal dialog. It draws without error; no screenshot was
    taken.
  - Frames and shadow DOM in a real browser (unit-tested only).

## Self code review

Stage 5.5, 2026-11-30, on the working tree against `main`.

HIGH: none open.

MEDIUM, fixed:

1. After Pause, Clear, or Disconnect the tab forgets the page's nodes, so the next line
   answers "stale" and needs a new read. With the three second limit that read could be
   skipped and lines missed. `clearOutline` now resets the limit.

MEDIUM, kept:

2. AC-12 and the carrying out of AC-13 live in `panel.ts`, which has no unit test (as before
   this change). The decisions are tested as pure functions; the glue is the operator's check.
3. A match by likeness puts NVDA's differing words (up to 40 percent of them) in the label.
   The label is in a closed shadow root in the isolated world, which the page cannot open.

LOW, kept:

4. A layout change without a scroll or resize leaves the outline in place until the next
   utterance.
5. `highlight.test.ts` catches the closed shadow root by wrapping `attachShadow`; the product
   code has no test hook.

Privacy: no network, no new permission, manifest unchanged, nothing stored. Core gains one
callback and no global.

## Second round: works on one site, not on another (operator)

The operator ran it: the outline was right on shop.abovebored.mt and absent on jameslanzon.com.

- Checked in headless Edge on jameslanzon.com with the built `extract.js`: 72 lines read; 13
  drawn in the first window, 58 placed as below the view, 1 as not visible (the skip link);
  nothing stale after eight seconds; no mutations; the overlay shown in the top layer. Neither
  site sends a content security policy. So the in-tab part works there.
- Not reproduced: the failure itself. It needs the panel, the icon, and NVDA.
- Most likely cause, from reading `panel.ts`: the panel kept following the tab the icon was
  last pressed on. After a switch to another tab, speech was matched against the first tab's
  lines and nothing said so. Fixed: the side panel follows the tab in front (`tabs.onActivated`,
  no permission needed), and the line under the bar counts matched and unmatched utterances
  and gives a hint after four misses in a row. SPEC-012 AC-11 revised, AC-15 added, section 12.
- If the outline is still absent there with the count showing matches, the cause is
  elsewhere; if the count shows no matches, the predicted lines differ from NVDA's words on
  that page, which is a `speak()` wording question with a recording to make.
- `pnpm verify` green after the change (count in the summary to the operator).

## Operator's check

After the second round the operator ran it again with NVDA and reported that it works on both
sites, and asked for the commit and the PR. Not reported in detail: Pause, Clear, the modal
dialog case, frames, and shadow DOM.

## State at end of session

Branch `feat/SPEC-012-highlight-on-page`, committed and pushed; PR open for the operator's
review. `pnpm verify` green (348 passed, 4 expected failures).

## Hand-off notes

1. The operator reviews and merges the PR. The "Version Packages" PR that follows carries a
   minor release of `screen-reader-mirror` (the `onNode` option) and needs its CI run approved.
2. Next spec: the re-built copy of the page in the site's own colours and fonts.
3. Still open with the operator: whether a wording fix to `speak()` is a patch or a minor
   (ADR-0004, point 4), and whether `speak()` stays Chrome-only.
