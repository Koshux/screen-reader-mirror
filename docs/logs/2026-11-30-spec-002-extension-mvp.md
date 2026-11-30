---
date: 2026-11-30
spec: SPEC-002
branch: feat/SPEC-002-extension-mvp
status: complete
---

# Log: SPEC-002, the browser extension MVP

## Decisions taken at the start (operator, 2026-11-29)

1. PRs #74, #77, and #76 (0.5.1) were merged; main at e3dd6a0.
2. The operator asked for something to open beside NVDA, since the engine had no host yet. The
   extension MVP goes first. The label-in-name mismatch spec (agreed on 2026-11-07, see the
   SPEC-007 log) waits behind it, and the design gate is deferred for this panel: it is plain,
   and the handoff design is applied in a later spec.

## What changed & why

- SPEC-002 rewritten for the current engine (`interpret()`, mismatches, the `browser` mode,
  frames, live regions), with its Stage 2.5 review. Three HIGHs in the June draft: a "Re-run"
  button in the panel cannot renew `activeTab`; `openPanelOnActionClick` stops `onClicked`
  firing, so a second press could not re-read; page text must never be parsed as HTML. The
  toolbar icon (or Alt+Shift+M) is now the one way to read a tab.
- `packages/extension`: manifest (three permissions), service worker (`action.ts`,
  `background.ts`), injected script (`extract.ts`, the engine bundled in), `read.ts` (typed
  results, never throws), `render.ts` (pure rows and wording), `panel.ts` and the panel page.
  Built with `tsup` into `dist/`, the folder to load unpacked.
- No new dependency: the Chrome calls used are declared by hand in `src/chrome.d.ts`. The
  lockfile gains only the extension's `tsup` and `typescript` entries, already in the workspace.
- `eslint.config.mjs`: the no-network rule covers the extension as well as core.
- No changeset: the extension is private and in the changeset `ignore` list.

## Tests

- `pnpm verify`: green. 215 passed and 4 expected-fail pins, 17 files (25 new tests in 5 files).
  On the first full run one core test (`mismatches.test.ts`, the every-probe sweep) timed out at
  5 s, straight after a fresh install; it passed alone and on the next full run. Not
  touched by this branch. If it recurs in CI it needs a longer timeout.
- The extension's typecheck covers `src` only, as core's does (no Node types in the repo).
- Headless browser check, a one-off script, not committed:
  - Chrome (branded) no longer loads an unpacked extension from the command line, so the check
    ran in Edge.
  - The extension loads and its service worker starts; an injection with no grant is refused
    with the browser's message; the panel page boots and shows the "press the icon" text; an
    icon press dispatched in the worker reaches the open panel through the message.
  - `dist/extract.js` run in the real page gives the issue-tracker goldens exactly in both modes
    (95 and 91 nodes, 1 mismatch).
  - The panel, given that real result through its message path, shows 91 rows and the one
    mismatch ("Looks clickable, but is not a button or link: a click handler. Row 17").
- **Not verified by the agent:** a real press of the toolbar icon in a headed window, which is
  what grants `activeTab` and opens the side panel. That is the operator's load-unpacked check.

## Self code review

Stage 5.5 on `git diff origin/main...HEAD`, 2026-11-30.

- HIGH: none.
- MEDIUM, fixed during the work: the wording "Row 6 to 7" for a range is now "Rows 6 to 7".
- LOW, kept: the function passed to `executeScript` writes the global's name as a literal,
  because the browser receives it as source text; a test ties it to `EXTRACT_GLOBAL`.
- LOW, kept: `extract.js` is 308 KB unminified (all of `aria-query` is bundled) and is injected
  on every read. Fine for an MVP; minifying needs a check that the injected function survives.
- LOW, kept: no automated test presses the real icon (above).
- Privacy: no network API in `src` or `dist` (test and lint); three permissions; page text set
  with `textContent`, with a test that feeds markup through; no URL or title read.

## State at end of session

Branch `feat/SPEC-002-extension-mvp` from `main` at e3dd6a0, pushed; PR #78 open, awaiting the
operator.

## Hand-off notes

1. Operator: `pnpm install && pnpm build`, load `packages/extension/dist` unpacked
   (README), press the icon on a real page, and try it beside NVDA. Things to look at: does the
   panel open and fill on the first press; does a second press re-read; does the "cannot be
   read" text show on `chrome://extensions`.
2. Next, in the operator's order: the same panel code as a paste-HTML web page and a
   bookmarklet (#9); the label-in-name mismatch spec; then the NVDA bridge (#72).
3. Follow-ups: a Playwright e2e for the icon press; highlight a row's element on the page;
   the designed panel from the handoff (#70).
