---
date: 2026-12-03
spec: SPEC-014
branch: feat/SPEC-014-where-words-came-from
status: complete # slice A; confirmed by the operator on one machine
---

# Log: SPEC-014 slice A, what NVDA's words were about

## What changed & why

The operator asked for the spec to be committed and the PR opened, and for the implementation
and build to happen on the same PR. The branch was renamed from `docs/...` to
`feat/SPEC-014-where-words-came-from` before its first push, the documents were committed, and
PR #97 was opened as a draft. Slice A was then built on the same branch.

The spec planned a throwaway trial build first (task A1). It was not made: the real build
shows a mark on every line that is not about the page, which is what the trial needs to show.
The trial itself is still the operator's and still comes before anything else is built.

### The extension

- `messages.ts`: `About`, the three words.
- `live.ts`: a `speech` message's `about` is kept when it is one of the three words and
  dropped otherwise; the greeting's `addon` and `about` reach `onOpen`.
- `follow.ts`: `subjectOf` (page, panel, elsewhere, unknown), the tags, the "Not following"
  beginning of the line under the controls, the note for a sender that cannot tell.
- `render.ts`, `mirrorPage.ts`: the marked line in "Words only" and in the first re-built
  page. Words only; nothing is drawn for it.
- `sitePage.ts`: the band under the headings, and the current row's mark changing to "NVDA
  was here" and back.
- `panel.ts`: each utterance's subject is worked out first. Only the page's words, and words
  from a sender that cannot tell, go on to be matched. The rest are listed with their mark,
  counted in the band, and set "not following"; the outline on the real page is dimmed with
  the existing request. The view is not scrolled for them.
- `panel.html`, `panel.css`: one line explaining the marks; the styles.

### The NVDA add-on (its own repository, 0.2.0, not committed there)

- `about.py`, new, with no import: `classify`, `addressOf`, `Tracker`.
- `__init__.py`: `event_mouseMove` keeps the object under the mouse for the length of NVDA's
  own handling; `_about` picks that object or the focus object and asks the tracker. All of it
  in a `try`; nothing about it is logged.
- `bridge.py`: `say(parts, about)`, the origins of connected clients, the greeting's `addon`
  and `about`.
- `dist/screenReaderMirror-0.2.0.nvda-addon` built.

## Decisions made while building

1. **No page followed means nothing is "elsewhere" for being on the web.** With the outline
   off and the whole-page view not chosen, the panel follows no page; marking every web page's
   words "elsewhere" would be wrong. They are plain lines, as always. AC-7 says so now.
2. **Another tab in front.** The panel already follows the tab in front (SPEC-012). The spec's
   edge case is corrected to describe that, instead of promising "elsewhere" for a state that
   lasts only until the new tab is read or refused.
3. **The note for an older sender is in the status line on connecting**, not the line under
   the controls, which is rewritten at every utterance. AC-13 says so now.

## Tests

- Extension: `pnpm verify` green. 406 passed, 4 expected failures (384 before). New: the
  three words and the greeting in `live.test.ts`; `subjectOf`, the "Not following" text, and
  the note in `follow.test.ts`; the marked line in `render.test.ts` and `mirror.test.ts`; the
  band, the mark, and rows untouched in `sitePage.test.ts`; the hint in `manifest.test.ts`.
- Add-on: `python -m unittest discover -s tests`, 30 passed (11 before, plus the new file).
  `__init__.py` cannot be imported outside NVDA and has no test.
- Not run: anything with NVDA. Not looked at: the panel on screen, even as a screenshot. The
  band sits inside the sticky headings and the narrow layout was changed for it; both are
  unchecked by eye.

## Self code review

Stage 5.5, 2026-12-03, on `git diff origin/main...` plus the working tree, and the add-on's
diff.

HIGH: none found.

MEDIUM, kept:

1. `panel.ts` has no unit test, as before. Its new decision is `subjectOf`, which is tested;
   the wiring around it is not.
2. The add-on's `__init__.py` is untested and runs on NVDA's thread before every utterance.
   It is short, wrapped in `try`, and does no work with nobody connected. Whether speech feels
   slower is for the trial.
3. The design's belief that Chrome gives a document's address as the document object's value,
   for the side panel too, is still unchecked. If it is wrong, the panel's words arrive as
   `other` and are marked "elsewhere": still set apart, with the wrong tag. If the page's
   address cannot be read, the page's words would be marked "elsewhere" and not matched. That
   would be plain to see in the trial.
4. The tracker keeps a reference to the last object NVDA was on until the next one or until
   the bridge stops. It keeps no address.

LOW:

5. With an older sender the one-line hint about the marks is still shown, next to the status
   line saying that nothing can be marked.

Privacy: no new permission, no new address; the manifest and no-network tests are unchanged
and pass. The add-on sends one of three words, and a test reads every message it can send.
Core unchanged, so no changeset.

## The operator's trial, the same day

The operator installed add-on 0.2.0 and the build on their own laptop: "it works now", and
"on this laptop it is working flawlessly". They asked for the add-on to be committed.

- Add-on committed in its own repository as 53a4b1a (0.2.0). That repository has no remote
  yet, so it is on this machine only.
- Not run on the work laptop (NVDA 2026.1): its VPN is down and nothing can be done on it for
  now. The operator's decision: assume it works there, and fix it later if it does not. The
  names the add-on uses were read in NVDA's source at `release-2026.1` and are the same; that
  is the only evidence for that version.
- Not reported by the operator, so not known: which tag each of the six cases of task A1
  gave, one by one, and whether speech felt slower. "Flawlessly" is taken as none of them
  being wrong.
- SPEC-014: status, A1 and A2 ticked with this result. README updated.

## Slice B, task B2: the steps and the messages (the same day)

A mock-up was shown first. The operator chose: the add-on's steps only, with the terminal
helper as one line pointing to its README; and a message for "nothing answered" that names
both causes.

- `panel.html`: three steps for the add-on in a `#setup` block, which folds to one line while
  connected and comes back on disconnect. The helper's steps and the logging level are gone
  from the panel; they are in the CLI's README, which already had them.
- `src/liveText.ts`, new: the idle text, the bad-code text, one message per way of ending,
  and the "connected but silent" text, moved out of `panel.ts` so they can be tested. Each
  names NVDA and the menu item where something has to be done there.
- The pairing code is asked for as before (AC-20). AC-19 (an older add-on than the one
  carried) is not built: it needs the carried file of task B3.
- Until the add-on is published, step 1 says to use the file the developer was given.
- Tests: five added (`live.test.ts`, `manifest.test.ts`). `pnpm verify`: 411 passed, 4
  expected failures.
- Stage 5.5 on this change: no HIGH. It is text and one show-and-hide. LOW: `panel.ts` still
  has no test for the fold itself; the page's starting state is tested.
- Not looked at on screen, and not run with NVDA.

## The operator's look at the build, and two more pieces (the same day)

The operator sent two screenshots from eur-lex.europa.eu with NVDA 2026.3.1 and asked three
things.

1. **Where does the extension provide the add-on?** It does not yet. Task B3 waits for the
   add-on's public repository and for ADR-0007. Answered in the session; nothing changed.
2. **A "Heard" row looked like a mismatch.** NVDA's words and the expected ones were the same,
   word for word. The unlabelled drawing under them left out "out of list", which has no
   shape, and was taken for the expectation. From a mock-up the operator chose three labelled
   parts in every heard row. `sitePage.ts`: `PARTS`, `DRAWN`, `notDrawn`; the expected words
   always written out with "same words" or "differs"; every drawing labelled; a "Not drawn"
   line. Recorded as a backfill in SPEC-014.
3. **The mock-up for stepping with no screen reader (slice C).** Chosen: Previous and Next
   with the position, any line clickable, a notice, a dashed outline on the page.
   `follow.ts`: `stepTo`, `stepText`. `highlight.ts`: a request of kind "expected" is drawn
   dashed, in another colour, with "Expected, not heard:" where a heard line says "NVDA".
   `panel.ts`, `panel.html`, `panel.css`: the bar and the chosen line.

Also seen in the screenshot and not acted on: the band read "Not about your page: 583", the
last one "space". That is most likely typing in another program, each key echoed by NVDA,
which is what the band is for. It was not asked about.

- Tests: 11 added. `pnpm verify`: 422 passed, 4 expected failures.
- Stage 5.5 on this change. One HIGH found and fixed before commit: leaving a read cleared
  the tab's highlight after the next read had already stored its nodes, so the first step
  after re-reading a page would have answered "stale". The clear now happens only on leaving
  for the live view. MEDIUM, kept: `panel.ts` is still untested, so that fix and the stepping
  wiring rest on reading the code; a line in the list is chosen by click only, the keyboard
  uses Previous and Next. LOW: the notice repeats part of the caveat above it.
- Not run in a browser, with or without NVDA. Not looked at on screen.

## State at end of session

Branch `feat/SPEC-014-where-words-came-from`, pushed; PR #97 open as a draft. On it: the
documents; slice A (confirmed by the operator on one machine); slice B's steps and messages;
the labelled rows; slice C. The last three have not been run by the operator. The add-on is
committed in its own repository, local only.

## Hand-off notes

1. The operator's look: `pnpm build`, reload the extension, close and reopen the panel.
   - Whole-page view: a heard row's three labels; a row heard differently; "Not drawn".
   - Reading "NVDA (in Chrome)", with NVDA off: Next, Previous, click a line; the dashed
     outline and its label on the page; press the toolbar icon again and step once more (the
     fixed case); "Hear it with NVDA".
   - The set-up steps and the messages for not connecting.
2. The carried add-on file (B3, with AC-16, AC-17, AC-19) waits for the add-on's public
   repository and for ADR-0007 to be accepted. Both are the operator's. It is the only part
   of SPEC-014 not built.
3. When the work laptop can be used again: slice A on NVDA 2026.1.
4. Still open: whether Pause should keep dropping words, given "never leave out words"
   (SPEC-014 section 11, point 6); the three faults seen on eur-lex.europa.eu; ADR-0004
   point 4.
