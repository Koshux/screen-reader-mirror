---
date: 2026-11-30
spec: SPEC-009
branch: docs/SPEC-009-nvda-reading
status: complete # this session's part: journey, draft spec, reference page, recording steps
---

# Log: SPEC-009, the NVDA reading, draft and recording set-up

## Decisions (operator, 2026-11-30)

1. PRs #78 (extension MVP) and #79 (SPEC-008) merged; main at ec59bec. The extension works on a
   real press of the icon.
2. The NVDA wording is next, ahead of the web page and bookmarklet (the operator's goal: every
   word the screen reader utters, built around how NVDA works).
3. Recordings: the operator records with NVDA's log at the input/output level and the agent
   reads the log locally.
4. Licence: our own code, tested on recordings; NVDA's source (GPL-2) is cited only as where a
   behaviour was confirmed, and nothing is copied or ported. The project stays MIT.
5. First slice: Down Arrow reading in browse mode, common content. Tables, Tab-key focus
   speech, and quick navigation later.

## What changed & why

- `docs/journeys/JNY-008-developer-reads-what-nvda-says.md`: the why.
- `docs/specs/SPEC-009-nvda-reading.md`: a draft. The API shape (`speak()`), what the engine
  must hand to a wording layer (container ends, line structure, states, link target, list
  sizes), and fifteen wording rules as hypotheses, each to be confirmed by a recording before
  it becomes an acceptance criterion. No Stage 2.5 yet: it runs once the first recording has
  corrected the rules.
- `packages/core/test/fixtures/probes/nvda-reading.html`: the reference page, one `data-case`
  per area, a code word in every block.
- `docs/manual-checks/nvda-capture.md`: the recording steps.

What was read from NVDA's source (master, 2026-11-30) to form the hypotheses: default settings
in `source/config/configSpec.py` (screen layout on, 100-character lines, landmarks, lists,
links, link type, clickable all reported); role and state words in `source/controlTypes/`;
landmark names in `source/aria.py`; when a control is announced on entry and exit in
`source/speech/speech.py` and `source/textInfos/__init__.py`.

## Tests

- Core suite: 198 passed and 4 expected-fail pins, with the new page in the every-probe sweep.
- `pnpm ax:compare` on the reference page, Chrome mode: 128 nodes each side, 0 differing lines.
  So a difference between the mirror and NVDA on this page is wording or line structure, not
  roles or names.
- No recording yet; nothing about NVDA's wording is verified.

## Self code review

Doc and fixture only; Stage 5.5 not required.

## State at end of session

Branch `docs/SPEC-009-nvda-reading` from `main` at ec59bec, pushed; PR open. No engine code.

## Hand-off notes

1. Operator: record NVDA on the reference page (`docs/manual-checks/nvda-capture.md`), then say
   so. The log is `%TEMP%\nvda.log`; do it before restarting NVDA.
2. Agent, when the log is in: write `scripts/nvda-log.mjs`, commit the recording under
   `packages/core/test/fixtures/nvda/`, correct SPEC-009 §3 to it, run Stage 2.5, then
   implement on `feat/SPEC-009-nvda-reading` from latest main.
3. Waiting behind this: the label-in-name mismatch spec; the web page and bookmarklet; the
   extension panel's NVDA choice (SPEC-009 AC-6).

## Recording in, Stage 2.5 done (2026-11-30, later the same day)

- The operator recorded NVDA 2026.3.1 in Chrome 158 on the reference page. A first try was in
  Firefox and in pieces; it was set aside and nothing from it is stored.
- `scripts/nvda-log.mjs` reads the log into `packages/core/test/fixtures/nvda/nvda-reading.json`:
  76 lines, 73 by Down Arrow. The first three were spoken by NVDA's automatic reading before the
  first press and are marked so. 27 other key presses (Right Arrow, one Up) were ignored.
- The logging level is under "Privacy and security" in this NVDA version; the steps say so now.
- SPEC-009 §3 holds the rules as recorded (R1 to R24). Wrong guesses in the draft: a button's
  name comes after "button" and its states, not before; an image with no `alt` is read, with
  Chrome's words "Unlabelled graphic"; two flex rows in a row are one line.
- Stage 2.5 review is in SPEC-009 §11: three HIGH findings, all resolved in the spec. The one
  that changes the public shape: `speak()` has no `browser` option and always reads the tree as
  Chrome gives it.
- Privacy slip, recorded: to find the runs in the first log the agent listed speech and key
  lines beyond the marked stretch (window titles, three typed letters). None of it was stored.
  The script and the later reads mask typed keys.
