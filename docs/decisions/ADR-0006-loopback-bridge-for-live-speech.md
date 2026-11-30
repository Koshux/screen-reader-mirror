---
id: ADR-0006
title: The extension may connect to the user's own machine for live screen reader speech
status: accepted # operator, 2026-11-30
date: 2026-11-30
---

# ADR-0006: A loopback connection for live screen reader speech

## Status

accepted (operator decision, 2026-11-30: "Yes, own PC only")

## Context

ADR-0001 says nothing leaves the machine, and until now the extension enforced the stronger
rule "no network call of any kind": a lint rule, a test over its sources and built files, and
a manifest with no host permission.

JNY-009 needs NVDA's real words in the side panel. A browser extension cannot hear a screen
reader. Something outside the browser has to read NVDA's speech and hand it over, and the only
way a side panel can receive it is a connection to a program on the same machine.

## Decision

1. The extension may open one kind of connection: HTTP to `127.0.0.1`, to the local helper the
   user started themselves (`pnpm nvda:listen`). No other host, ever. The manifest gains no
   permission: the helper allows the request (CORS) for extension pages that present the code.
   Checked in Edge on 2026-11-30: without a host permission the request works and carries the
   extension's `Origin`; with one, the browser leaves `Origin` out, which would remove the
   helper's way to tell an extension from anything else.
2. The connection is opened only when the user chooses the live view and enters the pairing
   code the helper printed. It is never opened in the background or on install.
3. The code that opens it lives in one file (`packages/extension/src/live.ts`). The lint rule
   and the no-network test stay in force for every other file, and the test checks that the
   only address in that file is `127.0.0.1`.
4. The helper listens on `127.0.0.1` only, refuses requests that do not come from a browser
   extension or do not carry the pairing code, keeps nothing on disk, and sends speech only,
   never key presses.
5. `packages/core` is untouched by this: it still makes no network call of any kind.
6. Speech received over the bridge is shown and held in memory only. It is not stored, and it
   is not sent anywhere.

## Alternatives considered

- **Keep zero network; show the words in a page served by the helper.** Rejected by the
  operator: the words belong beside the mirror, in the panel.
- **An NVDA add-on that talks to the panel.** It needs the same loopback connection, so it does
  not avoid this decision. It removes the logging setting and is planned as the later version.
- **An existing add-on (Speech Logger).** Not compatible with NVDA 2026; it would also only
  write a file, so the loopback connection would still be needed.
- **Native messaging.** No network, but it needs a registry entry and an installed host
  program per browser: more friction and more to trust than a helper the user starts and stops.

## Consequences

- **Good:** the tool can show what NVDA really says, on any page, with NVDA muted.
- **Bad / cost:** the extension is no longer "no network" in the absolute sense; the README and
  the store listing must say "connects only to your own computer, only when you ask". The helper is a second thing to run.
- **Bad / cost:** while it is in use, NVDA's logging level must be Input/output, and at that
  level NVDA writes key presses to its own log file on the user's disk. The helper never
  forwards them, and the steps tell the user to switch the level back.
- **Follow-ups:** an NVDA add-on of our own (no logging setting); the same bridge shape for
  other screen readers; a threat-model review before the extension is published to a store.
