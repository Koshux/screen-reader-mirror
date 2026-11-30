---
date: 2026-11-30
spec: SPEC-009
branch: fix/SPEC-009-real-page-wording
status: complete
---

# Log: SPEC-009, wording fixes from the first real page

## How it was found (operator, 2026-11-30)

With the panel's "NVDA (in Chrome)" choice merged (PR #84), the operator asked whether the
lines are an assumption. They are: a model, checked on one page. The operator then recorded
NVDA on their public portfolio and asked for the log to be checked.

The run was about 66 lines by Down Arrow from the page's first heading to its end. Compared
with the panel's lines for the same page, six differed, from three causes, fixed here
(SPEC-009 R25 to R27). The log itself is not committed; the tests use markup that copies the
page's patterns. Typed keys were masked from the first read of the log.

## What changed & why

`packages/core/src/profiles/nvda.ts` only:

- R25: white space at the start or end of a block box (a flex item) is dropped, the last text
  of a line is trimmed even when a spoken element ends there, and a space is not doubled across
  a link's start. Before: "Experience " with a trailing space, " Privacy ", and
  "Email name@example.com" where NVDA said "Emailname@example.com".
- R26: a region named by `aria-labelledby` from inside itself says "region" alone.
- R27: a link to the page's own address with no fragment is "same page".

Not fixed, because the page cannot tell or it is timing: "visited", and one press where a
polite live region's announcement was logged in place of the line.

## Tests

- `pnpm verify`: green, 251 passed and 4 expected-fail pins (3 new tests).
- The reference page still equals its recording on all 76 lines.
- The built extension script, run again in headless Chrome on the operator's page, now gives
  the recorded parts on those six lines.

## Self code review

Stage 5.5, 2026-11-30. HIGH: none. LOW, kept: R25 to R27 rest on one page each; they are
listed in the spec with what was seen. Privacy: no network; nothing from the operator's log or
page is in the repo beyond the three short phrases quoted in the spec, which are public on the
page.

## Decision made by the agent, for the operator to confirm

This ships as a `patch`: it brings the wording closer to a recording, which reads like
ADR-0004 point 3 (interpretation). Point 4 says a profile's phrasing change is a minor. Still
the open question from PR #82.

## State at end of session

Branch `fix/SPEC-009-real-page-wording` from `main` at 032cfb4, pushed; PR open.

## Hand-off notes

1. The operator has chosen the bridge (#72) as the next work, ahead of the second recording
   page: the panel should show NVDA's real words, not a model of them.
2. The header lines of the operator's page (before the first heading) were compared from an
   earlier, shorter run in the same log; they match after R27, apart from "visited".
