---
id: SPEC-009
title: The NVDA reading, line by line as the Down Arrow moves
status: draft # waiting for the first recording; Stage 2.5 runs when it is in
journeys: [JNY-008]
target: core
created: 2026-11-30
---

# SPEC-009: The NVDA reading

> Issue #10 (verbosity profiles), first slice. The operator set the goal on 2026-11-30: the tool
> must show every word the screen reader utters, built around how NVDA works, so that someone
> who mutes the screen reader still sees what a blind user gets.

> **Draft, probe first.** The wording rules in §3 are hypotheses from two sources: the
> operator's Speech Viewer screenshot of 2026-11-30, and NVDA's own source and defaults, read on
> 2026-11-30 (file names beside each). None is an acceptance criterion until a recording
> confirms it. The recording page and steps exist
> (`packages/core/test/fixtures/probes/nvda-reading.html`, `docs/manual-checks/nvda-capture.md`).
> When the first recording is in, the rules are corrected to it, the Stage 2.5 review runs, and
> only then is code written.

## Decisions (operator, 2026-11-30)

1. **Recordings:** the operator records NVDA with its log at the input/output level; the agent
   reads the log on the operator's machine. The speech for the reference page is committed as a
   golden file.
2. **Licence:** NVDA is GPL-2; this project stays MIT. The words NVDA says are facts about its
   behaviour. The implementation is our own, written from recordings and NVDA's user guide.
   NVDA's source is cited only as where a behaviour was confirmed; no code is copied or ported.
3. **First slice:** NVDA with default settings, Chrome or Edge, English, browse mode, moving
   with the Down Arrow. Text, headings, links, buttons, graphics, landmarks and regions, lists,
   separators, quotes, figures, groups, and basic form fields. Tables, Tab-key focus speech,
   quick navigation, and say-all are later slices.

## 1. Summary

A new reading for JNY-008: `speak()` returns what NVDA says for each press of the Down Arrow,
as lines of text, each tied to the nodes of the existing reading order. It sits on top of the
engine: roles, names, and hiding stay as `interpret()` computes them (in Chrome mode, since NVDA
reads the browser's tree), and the NVDA wording is a separate, replaceable layer
(accessibility rules: phrasing is a profile, never in the linearizer).

## 2. Acceptance criteria

- **AC-1** `speak(root, { screenReader: "nvda", ...options })` returns `{ lines, nodes,
  checkedAgainst }`. `nodes` equals `linearize(root, options)`. Each line has `text` (the words,
  in order), `parts` (the same words as separate announcements), and `at` and `end`, the range
  of `nodes` it speaks. An unknown `screenReader` throws a `RangeError`.
- **AC-2** On the reference page, in happy-dom with the page's styles, the lines equal the
  committed recording, line for line, apart from lines listed in the test with the reason
  (a difference the test DOM cannot show, or a behaviour left for a later slice).
- **AC-3** Each wording rule in §3 that the recording confirms has its own small fixture, so a
  failure names the rule. A rule the recording does not cover is not implemented.
- **AC-4** `checkedAgainst` names the NVDA version, the browser, and the date of the recording.
  The README lists what the reading cannot know: whether a link was visited, the user's own
  settings, other languages, anything outside the slice.
- **AC-5** `linearize()` and `interpret()` output is unchanged: every existing golden and probe
  test passes untouched.
- **AC-6** The extension panel gains a third choice, "NVDA (in Chrome)", which shows the lines
  as an ordered list, one per Down Arrow press. (A follow-up PR, after the core part merges.)

## 3. Design

### What the engine must hand to a wording layer

The flat reading order is not enough to produce NVDA's words. A wording layer also needs:

- where each container **ends** (for "out of list"), which the flat list does not record;
- **line structure**: which text is on one line. NVDA's lines come from its own buffer: a block
  element or a `<br>` starts a line, and inline content shares a line, wrapped at 100 characters
  (`maxLineLength`, `useScreenLayout` on by default; NVDA `configSpec.py`);
- **states** NVDA speaks: checked or not, pressed, expanded or collapsed, required, read only,
  invalid, unavailable, selected, current, has a popup, clickable;
- **link target**: whether a link's address points into the same page;
- **list sizes**.

So the walk gains an internal event stream (enter, exit, text, line break), each element event
carrying role, name, level, states, and block or inline. `linearize()` and `interpret()` are
built from the same walk and do not change. The stream is internal; only `speak()` is public.

### Wording rules to confirm (hypotheses)

| # | Behaviour | Expected | Source |
|---|---|---|---|
| H1 | Entering a landmark | "main landmark", "navigation landmark", "banner landmark", "content info landmark", "complementary landmark", "search landmark", "form landmark"; its name, when it has one, is spoken too | screenshot; `aria.py` |
| H2 | Leaving a landmark | nothing | `speech.py` (no exit for landmarks when moving by line) |
| H3 | Entering and leaving a named region | "region" on entry, "out of region" at the start of the first line after it; an unnamed `<section>` says nothing | screenshot; `textInfos` |
| H4 | A heading | "heading level 1" then its text; a heading over several lines repeats "heading level 1" on each line | screenshot |
| H5 | A link | "link" then its text; "same page link" when its address points into the page; "visited link" cannot be known | screenshot; `state.py` |
| H6 | A button | name, then "button"; "toggle button", "pressed" or "not pressed"; "unavailable"; "collapsed", "expanded"; "subMenu" | `role.py`, `state.py` |
| H7 | An image | "graphic" then its alt; an image with no alt and no name is not read | `role.py` |
| H8 | A list | "list with 3 items" on its first line, "out of list" after it; nested lists nest | `speech.py` |
| H9 | Text lines | one line per block; `<br>` starts a line; a long paragraph wraps near 100 characters at a word | `configSpec.py` |
| H10 | Flex items with no space between them | read on one line with nothing between ("OPENING SOONHOURS TO BE ANNOUNCED") | screenshot |
| H11 | Separator, block quote, figure, group | "separator"; "block quote" and "out of block quote"; "figure" and "out of figure"; "grouping" with its name | `role.py`, `textInfos` |
| H12 | Form fields | "edit", "check box not checked", "radio button checked", "combo box collapsed", with the label first; "required", "read only", "invalid entry", "multi line" | `role.py`, `state.py` |
| H13 | A clickable element with no role | "clickable" | `configSpec.py` (`reportClickable` on) |
| H14 | `aria-current` | "current page" | to confirm |
| H15 | Capitals from CSS | the text as shown (SPEC-008) | screenshot |

### Public API / data shapes

```ts
export interface SpeakOptions extends LinearizeOptions {
  /** Whose words to produce. Only "nvda" today; any other value throws a RangeError. */
  screenReader: "nvda";
}
export interface SpokenLine {
  /** What is said on one press of the Down Arrow, as one string. */
  text: string;
  /** The same words as the separate announcements that make it up. */
  parts: string[];
  /** The range of `nodes` this line speaks: [at, end). */
  at: number;
  end: number;
}
export interface Spoken {
  lines: SpokenLine[];
  nodes: InterpretationNode[];
  /** The recording the wording was checked against. */
  checkedAgainst: { screenReader: string; version: string; browser: string; date: string };
}
export function speak(root: Element, options: SpeakOptions): Spoken;
```

Additive: a `minor` under ADR-0004 (point 4: adding a profile is a minor). ADR-0004 gains
`speak()` and its types. The caller chooses `browser`; a host that shows NVDA pairs it with
`browser: "chrome"` (SPEC-006: a profile does not pick a browser).

## 4. File-level changes

| File | Change |
|---|---|
| `packages/core/src/linearize.ts` | the walk also feeds an event stream when asked |
| `packages/core/src/stream.ts` | new: events, states, link target, block or inline |
| `packages/core/src/speak.ts`, `src/profiles/nvda.ts` | new: `speak()`, the NVDA wording and line model |
| `packages/core/src/types.ts`, `index.ts` | the types and export |
| `packages/core/test/fixtures/nvda/nvda-reading.json` | the recording, from the log |
| `scripts/nvda-log.mjs` | reads an NVDA log into that file, between the page's start and end markers |
| `packages/core/test/speak.test.ts` | AC-1 to AC-5 |
| `docs/decisions/ADR-0004-*.md`, `packages/core/README.md`, `.changeset/*.md` | contract, limits, `minor` |

## 5. Edge cases

- **Shadow DOM / slots, frames:** the stream follows the same composed walk; "frame" wording is
  a later slice, and a frame's content is read as lines like any other.
- **`aria-hidden` / `display:none`:** never in the stream.
- **Empty `alt=""` vs missing `alt`:** an `alt=""` image is not read; a missing-alt image is
  H7, to confirm (Chrome may give NVDA a file name).
- **Circular `aria-labelledby`:** names come from the engine as today.
- **Live regions:** read as content in place; NVDA speaks a live region's changes when they
  happen, which a single reading cannot show.
- **Verbosity profiles:** this is the first. The wording layer is one module per screen reader
  behind `speak()`.

## 6. Privacy check (mandatory)

No network. `speak()` reads the DOM as `interpret()` does. The link-target check compares a
link's address with the document's own address in memory; neither is put in the output. The
recording script reads a local log file and writes only the stretch between the reference
page's own start and end markers, so no other speech from the operator's session is stored.

## 7. Task breakdown

- [x] Reference page and recording steps.
- [ ] Operator: first recording.
- [ ] `scripts/nvda-log.mjs`; commit the recording; correct §3 to it.
- [ ] Stage 2.5 spec review.
- [ ] Event stream; `speak()`; NVDA wording and line model; tests.
- [ ] ADR-0004, README, `minor` changeset, `pnpm verify`, log, PR.
- [ ] Extension panel choice (AC-6), its own PR.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | shape of the result; `nodes` equals `linearize`; ranges cover every node in order; the `RangeError` | unit | `packages/core/test/speak.test.ts` |
| AC-2 | the reference page against the recording | fixture | same, `fixtures/nvda/nvda-reading.json` |
| AC-3 | one fixture per confirmed rule (each `data-case` of the reference page) | fixture | same |
| AC-4 | `checkedAgainst` matches the recording's header | unit | same |
| AC-5 | existing suites unchanged | fixture | all |
| AC-6 | panel rendering of lines | DOM | `packages/extension/test/render.test.ts` |

## 9. Risks & rollback

- **Risk: it looks exact and is not.** The central risk (JNY-008). Only recorded rules are
  implemented; the result names the recording; the README lists the limits.
- **Risk: the test DOM has no layout.** Line wrapping at 100 characters is by character count,
  which needs no layout; block or inline comes from computed display, as text runs already do.
- **Risk: NVDA or Chrome changes its wording.** The recording is a dated golden file; a new
  recording shows the difference.
- **Risk: licence.** Decision 2. If advice later says otherwise, the wording layer is one
  module and can move to its own package.
- **Rollback:** `speak()` is additive; removing it touches nothing else.

## 10. Non-goals

- Tables, Tab-key focus speech, quick navigation, say-all, and forms mode.
- JAWS, VoiceOver, Narrator, NVDA in Firefox, other languages, non-default settings.
- Capturing live NVDA speech in the extension (#72).
