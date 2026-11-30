---
date: 2026-11-30
spec: SPEC-010
branch: feat/SPEC-010-nvda-live
status: complete
---

# Log: SPEC-010, NVDA's real words in the side panel

## Why (operator, 2026-11-30)

Looking at the panel's predicted NVDA lines the operator asked "is this an assumption?" It is.
Their decision: "bridge first, I want the real words", ahead of the second recording page.

Decisions taken with the operator the same day:

1. The words reach the panel through a small local helper that follows NVDA's own log. An
   existing add-on was looked for first: Speech Logger does write speech to a file, but its
   last tested NVDA version is 2025.1 and the Add-on Store hides it on NVDA 2026.3.1. An add-on
   of our own is the later version.
2. The panel shows the real words only, as a list.
3. The extension may connect to the user's own machine and nowhere else (ADR-0006, accepted).

## What changed & why

- `docs/journeys/JNY-009`, `docs/specs/SPEC-010` (with its Stage 2.5 review), `ADR-0006`.
- `packages/cli/src/`: `nvda-speech.mjs` (the log parser, moved from `scripts/nvda-log.mjs`,
  which now imports it), `follow.mjs` (follows a file by polling), `listen.mjs` (the helper).
  Root script `pnpm nvda:listen`. Node only, no dependency.
- `packages/extension/src/live.ts`: the one connection. `panel.ts`, `panel.html`, `panel.css`,
  `render.ts`: the fourth choice and its view.
- `eslint.config.mjs`: `live.ts` is the one file exempt from the no-network rule; Node globals
  for the CLI's sources.
- `manifest.test.ts`: the no-network tests stay for every other file and now also check that
  the only address in `live.ts` and in the built panel is `127.0.0.1`.

A finding that changed the design: tested in headless Edge with a throwaway extension, an
extension page can reach `http://127.0.0.1` with no host permission (the helper allows it by
CORS) and the request carries `Origin: chrome-extension://<id>`. With a host permission the
browser sends no `Origin` at all. So the manifest is unchanged, and the helper can require an
extension's `Origin`.

## Tests

- `pnpm verify`: green. 271 passed and 4 expected-fail pins, 21 files (20 new tests).
- The helper is tested with real requests on 127.0.0.1 against a temporary file standing in
  for NVDA's log: speech sent once, key presses never, nothing from before the start, a
  restarted log, wrong code, no or web `Origin`, a rebound `Host`, the lock after five tries.
- End to end in headless Edge: the built extension's panel page, the real helper, a stand-in
  log. Bad format, wrong code, right code, two utterances listed as text (markup in speech is
  not parsed), Disconnect, Clear, the helper stopping while connected, back to another view.
  One defect found and fixed there: Disconnect left the status saying "Connected".
- Not checked: with a running NVDA (the operator's check); the panel on screen; Chrome itself,
  which may ask once for local network access; Firefox.

## Self code review

Stage 5.5 on `git diff origin/main...HEAD`, 2026-11-30.

- HIGH: none.
- MEDIUM, fixed: Disconnect did not update the status (found end to end).
- LOW, kept: the helper polls the log every 150 ms; a watcher would be lighter but is not
  reliable on Windows for a file another program holds open.
- LOW, kept: the quiet hint appears 20 seconds after connecting even if the user is not using
  NVDA yet; it says "if you are using it".
- Privacy: 127.0.0.1 only; the code is in a header; `Origin` and `Host` are checked; nothing is
  written; key presses are never forwarded. The panel shows whatever NVDA says, typed
  characters included; the panel, the helper, and both READMEs say so.

## State at end of session

Branch `feat/SPEC-010-nvda-live` from `main`, with `main` merged in after PR #85; pushed, PR
open. No changeset: core is unchanged, the CLI package is private, the extension is not on npm.

## Hand-off notes

1. Operator, to try it: `pnpm build`, reload the extension, set NVDA's logging level to
   Input/output, `pnpm nvda:listen`, choose "NVDA, live" in the panel, paste the code.
2. If Chrome blocks or asks about the local network, report what it shows.
3. Next candidates: our own NVDA add-on (no logging level); lining the real words up with the
   predicted lines to improve the model; the second recording page.

## Operator check (2026-11-30, after merge)

The operator ran the live view in Chrome 158 with NVDA 2026.3.1 on their own site: paired with
the code, connected with no browser prompt, and NVDA's speech was listed line by line. As
warned, speech from another program (the editor) was listed too once they switched to it. A
Pause button was proposed as the next small step; not decided.
