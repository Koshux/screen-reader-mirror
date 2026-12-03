---
id: SPEC-014
title: Where NVDA's words came from, and getting started from inside the tool
status: in-progress # Stage 2.5 on 2026-12-02, see section 11; slices A, B (steps and messages) and C built 2026-12-03, the carried add-on file (B3) included; A confirmed by the operator with NVDA on one machine; B's download not yet tried by the operator
journeys: [JNY-012, JNY-011]
target: extension # and the NVDA add-on, in its own repository
created: 2026-12-02
---

# SPEC-014: Where NVDA's words came from, and getting started

> One spec round for two journeys, as the operator decided on 2026-12-02: both change what
> passes between the NVDA add-on and the extension. It is built as three slices, in this
> order: A (JNY-012), B and C (JNY-011). The operator's decision on 2026-12-03: the spec and
> its implementation are on one branch and one pull request. Where this spec says "its own
> PR", read "its own commits on that PR".

> **Self-review applied (Stage 2.5, 2026-12-02).** Reviewed against `packages/extension/src`
> on `main` at 74e298c, the add-on at 0.1.3, and NVDA's source at `release-2026.1` and
> `release-2026.3.2`. Corrections folded in; findings in section 11.
> 1. NVDA gives a document to an add-on only after the focus has been in it. A panel that was
>    only ever under the mouse has none, so the add-on also looks upwards from the object.
> 2. "This panel" means the connected extension's own pages, not any extension's page.
> 3. The address of a document is read inside the add-on and never leaves it. One of three
>    words does.
> 4. The add-on's part runs before every utterance, on NVDA's own thread. It is bounded, its
>    answer for an object is remembered, and it can never stop NVDA speaking.
> 5. Slice A starts with a trial on a running NVDA, on both versions. What the trial shows may
>    change the design before the rest is built.

## 1. Summary

**Slice A (JNY-012).** The add-on says, with each utterance, one word for what it was about:
this tool's own pages, some other web document, or anything else. The panel uses it. Words
about the page are matched and shown as now. Words about anything else are still shown, set
apart and marked, never matched to a line, and never move the current row. While NVDA is not
reading the page, the panel says so.

**Slice B (JNY-011).** The panel hands over the add-on file, says what to do in NVDA, and names
the part that is missing when the connection fails. The pairing code stays.

**Slice C (JNY-011).** With no screen reader at all, the developer can step through the lines
NVDA is expected to say, each outlined on their page, marked as worked out and not heard.

## 2. Acceptance criteria

### Slice A: what the words were about

- **AC-1** Each `speech` message from the add-on carries `about`: `"tool"`, `"web"`, or
  `"other"`. It is left out when the add-on cannot tell. The `hello` message carries the
  add-on's version and `"about": true`.
- **AC-2** `"tool"` is given only when the object NVDA was reading is in a document whose
  address begins with the origin of an extension page that is connected to the bridge at that
  moment. `"web"` is any other document that has an address. `"other"` is everything else.
- **AC-3** The object NVDA was reading is the object under the mouse while NVDA is handling a
  mouse move, and the focus object otherwise.
- **AC-4** No address, title, program name, or window is put in any message, written to
  NVDA's log, or kept after the utterance. A test reads every message the bridge can send and
  finds only the fields of this spec.
- **AC-5** Working out `about` never raises into NVDA and never holds up speech: any failure
  gives no `about`; the answer for an object is remembered while NVDA stays on that object;
  looking upwards from an object stops after 30 steps.
- **AC-6** The add-on imports no module beyond the allowed list its test already holds it to.
- **AC-7** In the panel, an utterance is **about the page** when `about` is `"web"` and the
  tab being followed is the tab in front in its window, or no page is being followed at all
  (the lists then show any web page's words plainly, as they always have). It is **about this panel** when
  `about` is `"tool"`. Otherwise, with `about` present, it is **elsewhere**. With no `about`
  it is **not known** and handled exactly as today.
- **AC-8** An utterance about this panel or elsewhere: is not matched to any line; does not
  change the current row, the outline's target, or the counts of lines read; is never shown
  as "Not on the page".
- **AC-9** No utterance is left out. In "Words only" and the first re-built page, one about
  this panel or elsewhere stays in its place as a thin, faint line with a tag, `this panel` or
  `elsewhere`. In the first re-built page it is words only: no heading, link, or control is
  drawn for it.
- **AC-10** In the whole-page view, a band under the headings gives how many utterances were
  not about the page, and the last one with its tag. It is shown only when there is at least
  one. No row is added for them. Clear empties it.
- **AC-11** While the latest utterance is not about the page, the line under the controls
  begins "Not following: NVDA is reading this panel." or "Not following: NVDA is reading
  something else.", followed by the count for the page. The current row's mark reads "NVDA was
  here" and is faint, and the outline on the real page is dimmed. The next utterance about the
  page puts all three back.
- **AC-12** None of the elements of AC-9 to AC-11 is a live region, takes the focus, or
  scrolls the view.
- **AC-13** With an add-on or helper that sends no `about`, the panel works as it does today
  and says once, in the status line when it connects, that this sender cannot tell the
  panel's own words from the page's, and which version of the add-on can.
- **AC-14** A control in the panel can be used with the mouse or the keyboard while following
  a page, and the page's rows and current row are the same before and after.

### Slice B: getting the add-on from inside the tool

- **AC-15** The live view's instructions are for the add-on: get it here, open it, accept
  NVDA's question, choose the item in NVDA's Tools menu, paste the code, Connect. The steps
  for the terminal helper and the logging level are no longer the first thing shown.
- **AC-16** The panel offers the add-on file carried in the extension as a download, with its
  version, its licence (GPL-2 or later), and the address of its source. Only once ADR-0007 is
  accepted and the add-on's repository is public; until then the panel names the add-on and
  says where it will be, and carries no file.
- **AC-17** The carried file matches its recorded SHA-256, and the version in its manifest is
  the version the panel names.
- **AC-18** Each way of not connecting names the missing part and the one thing to do: no
  answer (NVDA not running, or the item in its Tools menu not chosen); the code not accepted;
  locked for a minute; something else answering; the connection ending.
- **AC-19** When the add-on that connects is older than the one carried, the panel says so
  and offers the newer file. It still works with the older one.
- **AC-20** The pairing code is asked for as now. It is not stored, and nothing connects
  before the developer presses Connect.
- **AC-21** The manifest's permissions are unchanged. The one network call stays in
  `src/live.ts`, to `127.0.0.1`.

### Slice C: stepping through with no screen reader

- **AC-22** In the reading called "NVDA (in Chrome)", Next and Previous move through the
  expected lines, and choosing a line goes to it. The line's element is outlined on the page
  with its expected words.
- **AC-23** That outline and the list both say that the words are worked out from the page
  and not heard, in words and in look, so they cannot be taken for the outline that follows
  real speech.
- **AC-24** The same place says that real words need NVDA, and leads to the live view.
- **AC-25** Stepping needs no add-on, no connection, and no permission beyond today's.

## 3. Design

### What NVDA offers (read from its source, both versions)

- A handler of `speech.extensions.pre_speech` is given the sequence, the symbol level, and
  the priority. No object and no reason. So what the words were about has to be worked out.
- A mouse move is raised as an event that global plugins are offered first. Calling the next
  handler runs NVDA's own handling at once, and that handling speaks inside the call.
- `api.getFocusObject()`, an object's `treeInterceptor`, and a browse-mode document's
  `documentConstantIdentifier` (for Chrome and Firefox: the value of the document object,
  which is its address) exist under the same names in both versions.
- Not checked on a running NVDA: that Chrome gives the side panel's address in that way, and
  how long these calls take. Task A1 is that check.

### The add-on (its own repository, version 0.2.0)

- `about.py`, new, with no NVDA import so it is tested on its own:
  `classify(address, origins)` gives `"tool"`, `"web"`, or `"other"`.
- `__init__.py`:
  - `event_mouseMove(self, obj, nextHandler, x, y)` keeps `obj` for the length of the call to
    `nextHandler()` and forgets it after, in a `finally`.
  - `_onSpeech` takes that object, or the focus object, finds its document's address, and
    passes the word from `classify` to `bridge.say(parts, about)`.
  - The address: the object's tree interceptor's `documentConstantIdentifier` when it has
    one. Otherwise the value of the nearest ancestor whose role is document, looking at most
    30 objects up. All of it in one `try`; any error means no word.
  - The last object and its word are kept, so NVDA staying on one object costs one lookup.
- `bridge.py`: `say(parts, about=None)`; the set of origins of connected clients; `hello`
  gains `addon` and `about`.

```
{"type":"hello","nvda":"2026.3.2","addon":"0.2.0","about":true}
{"type":"speech","parts":["button","Pause"],"about":"tool"}
{"type":"speech","parts":["heading","level 1","Welcome"],"about":"web"}
{"type":"speech","parts":["Document1, Word"],"about":"other"}
{"type":"speech","parts":["link","Home"]}            // could not tell
```

The terminal helper (`pnpm nvda:listen`) reads NVDA's log, which does not hold this. It keeps
sending no `about`, and AC-13 covers it.

### The panel (`packages/extension/src`)

- `live.ts`: `parseMessage` accepts `about` when it is one of the three words and drops any
  other value; `onSpeech(parts, about)`; `onOpen(nvda, addon)`.
- `follow.ts`: `subjectOf(about, followedTabInFront)` gives `"page" | "panel" | "elsewhere" |
  "unknown"` (AC-7). `followingText` gains the "Not following" beginning (AC-11).
- `panel.ts`: keeps whether the followed tab is in front, from `chrome.tabs.onActivated` and a
  query when following starts (no new permission). For each utterance: subject first; only
  "page" and "unknown" go to `outline()`. Others go to the lists as marked lines, to the band,
  and set "not following".
- `render.ts`: `renderUtterance(doc, parts, subject)` adds the tag and the class.
- `mirrorPage.ts`: `aside(parts, tag)`, a words-only line.
- `sitePage.ts`: `elsewhere(parts, tag)` updates the band; `away(on)` switches the current
  row's mark; `STATUS.was = "NVDA was here"`.
- The dimmed outline on the real page is the existing `"dim"` request. Nothing about the
  utterance is written into the page.

### Slice B

- `packages/extension/addon/`: the built add-on file, `COPYING`, `NOTICE.md`, and
  `addon.json` (`version`, `sha256`, `source`). Copied into `dist` by the build. The panel's
  link is an ordinary download of an extension file.
- `panel.html`, `panel.ts`: the steps of AC-15; `LIVE_ENDS` rewritten for AC-18; the version
  line of AC-19 from `hello.addon` against `addon.json`.
- The helper's steps move into the helper's own README, with one line in the panel pointing
  there.

### Slice C

- `panel.ts`, `render.ts`: Next, Previous, and choosing a line in the "NVDA (in Chrome)"
  reading; the read already gives the lines and keeps their nodes in the tab (SPEC-012).
- `messages.ts`, `highlight.ts`: `ShowRequest.kind?: "expected"`, drawn in its own style with
  the word "Expected" in the label.
- A mock-up is shown to the operator before this slice is built.

## 4. File-level changes

| File | Slice | Change |
|---|---|---|
| add-on: `about.py`, `__init__.py`, `bridge.py`, `manifest.ini`, `tests/` | A | the word for each utterance; 0.2.0 |
| `packages/extension/src/live.ts`, `follow.ts`, `panel.ts`, `render.ts`, `mirrorPage.ts`, `sitePage.ts` | A | section 3 |
| `packages/extension/public/panel.html`, `panel.css` | A, B, C | marked lines, band, mark; the steps; stepping |
| `packages/extension/addon/*`, `tsup.config.ts` | B | the carried file and its notice |
| `packages/extension/src/messages.ts`, `highlight.ts`, `extract.ts` | C | the expected outline |
| `packages/extension/test/*.test.ts` | A, B, C | section 8 |
| `packages/extension/README.md`, `packages/cli/README.md` | A, B, C | what the marks mean; the steps; the helper's steps |
| `docs/decisions/ADR-0007-*.md` | B | the carried add-on |
| `packages/core` | | unchanged, so no changeset |

## 5. Edge cases

- **A document NVDA has not had the focus in.** No tree interceptor; the ancestor walk finds
  the document, or gives up and sends no word.
- **Frames in the page.** Part of the page's own document for NVDA; the word is `"web"`.
- **The browser's own parts** (address bar, tab strip, menus). No document address: `"other"`.
- **The panel opened in a full tab.** Its address is the extension's: `"tool"`.
- **Another extension's page.** Not a connected origin: `"web"`, and since the followed tab
  is not in front, elsewhere.
- **Another tab in front in the same window.** Since SPEC-012 the panel follows the tab in
  front: it reads the new tab when the icon has been pressed on it, and otherwise stops
  following and says to press the icon. Until that read answers, `"web"` words are elsewhere.
  After a refusal no page is followed, and the words are listed plainly. They are never
  matched to the earlier page.
- **A second browser window, or another browser, with the followed tab still in front in its
  own window.** The panel cannot tell this from the page. The words are tried against the
  page's lines and, when they fit none, shown as "Not on the page", as today. Known limit;
  see section 11, point 8.
- **NVDA's own messages and typed characters.** They have no object; they take the word of
  the focus object.
- **Two panels connected.** Each origin connected counts for `"tool"`.
- **Pause.** Unchanged: what is said while paused is dropped, by the developer's own act, and
  the panel says so (SPEC-010 AC-9).
- **Shadow DOM, `aria-hidden`, `alt`, `aria-labelledby`, live regions on the page.** Not
  touched by slices A and B. Slice C outlines the nodes SPEC-012 already keeps.

## 6. Privacy check (mandatory)

- **Core:** unchanged. No network, no new dependency.
- **What the add-on reads that it did not before:** the address of the document NVDA is
  reading, for the length of one comparison. It is compared with the connected extension's
  origin and dropped. It is not sent, logged, or kept (AC-4).
- **What crosses to the extension that did not before:** one of three words per utterance,
  and the add-on's version. The extension learns that NVDA was reading "some web document" or
  "something else", never which.
- **Where it goes:** the same loopback connection, to extension pages on the same machine
  that hold the pairing code (ADR-0006). No new address, no new permission.
- **What the panel keeps:** as before, in memory, gone with the panel. Words that are not
  about the page were already listed; they are now marked.
- **What is written into the real page:** as SPEC-012. Nothing from an utterance that is not
  about the page.
- **The carried file:** a download the developer starts. The extension does not run it.

## 7. Task breakdown

Slice A
- [x] A1. Trial, by the operator, on NVDA 2026.1 and the current version: mouse over the
      panel, keyboard in the panel, the page, another tab, another program, the address bar.
      Record what each gave and whether speech felt slower. Change this spec if it disagrees.
      The trial uses the build of A2 and A3 below, whose marks show the word for each line, so
      no throwaway build was made (2026-12-03). Result, 2026-12-03: on the operator's own
      laptop, "it is working flawlessly". Not run on NVDA 2026.1: the work laptop could not
      be used. The operator's decision: assume it works there, and fix it later if it does not.
- [x] A2. Add-on 0.2.0 with its tests. Committed in its own repository (53a4b1a).
- [x] A3. Panel: subject, marked lines, band, "not following", tests.
- [ ] A4. READMEs, `pnpm verify`, Stage 5.5, log, PR. The add-on is committed in its own
      repository.

Slice B
- [x] B1. Operator: the add-on's public repository; ADR-0007 accepted. Both on 2026-12-03.
- [x] B2. The steps and the messages (AC-15, AC-18, AC-20), which do not wait for B1. From
      a mock-up the operator chose: the add-on's steps only, the helper as one line pointing
      to its README; a message for no answer that names both causes. While connected the
      steps fold to one line. Built 2026-12-03; not yet looked at by the operator.
- [x] B3. The carried file, its notice, its sum, the version line (AC-16, AC-17, AC-19).
      Built 2026-12-03; see the backfill below. The download has not been tried in a browser.

Slice C
- [x] C1. Mock-up to the operator. Chosen 2026-12-03: Previous and Next with the position,
      and any line can be clicked; a notice that the words are worked out and not heard, with
      a button to the live view; on the page a dashed outline and a label that starts
      "Expected, not heard:".
- [x] C2. Stepping and the expected outline, tests. Built 2026-12-03; not yet run by the
      operator.

### Backfill, 2026-12-03: the three parts of a heard row

Not in this spec's journeys; it came from the operator using the whole-page view of SPEC-013
while testing slice A, and is on this PR because the PR was open. A row marked "Heard" showed
NVDA's words as chips and, under them, an unlabelled drawing. The drawing is NVDA's own words
as HTML, and words with no shape ("out of list") are not in it, so it read as a second,
shorter set of words: the operator took it for the expectation and took the row for a
mismatch. The words had matched exactly.

From a mock-up the operator chose: every heard row has three labelled parts, always, in this
order. "NVDA said": the chips. "Expected": the expected words written out in full, with "same
words" or "differs" beside the label. "NVDA's words drawn as HTML": the drawing, with a line
"Not drawn: ..." for words it has no shape for. When the words differ, "Expected words drawn
as HTML" follows. A row for speech that is no line of the page has no "Expected" part.

### Backfill, 2026-12-03: moving up the page

The operator moved up the page with NVDA and many rows turned "Heard differently". NVDA
announces a container (a landmark, a list, a table) on the line where its edge is crossed.
Moving down that is the container's first line; moving up, its last. The expected lines are
worked out for moving down, so on the way up the announcement is on another line than
expected, and both lines were reported as differences. The page was not at fault and NVDA was
right.

From a mock-up the operator chose: such a row counts as heard, with a note.

- When NVDA's words and the expected ones are the same once container announcements are
  taken out, the row is "Heard". The verdict beside "Expected" reads "same words, apart from
  where a container is announced", and a note names the announcement that was expected and
  not said, or said and not expected, and says why.
- A row whose other words differ is still "Heard differently".
- A short line (two words) whose list or landmark was announced elsewhere is now found too.
  Before, it matched nothing and was listed as "Not on the page".
- The label on the real page shows NVDA's words for such a line, without "expected:".
- **"visited".** The operator took it for the cause. It is not: NVDA says it for a link whose
  address is in the browser's history, in either direction, and the comparison has always
  left it out, since the page cannot show it. Nothing on the row said so. A row where NVDA
  said "visited" now carries a line saying it is not compared and why.
- Known limit: the tool does not know which way NVDA is moving. It recognises the result, not
  the direction.

### Backfill, 2026-12-03: the carried add-on file

From a mock-up the operator chose the download inside step 1, with one small line under it.

- `packages/extension/addon/` holds four things: the built file, `COPYING`, `NOTICE.md`, and
  `addon.json` (file, version, SHA-256, licence, source, release). The build copies the folder
  to `dist/addon`.
- The file is the one the operator built and published as release `v0.2.0` of the add-on. It
  was copied in at the operator's instruction, and its sum was compared with the release's
  own digest: they are the same. ADR-0007 point 6 stands for every later file.
- The panel writes the source's address without a scheme, as words and not as a link. The
  panel page and the sources hold no address that could be loaded, and the existing tests of
  that stay as they were. The full address is in `NOTICE.md` and `addon.json`.
- AC-19, narrowed by what the add-on gives: add-ons before 0.2.0 send no version, and neither
  does the terminal helper, so the two cannot be told apart. For them the panel says that what
  connected gave no version, that if it is the add-on it is older, and offers the file. For an
  add-on that gives an older version it names that version. The line sits under the controls,
  is not announced, and goes when the connection ends.
- The version the panel names is in `liveText.ts` (`CARRIED`) and in `panel.html`. A test
  holds both to `addon.json`, and `addon.json` to the file's own manifest.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1, AC-4 | every message the bridge sends has only the known fields; `hello` has `addon` and `about` | unit, loopback | add-on `tests/test_bridge.py` |
| AC-2 | `classify`: the connected origin; another extension; a web address; none; an origin that is only a prefix of another | unit | add-on `tests/test_about.py` |
| AC-3, AC-5 | with stand-in objects: the mouse object is used only inside the call; an error gives no word; 31 ancestors gives no word; the same object is looked up once | unit | add-on `tests/test_about.py` |
| AC-6 | the existing allowed-imports test, over the new file too | unit | add-on `tests/test_bridge.py` |
| AC-1 | `parseMessage` keeps the three words and drops any other value | unit | `live.test.ts` |
| AC-7 | `subjectOf` for each word, with the tab in front and not, and with none | unit | `follow.test.ts` |
| AC-8, AC-14 | rows, current row, and tally are the same before and after utterances about the panel and elsewhere | DOM | `sitePage.test.ts`, `follow.test.ts` |
| AC-9 | the marked line in both lists; no heading, link, or control drawn for it | DOM | `render.test.ts`, `mirror.test.ts` |
| AC-10 | the band: absent at first, count and last, emptied by reset | DOM | `sitePage.test.ts` |
| AC-11 | the text for each case; the mark changes and comes back | unit, DOM | `follow.test.ts`, `sitePage.test.ts` |
| AC-12 | none of the new elements has a live-region attribute or `tabindex` | DOM | `manifest.test.ts`, `sitePage.test.ts` |
| AC-13 | no `about` in `hello`: the note's text; utterances handled as before | unit | `follow.test.ts`, `live.test.ts` |
| AC-15, AC-18, AC-20 | the page's steps; one message per way of ending, each naming a part and an action; no stored code | DOM, unit | `manifest.test.ts`, `live.test.ts` |
| AC-16, AC-17 | the file's sum; the version inside it; the notice names licence and source | unit | `addon.test.ts` (new) |
| AC-19 | older, same, and newer versions against the carried one; no version given | unit, DOM | `addon.test.ts` |
| AC-21, AC-25 | the existing manifest and no-network tests, unchanged | unit | `manifest.test.ts` |
| AC-22, AC-23, AC-24 | next, previous, choose; the request's kind; the label's word; the list's statement and its way to the live view | unit, DOM | `render.test.ts`, `highlight.test.ts` |

With a running NVDA, on both versions: task A1, and each slice before its PR. That is the
operator's check.

## 9. Risks & rollback

- **Chrome may not give the panel's address the way this design reads it.** Task A1 finds
  out first. If it does not, the fallback is the role and name of the document object, which
  tells more than a word and would come back to the operator.
- **Speech slows down.** The lookup is on NVDA's thread. It is remembered per object and
  bounded; A1 records how it feels. If it cannot be made unnoticeable, the word is worked out
  on focus and mouse events only, never at the moment of speech.
- **The word is wrong at the edges** (speech queued from one place and spoken after NVDA
  moved). A wrong `"tool"` hides nothing: the words are still shown, marked. A wrong `"web"`
  is today's behaviour.
- **A store questions the carried file.** Fall back to a link to the add-on's release
  (ADR-0007).
- **Rollback:** each slice is its own PR. Without `about` the panel is as it is today, so an
  add-on 0.2.0 with an older panel, and the reverse, both work.

## 10. Non-goals

- Removing or weakening the pairing code.
- Bringing back the button that opened a row's HTML. This spec makes it possible; it is not
  asked for.
- A view for reading what NVDA says about other programs.
- Telling a second browser window from the page (section 11, point 8).
- Installing NVDA, or the add-on, for the developer. NVDA asks; the developer accepts.
- Store listings; other screen readers; Firefox.
- The faults seen on eur-lex.europa.eu, and any change to `speak()` or to core.

## 11. Stage 2.5 review (2026-12-02)

**HIGH, resolved in the spec**

1. *No document for a panel that never had the focus.* NVDA makes a tree interceptor when
   the focus enters a document. The case this spec exists for, the mouse passing over the
   panel, would have had none. Design: the ancestor walk, and no word when it fails.
2. *Any extension's page counted as this panel.* A prefix test on `chrome-extension://`
   would mark another extension's speech as the tool's. AC-2: the connected origin only.
3. *The address leaving the add-on.* The simplest build would send it and let the panel
   decide. AC-4 forbids it and tests for it.
4. *Work before every utterance on NVDA's thread.* An exception there could stop speech for a
   screen reader user. AC-5: one `try`, remembered per object, bounded.
5. *Built on an unchecked belief about Chrome.* Task A1 comes first and may change this spec.

**MEDIUM**

6. *"Never leave out" and Pause.* Pause drops words. It is the developer's own act, asked for
   by the operator in SPEC-010, and the panel says so. Left as is; the operator may say
   otherwise.
7. *The feedback loop.* The new line, band, and marks change as NVDA speaks. None is a live
   region (AC-12). With `about`, the panel's own speech is marked in any case.
8. *A second browser window or another browser.* The panel sees the followed tab still in
   front in its own window and cannot tell. To close it, the extension would have to give the
   add-on the page's address, or the add-on would have to say more than a word. Not done;
   the result is today's behaviour, not a new fault.
9. *The carried file is a binary nobody reviews line by line.* The sum, the operator's build
   from a tag, and the test of AC-17. Agents do not replace it.
10. *Reuse.* Matching, the tally, the rows, and the outline are the existing ones; this adds a
    step in front of them. The add-on's bridge keeps its checks unchanged.

**LOW**

11. The words "this panel" and "elsewhere" are the operator's to change.
12. A `speech` message with an unknown `about` value is treated as having none.

**Gap analysis.** No new dependency, no new permission, no change to core or its public API,
so no changeset. One decision record (ADR-0007), proposed. The add-on's version goes to
0.2.0 because the protocol gains a field; older and newer sides still work together.

**Verdict:** ready for task A1. The rest of slice A waits for what A1 shows.
