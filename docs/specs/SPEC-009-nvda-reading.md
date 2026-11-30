---
id: SPEC-009
title: The NVDA reading, line by line as the Down Arrow moves
status: implemented
journeys: [JNY-008]
target: core
created: 2026-11-30
---

# SPEC-009: The NVDA reading

> **Self-review applied (Stage 2.5, 2026-11-30).** Reviewed against `linearize.ts`, `roles.ts`,
> and `types.ts` on `main`. Corrections, all folded in below; findings in §11.
> 1. `speak()` always reads the tree as Chrome gives it. The recording is of Chrome, and in the
>    W3C default a check box's label would be said twice. `browser` is not an option of `speak()`.
> 2. The stream carries text that the flat reading folds into a name (a heading's or a link's
>    own text), because NVDA reads that text line by line. Text Chrome drops (the label of a
>    check box) is not in the stream.
> 3. One traversal: the stream is fed by the existing walk, not a second walker.
> 4. Roles with no recorded words are listed in `unrecorded` (AC-3b).
> 5. Guesses the recording does not back were removed or listed under "to record next".

> Issue #10 (verbosity profiles), first slice. The operator set the goal on 2026-11-30: the tool
> must show every word the screen reader utters, built around how NVDA works, so that someone
> who mutes the screen reader still sees what a blind user gets.

> **Recorded 2026-11-30.** The operator recorded NVDA 2026.3.1 in Chrome 158 on the reference
> page (`packages/core/test/fixtures/probes/nvda-reading.html`, steps in
> `docs/manual-checks/nvda-capture.md`). The speech is committed as
> `packages/core/test/fixtures/nvda/nvda-reading.json`: 76 lines, 73 of them by Down Arrow. The
> first three (the start marker, the banner, the navigation) were spoken by NVDA's automatic
> reading before the first press and are marked `"how": "say-all"`. The rules in §3 are now
> what the recording shows. An earlier draft held guesses; where they were wrong, §3 says so.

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
  checkedAgainst, unrecorded }`. Each line has `text` (the words,
  in order), `parts` (the same words as separate announcements), and `at` and `end`, the range
  of `nodes` it speaks; `at` never goes down from one line to the next. An unknown
  `screenReader` throws a `RangeError`. `speak()` reads the tree as Chrome gives it, so `nodes`
  equals `linearize(root, { ...options, browser: "chrome" })`.
- **AC-2** On the reference page, in happy-dom with the page's styles, the lines equal the
  committed recording, line for line, apart from lines listed in the test with the reason
  (a difference the test DOM cannot show, or a behaviour left for a later slice).
- **AC-3** Each wording rule in §3 that the recording confirms has its own small fixture, so a
  failure names the rule. A rule the recording does not cover is not implemented.
- **AC-3b** A role with no recorded words (a table, a tab) is read as its content with no role
  word, and is listed once in `unrecorded`. On the reference page `unrecorded` is empty.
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

So the existing walk (`walkTree` in `linearize.ts`) can also fill an internal event stream:
enter and exit for every element it visits (with the element, its role, the index of its node
in the reading order when it has one, and its display), text (every piece a screen reader is
given, including text the flat reading folds into a name, in its `text-transform` case), and
line break. `linearize()` and `interpret()` are built from the same walk and do not change; the
stream is filled only when `speak()` asks. It is internal; only `speak()` is public.

The wording layer (`profiles/nvda.ts`) turns the stream into lines. It reads states and the
link target from the element itself (`aria-pressed`, `aria-expanded`, `disabled`, `required`,
`aria-invalid`, `readonly`, `checked`, `aria-haspopup`, `aria-current`, an `onclick` attribute,
the address against the document's). Names come from the engine as today.

### Wording rules, as recorded

Each rule cites lines of the recording by number (0-based, as in the JSON file). A line is a
list of parts; NVDA speaks them in order. Words in quotes are NVDA's own.

**Order of the words on entering an element**

| # | Rule | Recorded lines |
|---|---|---|
| R1 | A landmark: its name if it has one, then "banner landmark", "navigation landmark", "main landmark", "complementary landmark", "search landmark", "content info landmark". Leaving a landmark says nothing. "form landmark" is not on the page and is not implemented. | 1 to 8 |
| R2 | A named region or group: name, then "region" or "grouping". An unnamed `<section>` and an `<article>` say nothing. | 4, 5, 55, 56 |
| R3 | A heading: "heading", "level N", then the line's content. A heading over several lines says "heading", "level N" on each line. | 9 to 15 |
| R4 | A link: "link", then its content. A link into the same page: "same page", "link". `aria-current="page"`: "current page" after "link". | 2, 14, 19, 46, 47 |
| R5 | A button: "button", then states, then name. The draft had the name first; that was wrong. States: "unavailable", "collapsed", "expanded". `aria-pressed`: "toggle button", then "not pressed" or "pressed". `aria-haspopup="menu"`: "menu button", "subMenu". A `<summary>` is a button with "collapsed" or "expanded". A button with no name: "button", then a part of one space. | 24 to 29, 34, 35, 74 |
| R6 | An image with a name: "graphic", then the name. Inside a link: the link's words, then "graphic", then the name. | 30, 31, 53 |
| R7 | An image with no `alt`: "Unlabelled graphic", "To get missing image descriptions, open the context menu." These are Chrome's words, not NVDA's, and may change with Chrome's settings; the README says so. | 32 |
| R8 | A list: "list", "with N items" on its first line. A `<dl>` is a list too, counted by its terms and definitions. The marker is part of the item's text ("• ", "1. ", "◦ " for a nested list); `<dl>` items have none. | 37 to 49 |
| R9 | "separator" on its own line. "block quote", "figure", "caption" on entry. | 51 to 54 |
| R10 | A text field: its name, "edit", then states ("required", "invalid entry", "read only"), then its value. An empty field gives a part of one space after the states, except a field named only by its placeholder, which gives nothing after "edit". | 59 to 64, 73 |
| R11 | A `<textarea>`: its label on one line, then "edit", "multi line" on a line of its own. | 65, 66 |
| R12 | A check box or radio button: "check box" or "radio button", "not checked" or "checked", then the label text that follows it. | 67, 68, 70, 71 |
| R13 | A `<fieldset>`: "grouping", then the legend's text. The name is not said a second time. | 69 |
| R14 | A `<select>`: its name, "combo box", "collapsed", then the chosen option. | 72 |
| R15 | An element with a click handler and no role: "clickable", then its content. A `<label>` is not announced as clickable in Chrome. | 33 |
| R16 | `role="status"` and `role="alert"` content is read as plain text, with no role word. | 57, 58 |

**Leaving a container**

| # | Rule | Recorded lines |
|---|---|---|
| R17 | "out of region", "out of list", "out of block quote", "out of figure", "out of caption", "out of grouping", "out of edit" (after a `<textarea>`) are said at the start of the next line read, innermost first, before that line's own entry words. Landmarks, headings, links, buttons, and list items have no exit words. | 5, 40, 42, 45, 46, 48, 50, 53, 55, 57, 67, 72 |
| R18 | Exit words still waiting when the reading ends are dropped. Not recorded: the page ends in plain text. | none |

**Lines**

| # | Rule | Recorded lines |
|---|---|---|
| R19 | One line per block of text. A `<br>` ends a line; the line's text then ends in a line feed. | 11, 12, 20 |
| R20 | A long run of text wraps at a word so that no line is longer than 100 characters; the space at the break stays at the end of the first line. | 17, 18 |
| R21 | Inline content shares its block's line. A link, button, image, or field inside the line is spoken in place, with the text around it as separate parts. `<em>` and `<strong>` add no words but split the text into parts. | 2, 19, 25, 27, 31 |
| R22 | Controls that share a line: Chrome gives no space between two buttons, and a part of one space between two links. The engine reproduces the parts as recorded for these two cases only. | 2, 25, 27 |
| R23 | A flex container does not start a line of its own, and its items are joined with nothing between them. Two flex rows in a row are read as one line. This is one sample, and it matches the operator's earlier report from a real site ("OPENING SOONHOURS TO BE ANNOUNCED"). It is implemented for `display: flex` and `inline-flex` only; grid is not recorded and is left as blocks. | 23 |
| R24 | Text follows CSS `text-transform` (SPEC-008). | 11 to 13, 22 |

**Rules from a real page** (the operator's recording of the same NVDA and Chrome on their own
public site, 2026-11-30, about 66 lines by Down Arrow; the log was read and compared, not committed)

| # | Rule | Seen as |
|---|---|---|
| R25 | White space collapses as the page shows it: none at the start or end of a block box, a flex item included, and one space where the text before a link already ended in one. | "Emailname@example.com" for two flex items in a link; "Experience" for a flex heading; "page. ", "link", "Privacy" |
| R26 | A region named through `aria-labelledby` by an element inside it says "region" without the name; the element is read as content. | "region", "heading", "level 2", "Cookies & analytics" |
| R27 | A link whose address is the page's own, with no fragment, is "same page" too. | "same page", "link", "current page" for the home link on the home page |

Also seen there and not modelled: "visited" before a link (the page cannot tell), and a polite
live region's announcement arriving in place of a line while reading (timing, not content).
Before these fixes six lines differed; every other line of the run matched the model.

**What the recording does not cover, so `speak()` does not claim**

Tables, frames, `aria-describedby`, `aria-roledescription`, `aria-level` beyond a heading,
`title` as a description, links NVDA calls "visited", grid layout, `form` landmarks, `menu`,
`tab`, `dialog`, `tree`, and other composite widgets, and text fields that are focused. For an
element of a role the profile has no recorded words for, the line carries the content with no
role word, and `Spoken.unrecorded` lists the roles met, so a host can say the reading is
incomplete there instead of looking exact (JNY-008's central risk).

**To record next** (a second page; each is a guess today and is kept out of the words or
listed in the README as a limit): a link or button named by `aria-label` (today its name is
read in place of its content), a link that wraps onto a second line, a button with both
`aria-pressed` and `aria-expanded`, a field that is both required and invalid (today "required"
then "invalid entry"), a third level of list marker, `<ol start>`, a flex row whose items are
`<div>` or `<p>` (today those start lines; only bare inline items are joined), grid layout, a
`<textarea>` with text in it, tables, and a click handler added by script, which the DOM cannot
show.

### `text` and `parts`

`parts` are the announcements as NVDA makes them, as in the recording, including a part that is
one space. `text` is the parts with blank ones dropped and line feeds trimmed, joined by a
single space, which is what NVDA's Speech Viewer shows apart from its spacing.

### Public API / data shapes

```ts
export interface SpeakOptions extends Omit<LinearizeOptions, "browser"> {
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
  /** Roles met on the page that the recording has no words for; their lines lack a role word. */
  unrecorded: string[];
}
export function speak(root: Element, options: SpeakOptions): Spoken;
```

Additive: a `minor` under ADR-0004 (point 4: adding a profile is a minor). ADR-0004 gains
`speak()` and its types. `speak()` has no `browser` option: NVDA reads a browser's tree, the
recording is of Chrome, and `checkedAgainst` says so. This narrows SPEC-006's note that a
profile does not pick a browser; a second browser would be a second recording and an option
then.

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
  R7 (Chrome's own words, recorded).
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
- [x] Operator: first recording (2026-11-30, a first try in Firefox was set aside).
- [x] `scripts/nvda-log.mjs`; commit the recording; correct §3 to it.
- [x] Stage 2.5 spec review.
- [x] Event stream; `speak()`; NVDA wording and line model; tests.
- [x] ADR-0004, README, `minor` changeset, `pnpm verify`, log, PR.
- [x] Extension panel choice (AC-6), its own PR.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | shape of the result; `nodes` equals `linearize`; ranges cover every node in order; the `RangeError` | unit | `packages/core/test/speak.test.ts` |
| AC-2 | the reference page against the recording | fixture | same, `fixtures/nvda/nvda-reading.json` |
| AC-3 | one fixture per confirmed rule (each `data-case` of the reference page) | fixture | same |
| AC-3b | a table and a tablist: content read, roles in `unrecorded`; empty on the reference page | fixture | same |
| AC-4 | `checkedAgainst` matches the recording's header | unit | same |
| AC-5 | existing suites unchanged | fixture | all |
| AC-6 | panel rendering of lines; the built script returns lines in the nvda mode | DOM | `packages/extension/test/render.test.ts`, `extract.test.ts`, `read.test.ts` |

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

## 11. Stage 2.5 review (2026-11-30)

**HIGH, resolved in the spec**

1. *Browser mode.* The draft let the caller choose `browser`. In the default (W3C) reading a
   check box's label stays as text and is also the control's name, so the NVDA line would say
   it twice, and the result would still claim to be checked against Chrome. Fixed: correction 1.
2. *Text inside names.* `linearize()` folds a heading's or link's text into `name` and emits no
   text node (`emitByRole`, the no-double-read rule). NVDA reads that text line by line
   ("heading, level 3, OSCAR"), so a stream built from emitted nodes alone cannot give R3 or
   R19. Fixed: correction 2.
3. *A second walker.* Writing `speak()` as its own traversal would copy hiding, the composed
   tree, frames, and closed `<details>` handling. Fixed: correction 3; `walkTree` takes an
   optional stream.

**MEDIUM**

4. *Looks exact where nothing was recorded.* Fixed with `unrecorded` and AC-3b; the list of
   guesses is in §3.
5. *Elements the flat reading has no node for.* `<figcaption>`, `<dl>`, and a clickable `<div>`
   have no node, and NVDA has words for them. The stream's enter and exit events carry the
   element, so the wording layer can see them. No change to `linearize()` output (AC-5).
6. *Flex rule from one sample (R23).* Kept narrow and stated; in "to record next".

**LOW**

7. The test DOM gives no `list-style-type`, so markers fall back to the tag and nesting depth.
8. `onclick` is read as an attribute; a handler set from script is not visible.

**Privacy.** No network. The link-target check reads the link's and the document's address in
memory and puts neither in the output. `scripts/nvda-log.mjs` writes only speech after a Down
Arrow press inside the marked stretch; other keys are counted and not written. The committed
recording was read through: it holds only the reference page's own words.

**Gap analysis.** Shadow DOM, slots, frames, `aria-hidden`, `alt=""` against missing `alt`:
handled by the shared walk, with R7 for missing `alt`. Wording is one module per screen reader.
API change is additive: `minor`, ADR-0004 updated. Core stays side-effect-free ESM with no new
dependency.

**Verdict:** ready to implement.
