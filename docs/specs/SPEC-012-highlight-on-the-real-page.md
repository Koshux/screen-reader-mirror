---
id: SPEC-012
title: The element NVDA is reading, outlined on the real page with its real words
status: in-progress # Stage 2.5 on 2026-11-30, see section 11; built, awaiting the operator's check
journeys: [JNY-010]
target: core, extension
created: 2026-11-30
---

# SPEC-012: The highlight on the real page

> Revised on 2026-11-30. The first draft drew the whole page in the panel and followed the
> speech through that drawing. The operator then chose a different step: outline the element
> NVDA is reading on the actual page, with NVDA's own words beside it, because a page re-built
> on a new background "is not familiar". The matching logic from the first draft (`follow.ts`)
> is kept; the panel drawing of the whole page is dropped.

> **Self-review applied (Stage 2.5, 2026-11-30).** Reviewed against `linearize.ts`, `speak.ts`,
> `profiles/nvda.ts`, `extract.ts`, `read.ts`, `panel.ts`, `action.ts`, the manifest, and
> ADR-0004. Findings in section 11. Key corrections:
> 1. Speech that matches no line is never written into the page. The earlier plan gave it a
>    label on the page, which would put words from another program or tab into the page's DOM.
> 2. The label lives in a closed shadow root made in the extension's isolated world, so the
>    page's scripts cannot read NVDA's words from it.
> 3. The overlay is attached to the `html` element, outside `body`, and is `aria-hidden` and
>    `inert`, so neither the engine nor NVDA reads it.
> 4. The page is never scrolled by the tool. NVDA moves the page itself.
> 5. The core callback is kept off the inner walk in `contentName`, which would report
>    indexes of a throwaway list.

## 1. Summary

In the live view, while NVDA speaks, the element it is reading is outlined on the real page in
the user's browser, and a small label beside it shows NVDA's exact words. The page keeps its
own look; nothing is re-built. This is the "mirror of what I see, from the screen reader's
point of view" (JNY-010, operator, 2026-11-30).

How: the tab is read once in the "nvda" mode, which gives the lines NVDA is expected to say and,
through a new core option, the DOM nodes behind each line. Each real utterance is matched to a
line (`matchUtterance`), and the tab is asked to outline that line's nodes.

The look was chosen by the operator from a mock-up on 2026-11-30:

- A solid outline around the element, and a dark label right under it (above it when there is
  no room below) with "NVDA" and the exact words.
- When a line covers a container and something inside it ("main landmark, heading level 1
  James Lanzon"), the inner element gets the solid outline and the container a thin dashed one.

## 2. Acceptance criteria

Core:

- **AC-1** `LinearizeOptions` gains `onNode(index, sources)`. It is called once for each node
  of the returned reading order, in order, with the node's index and its DOM sources: the
  element for an element node (the `iframe` for a frame's `document` node), and the non-blank
  `Text` nodes of the run for a `text` node. It works the same through `linearize()`,
  `interpret()`, and `speak()`.
- **AC-2** With `onNode` given, the returned nodes, mismatches, and lines are identical to a
  call without it. The callback is not called for the inner walk that computes a name from
  content (`contentName`). Nodes stay plain data: no DOM reference is added to them.

Matching (kept from the first draft):

- **AC-3** `matchUtterance(lines, position, said)` finds the predicted line an utterance
  belongs to: an exact match of the words (case, spacing, and the unknowable "visited" aside),
  the next one after the position first, then the nearest before; failing that, the most alike
  line in a window around the position when it is alike enough; else none.
- **AC-4** On the reference page, the recording's utterances fed in order match their lines in
  order, all exact. An utterance equal to an earlier line matches that line; two identical
  lines are matched in turn. A line said with one word changed still matches and is reported
  as not exact; unrelated speech matches nothing; a short line (under three words) matches
  only exactly.

On the page:

- **AC-5** In the "nvda" mode the injected script keeps, in the tab's isolated world, the
  sources of every node, and leaves a highlight function there. Asked to show a line
  (`at`, `end`, NVDA's words), it outlines that line's nodes: a source that contains another
  source of the same line gets a thin dashed outline; the others share one solid outline
  around their boxes. A text run is boxed by its text, not by its parent element.
- **AC-6** The label shows "NVDA" and the exact words, as text. It sits under the solid
  outline, or above it when there is no room below, and stays inside the window. For a line
  matched by likeness it also shows "expected:" and the predicted words.
- **AC-7** A line whose content has no box on screen (visually hidden text) gets no outline
  and a label in the top right corner that says "Not visible on screen" above the words. A
  line whose box is outside the window gets a label at the top or bottom edge that says
  "Above the view" or "Below the view". The tool never scrolls the page.
- **AC-8** The overlay changes neither the reading nor the page's behaviour: it is one element
  attached to `html` (outside `body`), `aria-hidden="true"`, `inert`, `pointer-events: none`,
  fixed, with its content in a closed shadow root. Reading the page again with the overlay
  shown gives the same nodes and lines as without it. The outline follows the element when
  the page scrolls or the window is resized.
- **AC-9** Speech that matches no line is never sent to the tab. The current outline is
  dimmed and its label removed; the words stay in the panel only.
- **AC-10** NVDA's words reach the page only as text (`textContent`), never as markup.

In the panel:

- **AC-11** The live bar has a tick box "Outline on the page what NVDA is reading", ticked by
  default. With it ticked, a press of the toolbar icon on a page reads that tab in the "nvda"
  mode and keeps its lines; so does connecting when a tab is already known. A short line under
  the bar says which state applies: no page read yet (press the icon on the page), following,
  or the page cannot be read. While following it also says how many of the things NVDA has
  said since the read matched a line and how many did not, and after four misses in a row
  what to do about it. This line is not a live region, so NVDA does not announce it.
- **AC-12** Each utterance that is listed is also matched and, on a match, shown on the page.
  The highlight is cleared on Pause, Clear, Disconnect, unticking the box, and leaving the
  live view.
- **AC-13** When the tab answers that the page changed (the highlight function is gone after a
  navigation, or a source is no longer in the document), the panel reads the tab again, at
  most once every three seconds, and tries the utterance once more. When the browser refuses
  (the grant from the icon press has ended), following stops and the line under the bar says
  to press the icon on the page again.
- **AC-15** (added after the operator's first run, see section 12) When another tab comes to
  the front, the side panel follows it: the outline in the tab before is removed and the new
  tab is read, if the browser allows it (the icon was pressed on that tab before); if not, the
  line under the bar says to press the icon. The full tab view stays with the page it was
  given. This uses `tabs.onActivated`, which needs no permission and carries ids only.
- **AC-14** No new permission, no network use, and nothing stored. The manifest is unchanged.

## 3. Design

### Core: `onNode`

```ts
export interface LinearizeOptions extends VisibilityOptions {
  // ...existing options
  /**
   * Called as each node is added to the reading order, with its index in the returned list
   * and the DOM nodes it came from: the element, or the Text nodes of a text run. For hosts
   * that hold the DOM and want to point at what a node is (an outline, a scroll target). The
   * returned nodes stay plain data.
   */
  onNode?: (index: number, sources: readonly Node[]) => void;
}
```

- `Walk` gets `onNode` (copied from the options in `walkTree`) and `sources: Node[]` for the
  pending run. `walkChildren` passes the `Text` node to `appendText`, which keeps it when the
  piece is not blank and `walk.onNode` is set. `flushText` calls back after the push and
  empties the list either way.
- Element nodes call back right after `walk.out.push` in `emitByRole` (both places) and in
  `emitFrame`.
- `contentName` builds its inner `Walk` without `onNode`, so it stays silent (AC-2).
- `speak()` already spreads the rest of its options into the walk, so the option reaches it
  with no change to `speak.ts`. `SpeakOptions` extends `LinearizeOptions`, so the type follows.
- Semver: a new option is a minor (ADR-0004, point 2). No new ADR: the shape of the data does
  not change. A `minor` changeset for `screen-reader-mirror`.

Rejected: putting the element on `InterpretationNode.ref`. The node model is plain data that
crosses to the panel; a live reference breaks that contract (`types.ts`).

### Extension: in the tab

- `packages/extension/src/highlight.ts` (new, bundled into `extract.js`):
  - `pickTargets(sources: Node[][])`: flattens the line's sources; an element that is a
    composed ancestor of another source (through shadow hosts and same-origin frames) is a
    container, the rest are targets.
  - `boxOf(nodes)`: the union of the client rectangles, in the top window's coordinates. A
    `Text` node is measured with a `Range`. A node inside a same-origin frame adds the
    offsets of its frame elements. A node that is no longer connected makes the line stale.
  - `placeLabel(box, viewport, labelSize)`: under, else above, clamped to the window; the
    edge and corner cases of AC-7. Pure, so it is tested with numbers.
  - "No box on screen" is a rule of thumb: the union is at most 1 pixel wide or high, or lies
    wholly left of or above the document's origin. These are the common visually-hidden
    patterns (a 1 pixel clip, a large negative offset). Text hidden by other means (zero
    opacity, covered by another element) is outlined where it is laid out; this is stated in
    the README.
  - The overlay: a `div` on `document.documentElement` with the attributes of AC-8 and inline
    `!important` styles, so page CSS cannot move or hide it. A closed shadow root holds the
    styles, the outline boxes, and the label. Where `popover` is supported the host is shown
    as a manual popover, so it sits in the top layer and a modal dialog does not cover it;
    otherwise the highest `z-index`. One overlay per tab: a new read reuses it.
  - While a highlight is shown, `scroll` (capture, passive) and `resize` listeners redraw it
    on the next animation frame. They are removed when it is cleared.
  - Colours: the panel's own (`--role` blue for the outline, the dark label with light text),
    fixed values with a white halo on the outline so it shows on any background.
- `extract.ts`: in the "nvda" mode, passes `onNode` to `speak()` and hands the sources to
  `highlight.ts`; leaves `__screenReaderMirrorHighlight(request)` on the isolated world's
  global. `request` is `{ at, end, words, expected? }` to show, `"dim"` for AC-9, or `null`
  to clear. It answers `"shown"`, `"not-visible"`, `"outside"`, or `"stale"`.
- `messages.ts`: `HIGHLIGHT_GLOBAL`, the request and answer types.
- `read.ts`: `highlightTab(scripting, tabId, request)`, the same pattern as `readTab`: a
  stand-alone function sent as source, never throws, a refusal by the browser is `"refused"`,
  a missing function is `"stale"`.

### Extension: in the panel

- `panel.ts`: in the live view `read()` no longer returns early when the box is ticked: it
  reads in the "nvda" mode and keeps `{ tabId, lines, position: -1 }`. `onSpeech`, after
  listing the utterance, calls `matchUtterance(lines.map((l) => l.text), position, said)` and
  then `highlightTab`. Requests are sent one at a time, the newest wins.
- `follow.ts`: `progressText` and `Progress` are removed; nothing shows a progress line now.
- `panel.html`, `panel.css`: the tick box and the one-line state under the bar.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/core/src/linearize.ts` | `onNode`; sources of the pending run |
| `packages/core/test/sources.test.ts` | AC-1, AC-2 |
| `packages/core/README.md` | the option |
| `.changeset/*.md` | minor, `screen-reader-mirror` |
| `packages/extension/src/highlight.ts` | new |
| `packages/extension/src/extract.ts`, `messages.ts`, `read.ts` | sources kept, highlight function, `highlightTab` |
| `packages/extension/src/follow.ts` | progress line removed |
| `packages/extension/src/panel.ts`, `public/panel.html`, `public/panel.css` | the tick box, the state line, the wiring |
| `packages/extension/test/follow.test.ts`, `highlight.test.ts` | new |
| `packages/extension/test/extract.test.ts`, `read.test.ts`, `manifest.test.ts` | extended |
| `packages/extension/README.md`, `docs/journeys/JNY-010-*.md` | the highlight; step two as revised |

## 5. Edge cases

- **Shadow DOM and slots:** sources are the real nodes, so their rectangles are right. The
  container test walks composed parents (a shadow root's host).
- **Frames:** a node in a same-origin frame is boxed with the frame's offset added. A
  cross-origin frame has only its `document` node, so the `iframe` itself is outlined.
- **`aria-hidden`, `display: none`:** not in the reading order, so never a source. The overlay
  itself is `aria-hidden` and outside `body`.
- **Empty `alt` and missing `alt`:** a decorative image has no node and is never outlined; an
  image with no `alt` is a node and is outlined like any other.
- **Circular `aria-labelledby`:** not affected; names are computed as before.
- **Live regions:** an announcement that cuts in matches no line (or its own text line, which
  is then outlined). Either is correct.
- **A long text run that wraps:** one box around all its lines.
- **The page changes after the read:** AC-13.
- **A fixed header covers the element:** the outline is drawn above the page, so it shows
  over the header. Stated in the README.
- **NVDA reads another tab or program:** nothing matches, or a short common line ("blank")
  matches by chance and the outline moves. Pause exists for this. Only words alike to the
  page's own line ever reach the page (AC-9).
- **Wording differences between screen readers:** only NVDA has a profile; the matching takes
  the profile's lines as text and has no NVDA wording of its own.
- **The live view in a full tab:** works, since the tab to read comes from the icon press; the
  side panel is the natural place, with the page beside it.

## 6. Privacy check (mandatory)

- Core: one callback into the caller's own code. No network, no globals, no new dependency.
  The CDN build is unaffected.
- Extension: no new permission and no network use. The tab is read and drawn on only under
  the `activeTab` grant from the icon press.
- New flow: NVDA's words go from the panel into the tab. Limits: only for a matched line
  (AC-9); only as text (AC-10); into a closed shadow root made in the isolated world, which
  the page's scripts cannot open. The page can see that an element was added to `html`, and
  its size, but not its content.
- Nothing is stored. The sources are held in the tab's memory until the next read, a clear,
  or a navigation.

## 7. Task breakdown

- [x] This spec and its Stage 2.5 review.
- [x] Core: `onNode`, tests, README, changeset.
- [x] `follow.ts` tests; remove the progress line.
- [x] `highlight.ts` and tests; `extract.ts`, `messages.ts`, `read.ts`.
- [x] Panel wiring, tick box, state line, README, journey note.
- [x] `pnpm verify`, Stage 5.5, a headless browser check, log.
- [x] The operator's check with a running NVDA; then commit, push, PR.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | each node's sources on fixtures: elements, text runs split by inline tags, a frame, a shadow root, a slot | unit, fixture | `packages/core/test/sources.test.ts` |
| AC-2 | output with and without `onNode` is equal on the probe pages, for `linearize`, `interpret`, `speak`; an `a` without `href` in Chrome mode calls back once per node | unit, fixture | same |
| AC-3 | exact, forward first, backward, alike, none | unit | `packages/extension/test/follow.test.ts` |
| AC-4 | the recording against `speak()` of `nvda-reading.html`; repeats; one changed word; unrelated speech; short lines | unit, fixture | same |
| AC-5 | `pickTargets` on a container with a heading, a text run, a shadow host; the built `extract.js` leaves the function and outlines a line | unit, DOM | `highlight.test.ts`, `extract.test.ts` |
| AC-6, AC-7 | `placeLabel` with numbers: under, above, clamped, outside, no box; the "expected" line | unit | `highlight.test.ts` |
| AC-8 | attributes and placement of the overlay; `extract("nvda")` before and after a highlight gives equal results; listeners removed on clear | DOM | `extract.test.ts`, `highlight.test.ts` |
| AC-9, AC-12, AC-13 | the choice of request for a match, no match, stale, refused, as a pure function of the state | unit | `follow.test.ts` |
| AC-10 | words holding markup appear as text in the label | DOM | `highlight.test.ts` |
| AC-11 | the tick box and the state line exist; the state line has no `aria-live`; its words for each state | DOM, unit | `manifest.test.ts`, `follow.test.ts` |
| AC-15 | manual: two tabs, switch between them | manual end to end | the log |
| AC-14 | manifest unchanged | unit | `manifest.test.ts` |
| AC-5 to AC-13 | on a real page in headless Edge; then the operator with NVDA | manual end to end | the log |

To keep AC-9, AC-12, and AC-13 testable, the decision "what to ask the tab for" is a pure
function in `follow.ts` (`nextRequest(state, utterance)`), and `panel.ts` only carries it out.

## 9. Risks & rollback

- **A wrong match looks like proof.** A similar line elsewhere could be outlined. The window
  keeps matches near the reading position, a match by likeness shows "expected:", and the bar
  is high. The words list in the panel is unchanged.
- **The overlay disturbs NVDA.** An `aria-hidden` element is not in Chrome's accessibility
  tree, but this has not been seen with a running NVDA. It is the operator's check; the tick
  box turns the feature off.
- **The top layer.** Showing the overlay as a manual popover is expected to keep it above
  modal dialogs. To be confirmed in a real browser; the fallback is `z-index`.
- **Layout shifts without a scroll** (an image loads, an accordion opens) leave the outline in
  the old place until the next utterance. Accepted for now.
- **Rollback:** untick the box; or remove the wiring. The core option is additive and can stay.

## 10. Non-goals

- A re-built copy of the page in the site's own colours and fonts. That is the next spec.
- Drawing the whole page in the panel (the first draft of this spec).
- Scrolling the page, or clicking an outline to act on the element.
- Feeding differences back into `speak()` automatically.
- Other screen readers.

## 11. Stage 2.5 review (2026-11-30)

**HIGH, resolved in the spec**

1. *Unmatched speech on the page.* The carried-over plan gave speech that matches no line "a
   label only" on the page. NVDA also speaks other programs and tabs, so this would write
   their words into the DOM of the page in front. AC-9: unmatched speech never reaches the tab.
2. *NVDA's words readable by the page.* A label in the page's own DOM can be read by the
   page's scripts. The label is in a closed shadow root created in the isolated world (AC-8).
3. *The callback on the inner walk.* [`contentName`](../../packages/core/src/linearize.ts)
   shares the options with the main walk; reading `onNode` from the options there would report
   indexes of a list that is thrown away. The callback lives on `Walk`, which the inner walk
   builds without it (AC-2).
4. *Outlining every node of a line.* A line's range often starts at a landmark or list, whose
   box is most of the page. Containers are told apart and drawn dashed (AC-5; operator's
   choice from the mock-up).

**MEDIUM**

5. *The engine reading the overlay.* `extract()` reads `document.body`; the overlay is on
   `html`, and `aria-hidden` besides. AC-8 has a test for it.
6. *Scrolling.* Bringing the element into view would fight NVDA, which scrolls the page
   itself, and would change the page. AC-7: an edge label instead.
7. *A match by likeness carries NVDA's differing words into the page.* Up to 40 percent of the
   words can differ from the page's own. Limited by the closed shadow root (point 2).
8. *Stale sources.* The read is a snapshot. AC-13 reads again when a source has left the
   document, throttled, and never on a plain non-match, which would run the engine for every
   word spoken in another program.
9. *Memory.* The sources keep removed nodes alive until the next read or a clear. Cleared on
   Disconnect (AC-12).

**LOW**

10. `progressText` in `follow.ts` has no user now; removed.
11. Matching thresholds rest on two pages. They are constants in one place.
12. The first draft's AC numbers changed; no test or code cites them yet.

**Privacy requirements (threat model)**

| Concern | Requirement |
|---|---|
| Words from elsewhere written into the page | AC-9 |
| The page reading NVDA's words | AC-8 (closed shadow root, isolated world) |
| Markup in speech run as markup | AC-10 |
| New reach into tabs | AC-14 (no new permission; only under the icon's grant) |

**Gap analysis**

- Template: all sections present; every AC has a test; tasks cover the files.
- Reuse: no name or role logic is re-derived; the sources come from the one walk. `readTab`'s
  pattern is reused for `highlightTab`. `matchUtterance` already exists.
- Checklist: shadow DOM, frames, hidden content, `alt`, live regions addressed in section 5.
  Wording stays in the profile. Fixtures named in the test plan. API change: minor changeset,
  ADR-0004 point 2. No network in core. CDN build unaffected.
- Not verified here, and said so in section 9: NVDA with the overlay present; the top layer.

**Verdict:** ready to implement.

## 12. Backfill after the operator's first run (2026-11-30)

The operator reported that the outline worked on one site and not on another. Run in headless
Edge on the second site, the in-tab drawing worked: 72 lines read, every line drawn or placed,
no node stale after eight seconds, no content security policy on either site. The fault was
therefore on the panel's side, and the design had a gap there: the panel kept following the tab
the icon was last pressed on. The live view had never needed the icon before, and the side
panel stays open across tabs, so moving to another tab left the panel matching speech against
the first tab's lines, with nothing on screen to say so.

Changes: AC-15 (follow the tab in front), and AC-11's line now shows how much of the speech
matched, so a page that is not being followed, or a page whose predicted lines differ from
what NVDA says, can be told apart at a glance. With these changes the operator reported that
it works on both sites.
