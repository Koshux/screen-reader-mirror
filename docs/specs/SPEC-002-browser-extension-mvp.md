---
id: SPEC-002
title: Browser extension MVP, the live reading in a side panel
status: implemented # feat/SPEC-002-extension-mvp; draft | spec-reviewed | in-progress | done | superseded
journeys: [JNY-002]
target: extension
created: 2026-06-15
---

# SPEC-002: Browser extension MVP

> **Rewritten 2026-11-29.** The June draft predates the engine. Since then core gained the
> composed tree and frames (SPEC-003), live regions (SPEC-004), `interpret()` with mismatches
> (SPEC-005), and the `browser` option (SPEC-006, SPEC-007). The operator asked on 2026-11-29 for
> a working MVP to open beside NVDA, ahead of the design gate: this panel is plain and functional,
> and the designed UI from `docs/design/` is applied in a later spec. Tracks issue #7.

> **Self-review applied (2026-11-29, Stage 2.5).** Reviewed against `main` at e3dd6a0.
> 1. HIGH: the draft relied on `activeTab` plus a "Re-run" button in the panel. A click inside a
>    side panel does not grant `activeTab`, and the grant ends when the tab moves to another
>    origin, so re-running after a navigation would fail silently. The toolbar icon (or its
>    keyboard shortcut) is now the one way to grant access; it reads the tab each time it is
>    used, and the panel says so when a read is refused (AC-7).
> 2. HIGH: the draft used `setPanelBehavior({ openPanelOnActionClick })`, under which
>    `action.onClicked` never fires, so a second click could not re-read. The service worker
>    handles `action.onClicked` itself and calls `sidePanel.open`.
> 3. HIGH (privacy): the panel shows text taken from the page. AC-8 requires every string to be
>    set as text, never parsed as HTML, with a test that feeds markup through it.
> 4. MEDIUM: the panel could miss the service worker's message while it is still loading. The
>    panel reads the active tab once on load; the message only matters when it is already open.
> 5. MEDIUM: no new dependency. `@types/chrome` is replaced by a small ambient declaration of
>    the six calls used; the build reuses `tsup`, already in the workspace.
> 6. LOW: the draft's Playwright e2e is dropped for the MVP. The logic sits in pure modules
>    tested with happy-dom, the built content script is run against a fixture, and the operator
>    does the load-unpacked check (testing rules: agents do not self-certify UI).
> 7. Reuse confirmed: the panel calls `interpret()` and renders its output; it computes no role,
>    name, or mismatch of its own.

## 1. Summary

A Chrome and Edge Manifest V3 extension for JNY-002. Pressing its toolbar icon opens a side
panel that lists what a screen reader is given for the page in the current tab: each item's role
and accessible name in reading order, the flags and live-region set-up from core, and the
visual-versus-semantic mismatches. The reading is computed in the tab from the live DOM by the
bundled `screen-reader-mirror` engine. Nothing leaves the machine. A developer can run NVDA with
its Speech Viewer beside the panel and compare the two by eye.

## 2. Acceptance criteria

- **AC-1** Pressing the toolbar icon, or its shortcut (Alt+Shift+M by default), opens the side
  panel and reads the active tab.
- **AC-2** The panel lists the result of core `interpret(document.body, options)` for the tab's
  current DOM, one row per node in order: its index, its role (with "level N" for a heading),
  and its name. A text run shows as text.
- **AC-3** Pressing the icon again, with the panel open, reads the active tab again, so content
  added by script or revealed by interaction appears (JNY-002).
- **AC-4** Flags are shown in words on their row: no accessible name, image with no alt
  attribute, frame that cannot be read. A live region's row shows its politeness and whether it
  is atomic.
- **AC-5** Each mismatch is listed with its kind and signals in plain words and the row range it
  covers, and the rows in that range are marked. The panel says mismatches are guesses.
- **AC-6** A mode control offers "W3C specifications" (default) and "Chrome". The chosen mode
  is passed to core as `browser`, shown in the panel's summary line, remembered between sessions,
  and changing it reads the tab again when access is still granted.
- **AC-7** When the tab cannot be read (a browser page, the Web Store, a tab the icon has not
  been pressed on, a page that navigated away), the panel says so and says to press the icon on
  that tab. When the engine throws, the panel shows the error text. Neither case leaves a stale
  list on screen without saying it is stale: the list is cleared.
- **AC-8** No network access and least privilege. The extension's code contains no `fetch`,
  `XMLHttpRequest`, `WebSocket`, `sendBeacon`, or remote import. The manifest asks for
  `activeTab`, `scripting`, and `sidePanel` only: no host permissions, no `debugger`, no `tabs`,
  no `storage`. Text from the page is inserted as text only, never as HTML.
- **AC-9** The panel is itself usable with a screen reader: a heading, a labelled mode control,
  an ordered list, and a status line (`role="status"`) that announces "Read N items" or the
  reason a read failed.

## 3. Design

Four small pieces in `packages/extension`:

1. **Service worker** (`src/background.ts`). On `chrome.action.onClicked` it calls
   `chrome.sidePanel.open({ windowId })` straight away (the call needs the user gesture), then
   sends `{ type: "read", tabId }` with `chrome.runtime.sendMessage`, ignoring the error when no
   panel is listening yet. The click grants `activeTab` for that tab.
2. **Content script** (`src/extract.ts`), built as one self-contained file with the engine
   bundled in. It defines one function on the isolated world's global object, which runs
   `interpret(document.body, mode === "chrome" ? { browser: "chrome" } : {})` and returns
   `{ ok: true, interpretation }` or `{ ok: false, error }`. It is injected on demand with
   `chrome.scripting.executeScript({ files })`, then called with a second `executeScript({ func,
   args })`. Top frame only: core reads same-origin frames itself and flags the rest
   `unreachable`.
3. **Read** (`src/read.ts`). `readTab(api, tabId, mode)` wraps the two calls and maps every
   failure to a typed result: `refused` (the browser rejected the injection), `failed` (the
   engine threw), or `ok`. It takes the API as an argument, so tests pass a fake.
4. **Panel** (`public/panel.html`, `public/panel.css`, `src/panel.ts`, `src/render.ts`).
   `render.ts` is pure: it turns an `Interpretation` into DOM with `createElement` and
   `textContent`, and holds the wording for flags, mismatch kinds, and signals. `panel.ts` is the
   glue: on load it finds the active tab with `chrome.tabs.query({ active: true, currentWindow:
   true })` (the tab id needs no permission) and reads it; on a `read` message it reads that tab;
   on a mode change it reads the last tab again. The mode is kept in the panel page's
   `localStorage`, with the default when storage is unavailable.

The output is plain data (SPEC-001), so it crosses from the tab to the panel as it is.

### Wording

Roles and names are shown as core gives them: no screen-reader phrasing (that is #10). Mismatch
kinds read as "Looks like a heading", "Looks like a table", "Looks clickable, but is not a
button or link", "Field without a label". Unknown kinds and signals are shown as their
identifier, since core may add values in a minor release.

### Build

`tsup` with three entries: `background` (ESM), `panel` (IIFE), `extract` (IIFE, all dependencies
bundled). `public/` is copied to `dist/`, which is the folder to load unpacked. The workspace
build runs core first.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/extension/public/manifest.json` | MV3: action, side panel, service worker, command, three permissions |
| `packages/extension/public/panel.html`, `panel.css` | the panel page |
| `packages/extension/src/background.ts` | open the panel and ask for a read on icon press |
| `packages/extension/src/extract.ts` | injected: run `interpret`, return plain data |
| `packages/extension/src/read.ts` | inject and call, typed results |
| `packages/extension/src/render.ts` | pure rendering and wording |
| `packages/extension/src/panel.ts` | glue |
| `packages/extension/src/chrome.d.ts` | ambient types for the calls used |
| `packages/extension/test/*.test.ts` | see the test plan |
| `packages/extension/package.json`, `tsconfig.json`, `tsup.config.ts` | build, typecheck |
| `packages/extension/README.md` | load unpacked, use beside NVDA, limits |
| `eslint.config.mjs` | the no-network rule also covers `packages/extension` |

## 5. Edge cases

- **Shadow DOM / slots, frames:** handled by core. A closed shadow root is not read (the
  extension could supply one later through `getShadowRoot`; not in the MVP).
- **Cross-origin iframes:** shown as a `document` row with "frame cannot be read".
- **`aria-hidden` / `display:none`:** left out by core.
- **Empty `alt=""` vs missing `alt`:** as core; the missing one is flagged in words.
- **Circular `aria-labelledby`:** core.
- **Live regions:** shown as set up at the moment of reading. The panel does not watch the page.
- **Verbosity profiles:** none; neutral wording.
- **Very large pages:** the list is rendered in one pass. No virtualisation in the MVP.
- **The panel stays open while the user switches tabs:** it keeps showing the last tab read.
  The summary line names nothing from the page (no URL or title is read or kept), so it says
  "the last tab read"; pressing the icon reads the tab in front.

## 6. Privacy check (mandatory)

No network I/O anywhere in the extension (AC-8), enforced by ESLint and a test that scans the
sources and the built files. Page content is read in the tab, passed to the panel in memory, and
shown; it is not stored (only the mode is kept in `localStorage`), logged, or sent. The page's
URL and title are never read. Permissions are the three in AC-8; `activeTab` gives access to one
tab only after the user presses the icon there. Page text is rendered with `textContent`, so
markup in a name cannot run in the extension's page.

## 7. Task breakdown

Branch `feat/SPEC-002-extension-mvp` from `main` at e3dd6a0.

- [x] Package set-up: `tsup`, `tsconfig`, ambient Chrome types, ESLint rule.
- [x] `extract.ts`, `read.ts`, `render.ts`, `panel.ts`, `background.ts`, manifest, panel page.
- [x] Tests per the plan; `pnpm verify`.
- [x] Run the built `extract.js` in headless Chrome on a real-page fixture and compare with
      core's golden.
- [x] README with load-unpacked and NVDA steps; log; PR.
- [ ] Operator: load-unpacked check with a real press of the icon.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1, AC-3 | the service worker opens the panel for the tab's window and sends `read` with the tab id, and survives no listener (fake API) | unit | `packages/extension/test/background.test.ts` |
| AC-2 | rows in order with index, role, level, name; text runs | DOM (happy-dom) | `test/render.test.ts` |
| AC-2 | the built `dist/extract.js`, run in happy-dom on a core real-page fixture, returns that page's golden nodes in both modes | fixture | `test/extract.test.ts` |
| AC-4 | each flag and a live region in words | DOM | `test/render.test.ts` |
| AC-5 | mismatch list, wording, marked rows, an unknown kind and signal | DOM | `test/render.test.ts` |
| AC-6 | `readTab` passes the mode; the summary line names it | unit + DOM | `test/read.test.ts`, `test/render.test.ts` |
| AC-7 | a rejected injection gives `refused`; an engine error gives `failed` with its text; an empty result gives `refused` | unit | `test/read.test.ts` |
| AC-8 | manifest permissions are exactly the three, no host permissions; no network API in `src` or `dist`; a name holding `<img onerror>` is rendered as text | unit + DOM | `test/manifest.test.ts`, `test/render.test.ts` |
| AC-9 | the panel page has an `h1`, a labelled `select`, an `ol`, and a `role="status"` element | DOM | `test/manifest.test.ts` |
| all | load unpacked in Chrome, press the icon on a real page with NVDA running | manual | operator, at PR review |

## 9. Risks & rollback

- **Risk:** the Chrome glue (`sidePanel.open`, `activeTab`, messaging) is not covered by an
  automated browser test. The operator's load-unpacked check is the gate; the glue is about 60
  lines. A Playwright e2e is a follow-up.
- **Risk:** a page's own scripts change the DOM between reads. The panel shows one moment;
  pressing the icon reads again.
- **Rollback:** the package is private and unpublished; removing it touches nothing else.

## 10. Non-goals

- The designed UI from the handoff, highlighting a row's element on the page, auto-refresh on
  DOM change, and a "Re-run" button inside the panel (needs host permissions; a later choice).
- Capturing NVDA's speech (#72), the real accessibility tree through `chrome.debugger` (#20),
  verbosity profiles (#10), Firefox, and Web Store publishing.
