---
id: SPEC-012
title: The whole page drawn up front, with NVDA's real speech followed through it
status: draft # logic and tests first; panel wiring after PR #91 merges
journeys: [JNY-010]
target: extension
created: 2026-11-30
---

# SPEC-012: The whole-page mirror, following the speech

> Step two of the two the operator chose on 2026-11-30 (JNY-010). Step one (SPEC-011) draws
> only what NVDA has said. This draws the whole page first, then shows where NVDA is and
> whether it said what was expected.

> **Self-review applied (Stage 2.5, 2026-11-30).** Reviewed against `mirror.ts`, `render.ts`,
> `read.ts`, `extract.ts`, `panel.ts`, and core's `speak()`. Findings in §11.
> 1. The page drawing reuses SPEC-011's drawing on `speak()`'s lines; no second renderer.
> 2. A row is marked as worked out from the page until NVDA says it. What NVDA said always
>    wins: where the two differ, NVDA's words are shown on the row.
> 3. The progress line is not a live region, like the rest of the live view.

## 1. Summary

In the live view, a third choice: "Whole page, following NVDA". When the user presses the
toolbar icon on a page, the tab is read (as the "NVDA (in Chrome)" reading does) and every
predicted line is drawn as a mirror row, dimmed. As NVDA's real speech arrives, each utterance
is matched to a row: the row becomes solid, the current one is marked and brought into view,
and a row NVDA said differently shows NVDA's own words. Speech that matches no row is drawn
where it was said, marked as not expected. The result is the page as a screen reader presents
it, with the real speech as the proof, and a line-by-line check of the prediction for free.

## 2. Acceptance criteria

- **AC-1** `matchUtterance(lines, position, said)` finds the predicted line an utterance
  belongs to: an exact match of the words (case, spacing, and the unknowable "visited" aside),
  nearest to the current position and forward first; failing that, the most similar line in a
  window around the position, when it is similar enough; else none.
- **AC-2** On the reference page, feeding the recording's 76 utterances in order matches lines
  0 to 75 in order, all exact.
- **AC-3** Reading out of order works: an utterance equal to an earlier line matches that
  line (Up Arrow, Ctrl+Home), and two identical lines ("link Source" twice) are matched in
  turn, not both to the first.
- **AC-4** A line NVDA says differently (one word changed, an extra "visited") still matches
  its row, and is reported as different with NVDA's words. Unrelated speech (another program,
  a live region cutting in) matches nothing.
- **AC-5** In the panel: the choice "Whole page, following NVDA"; before a page is read, a
  hint says to press the toolbar icon on the page. After a read, every predicted line is a
  mirror row marked as not heard yet. Reading again replaces the drawing.
- **AC-6** As speech arrives: a matched row is marked heard, and current; a row heard
  differently shows "NVDA said: ..." with the real words; unmatched speech is drawn as a row of
  its own after the current one, marked "not in the page reading". The current row is brought
  into view under the same rule as SPEC-011 AC-7.
- **AC-7** A progress line says how many lines were heard, how many differently, and how many
  utterances were not expected. It is not a live region. Roles with no recorded words
  (`unrecorded`) are named, as in the "NVDA (in Chrome)" reading.
- **AC-8** No real heading, link, or control in the drawing (SPEC-011 AC-5). No new permission
  and no new network use: the tab is read with the existing `activeTab` grant.

## 3. Design

- `packages/extension/src/follow.ts` (new, pure): `normalize(text)`, `similarity(a, b)`,
  `matchUtterance(lines, position, said)` returning `{ index, exact } | null`.
  - `normalize`: lower case, white space collapsed, the word "visited" removed.
  - Exact search order: `position + 1` onward, then backward from `position`. So moving on
    is preferred, and a repeated line is taken in turn.
  - Similarity: shared words over all words (Jaccard) on the normalized text. The window is 6
    lines back and 12 forward; the bar is 0.6. Both are constants with their reasons beside
    them; they come from the differences seen on the operator's page (SPEC-009 R25 to R27).
- `panel.ts`: in the live view a `read` message reads the tab in the `nvda` mode
  (`readTab`, unchanged) and keeps `spoken.lines`. Each line is drawn with
  `renderMirrorRow(mirrorPieces(line.parts), depth)`. Speech goes to `matchUtterance`.
- `panel.html`, `panel.css`: the choice, the list, the row states (not heard, heard, current,
  heard differently, not expected), the progress line.

The page drawing is a prediction until heard, and says so: dimmed rows carry no claim. The
only thing shown as fact is what NVDA said.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/extension/src/follow.ts` | new |
| `packages/extension/test/follow.test.ts` | new |
| `packages/extension/src/panel.ts`, `public/panel.html`, `public/panel.css` | the third choice (after PR #91) |
| `packages/extension/README.md`, `docs/journeys/JNY-010-*.md` | the view; step two is no longer out of scope |

## 5. Edge cases

- **The page changed since it was read:** speech stops matching; the progress line shows many
  unexpected utterances. Pressing the icon reads it again.
- **NVDA is on another page or program:** nothing matches; rows of their own, marked. Pause
  exists for this.
- **Commands other than the Down Arrow** (Tab, quick keys): NVDA phrases these differently
  (name first). They match by similarity when the words are the same in another order, since
  the measure ignores order.
- **Very short utterances** ("blank", one letter): matched only exactly.
- **Shadow DOM, frames, `aria-hidden`, `alt`, `aria-labelledby`:** as the engine reads them.
  **Live regions:** an announcement cutting in is unexpected speech, drawn as such.

## 6. Privacy check (mandatory)

No new network use or permission. The tab is read only after the icon press that grants
`activeTab`, as today. The reading and the speech stay in the panel's memory.

## 7. Task breakdown

- [x] This spec and its review.
- [ ] `follow.ts` and its tests.
- [ ] Panel wiring, styles, README, journey note (after PR #91).
- [ ] `pnpm verify`, Stage 5.5, a real-browser check, log, PR.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | exact, forward first, backward, similar, none | unit | `packages/extension/test/follow.test.ts` |
| AC-2 | the recording, in order, against `speak()` of the reference page | unit, fixture | same |
| AC-3 | an earlier line; two identical lines in turn | unit | same |
| AC-4 | the differences seen on a real page; unrelated speech | unit | same |
| AC-5 to AC-7 | rows and their states; the progress line; in a real browser | DOM; manual end to end | `render.test.ts`; the log |
| AC-8 | no semantic or focusable element; manifest unchanged | DOM | `manifest.test.ts`, `mirror.test.ts` |

## 9. Risks & rollback

- **Risk: a wrong match looks like proof.** A similar line elsewhere on the page could be
  marked heard. The window keeps matches near the reading position, similar matches are shown
  as different with NVDA's words, and the bar is high. The words list stays one choice away.
- **Risk: the drawing is taken for fact.** Dimmed until heard; the hint says which is which.
- **Rollback:** remove the third choice and `follow.ts`.

## 10. Non-goals

- Highlighting the element on the page itself.
- Feeding differences back into `speak()` automatically. They are shown; fixing the model
  stays a reviewed change with a recording.
- Other screen readers.

## 11. Stage 2.5 review (2026-11-30)

**HIGH, resolved in the spec**

1. *Two renderers.* Drawing the page from nodes with a new renderer would duplicate SPEC-011.
   `speak()`'s lines are already NVDA-shaped announcements, so `mirrorPieces` draws them.
2. *Repeated lines.* A plain "find the first equal line" would send every "link Source" to the
   first one. The search starts after the current position.

**MEDIUM**

3. *Status as a live region.* A progress count that NVDA announces would be heard, logged, and
   fed back as unexpected speech. AC-7.
4. *The read in the full tab.* The service worker's `read` message reaches every extension
   page, so the full tab receives it without new plumbing; the tab is read with the grant from
   the icon press.

**LOW**

5. Thresholds rest on two pages. They are constants in one place.

**Verdict:** ready to implement.
