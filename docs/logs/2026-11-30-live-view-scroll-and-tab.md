---
date: 2026-11-30
spec: SPEC-011
branch: fix/live-view-scroll-and-tab
status: complete
---

# Log: the live view stays usable while NVDA speaks

## How it was found (operator, 2026-11-30)

After merging the mirror drawing (PR #90) the operator reported two problems: "I cannot pause
as it keeps scrolling down", and the drawing "is in the side panel so it keeps scrolling and
hard to visualise".

Cause of the first: every new line called `scrollIntoView`, which dragged the panel to the end
and carried the Pause button, at the top, out of reach. Cause of the second: a side panel is
about 400 pixels wide, too narrow to read a re-built page.

## What changed & why

- The pairing row, the view choice, and a new "Keep the newest line in view" tick box are in a
  bar that stays at the top of the panel (`position: sticky`).
- New lines scroll the view only while that box is ticked and the reader is at the end of the
  list. Scrolling back to read is respected until the reader returns to the end. On connecting,
  the bar is brought to the top.
- "Open in a full tab" opens the same page in a browser tab (`panel.html#live`), wide, with the
  set-up text hidden and larger type in the drawing. A connected panel hands its pairing code
  to the tab over a `BroadcastChannel`, which reaches only this extension's own pages; the code
  is not stored. The panel then stops listing.
- No new permission: opening one of the extension's own pages needs none.
- SPEC-011 gains AC-7 and AC-8; README.

## Tests

- `pnpm verify`: green (count in the PR). The page test checks the bar, its controls, and that
  it is sticky.
- End to end in headless Edge, panel 420 by 700: after 60 lines the view is at the end and the
  Pause button is at the top of the view; after scrolling back, 10 more lines leave the scroll
  position unchanged; the full tab opens wide, connects with the handed-over code, and receives
  the next lines while the panel receives none. One defect found and fixed there: following
  never started, because the page was not at its end when the first line arrived.
- Not checked: on screen with a running NVDA (the operator's check).

## Second round the same evening: real HTML, and a wrong drawing (operator)

With the add-on connected the operator sent a screenshot: headings read "level 1 James Lanzon",
links "(no text)", and said "I expected an html output", "still premature for devs".

- **The wrong drawing** was a fault between the add-on and the parser. NVDA hands an add-on the
  speech sequence before it removes empty strings; the log, which the parser was written from,
  is written after. The parser reads a blank as "this control is empty", so every empty string
  broke a heading or a link. Fixed in the add-on (0.1.2: empty strings are not passed on; a
  string of one space, which NVDA does speak, is) and in the panel (`live.ts` drops them too).
- **Real HTML.** The chip drawing is replaced by `mirrorPage.ts`, which builds real elements,
  nested as NVDA enters and leaves containers. The container is `inert`, which keeps focus and
  screen readers out, so the earlier reason for avoiding real elements no longer applies.
  SPEC-011 AC-3 and AC-5 are rewritten; `renderMirrorRow` and the indent helpers are removed.
- Tests: the page builder is tested on every line of the recording (every page word present;
  real headings and lists made), on nesting and closing, on flags, and on markup in speech
  staying text. Seen in headless Edge: a white, unstyled page with a real `h1`, links, a list,
  an input, a check box, a select, an empty button flagged "no name".

## Third round: the look (operator)

Shown the white, unstyled page, the operator said they had liked the styled version, and named
the real problem: a page re-built on a new background is not familiar, so it does not feel like
a mirror of what they see. The styled look is restored on the real HTML (styles only; the
elements stay real and `inert`). Asked how to bring the context back, they chose both: the
element NVDA is reading outlined on the real page with NVDA's words beside it, first; then the
re-built copy in the site's own colours and fonts. Both are the next spec (SPEC-012, revised).

## Self code review

Stage 5.5, 2026-11-30. HIGH: none. LOW, kept: the set-up text in the full tab is hidden with
`:has()`, which Chrome and Edge support at the manifest's minimum version 116; the hand-over
needs the panel to be open and connected when the tab opens, otherwise the tab asks for the
code as the panel does.

## State at end of session

Branch `fix/live-view-scroll-and-tab` from `main`, pushed; PR open.

## Hand-off notes

Step two (the whole page drawn up front, a highlight following the speech) is next, and the
full tab is where it will have room.
