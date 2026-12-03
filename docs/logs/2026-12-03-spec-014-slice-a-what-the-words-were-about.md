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

## Moving up the page (the same day)

The operator ran stepping and the labelled rows: "it works now when stepping forward". Moving
backward with NVDA, many rows were "Heard differently". Their guess was that NVDA re-reads
history; then that "visited" was the cause. Neither: their two screenshots showed "visited"
said in both directions, in a row marked "same words" going down. What differed going up was
"navigation landmark", said on the landmark's last line (JL) and not on its first (ABSystem).
Explained in the session with the two rows side by side.

From a mock-up the operator chose "Heard, with a note", and asked for a note on "visited".

- `follow.ts`: `containerPhrases`, `coreText`, `containerDifference`. `nextRequest` takes the
  utterance's parts and returns `context` when only a container announcement differs; the
  request then carries no `expected`. `matchUtterance` also finds a line whose words are the
  same apart from such announcements, near the position, which lets two-word lines match.
- `sitePage.ts`: `heard(..., context)`: status Heard, the verdict "same words, apart from
  where a container is announced", and the note. `saidVisited` and the line on "visited".
- `panel.ts`: passes the parts in and the context on.
- SPEC-014: a second backfill section. README updated.
- Tests: 12 added, one changed. `pnpm verify`: 434 passed, 4 expected failures.
- Stage 5.5 on this change. No HIGH. MEDIUM, kept: the new match is by equal words near the
  position, so a repeated short line (two links with the same text, one in a list and one
  not) can be taken for its neighbour; the window keeps it near, and the nearest wins. The
  container phrases come from the same parser that draws the page, so a container word it
  does not know ("subMenu" before a role word, already noted) is not set aside. LOW: the
  "why" text is repeated on every such row.
- Not run with NVDA by the agent. The cases are the operator's own lines, as tests. Later the
  same day the operator ran it with NVDA on one machine: "it works now".
- Seen again and not acted on: an expected line that is raw markup
  (`href="https://fonts.googleapis.com/css2?...`), now on the operator's own site.

## The carried add-on file (task B3)

The operator made the add-on's repository public, published release `v0.2.0`, accepted
ADR-0007, and asked for the hand-over. From a mock-up: the download inside step 1.

- `packages/extension/addon/`: the built file, `COPYING`, `NOTICE.md`, `addon.json`. The file
  is the operator's own build, copied in at their instruction. Its SHA-256
  (`602413a7...3b1e43`) is the same as the digest GitHub records for the release's file.
  `.gitattributes` marks `*.nvda-addon` binary. The build copies the folder to `dist/addon`.
- `panel.html`, `panel.css`: step 1 is the download, then a small notice: own work, GPL-2 or
  later, the source's address as words, and the licence text. A hidden line under the
  controls for the newer file.
- `liveText.ts`: `CARRIED`, `isOlder`, `newerAddonText`. `panel.ts`: shows the line on
  connecting and hides it when the connection ends.
- Narrowed: add-ons before 0.2.0 and the terminal helper give no version and cannot be told
  apart, so the line for them does not claim to know which it is.
- ADR-0007 marked accepted. SPEC-014: B1 and B3 ticked, a backfill section, the test plan's
  row for AC-19 moved to `addon.test.ts`.
- Tests: `addon.test.ts`, 14 added. `pnpm verify`: 448 passed, 4 expected failures. The built
  `dist/addon` was listed and its file's sum checked.
- Self code review (Stage 5.5) of this part: no HIGH. No new permission, no network call, no
  address in the panel page or the sources. MEDIUM, not settled here: a download started from
  a side panel with the `download` attribute has not been tried in Chrome or Edge; if the
  browser does not save it, the fallback is the release page. LOW: the version is written in
  three places by hand; the tests name the one that is out of step.
- Not done: nothing was opened in a browser, and NVDA was not asked to install the downloaded
  file.

## State at end of session

Branch `feat/SPEC-014-where-words-came-from`, pushed; PR #97 open as a draft. On it: the
documents; slice A, slice C, the labelled rows and the rows heard moving up the page (run by
the operator on one machine); slice B's steps and messages, and the carried add-on file with
its download (not yet checked by the operator). The add-on's repository is public, with
release `v0.2.0`.

## Hand-off notes

1. The operator's look: `pnpm build`, reload the extension, close and reopen the panel. Move
   down a page with NVDA, then back up through a landmark and a list. The rows at their edges
   should be "Heard" with the note; a row where NVDA says "visited" should say it is not
   compared.
2. The operator's look at the hand-over: in "NVDA, live", step 1's download should save
   `screenReaderMirror-0.2.0.nvda-addon`, and NVDA should offer to install it. Every part of
   SPEC-014 is now built.
3. When the work laptop can be used again: slice A on NVDA 2026.1.
4. Its own task, seen on two sites now: expected lines that are raw markup as text.
5. Still open: whether Pause should keep dropping words, given "never leave out words"
   (SPEC-014 section 11, point 6); "subMenu" before a role word; ADR-0004 point 4.
