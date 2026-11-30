---
date: 2026-11-30
spec: SPEC-010
branch: feat/SPEC-010-live-pause
status: complete
---

# Log: SPEC-010 AC-9, a Pause button in the live NVDA view

## Why (operator, 2026-11-30)

The operator's first use of the live view listed NVDA's speech from their editor once they
switched to it, their typed message included. Asked how to handle it, they chose a Pause
button.

## What changed & why

- `packages/extension/src/panel.ts`, `public/panel.html`: a Pause button beside Connect. It is
  disabled until the view is connected. While paused, speech is dropped, not held back, so
  what NVDA says elsewhere never reaches the list, also not on Resume. The status line says
  the view is paused, and the 20-second "nothing heard" hint is off. Disconnecting ends the
  pause.
- SPEC-010 gains AC-9 and its test-plan row; extension README.

## Tests

- `pnpm verify`: green, 271 passed and 4 expected-fail pins. The page test now checks the
  button exists and is disabled at first.
- End to end in headless Edge (built extension, real helper, stand-in log): enabled once
  connected; speech while paused is not listed; status says paused; after Resume new speech is
  listed and the paused speech is not; disabled again after Disconnect.
- Not checked: the panel on screen with a running NVDA (the operator's check).

## Self code review

Stage 5.5, 2026-11-30. HIGH: none. LOW, kept: the pause logic lives in the panel's glue and is
covered by the end-to-end check, not a unit test; the helper still receives and sends speech
while the panel is paused (it is dropped in the panel).

## State at end of session

Branch `feat/SPEC-010-live-pause` from `main`, pushed; PR open. No changeset (extension only).

## Hand-off notes

Next, by the operator's order: our own NVDA add-on (no logging level), then real words beside
predicted lines.
