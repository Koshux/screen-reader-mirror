---
date: 2026-11-30
spec: SPEC-008
branch: feat/SPEC-008-text-transform
status: complete
---

# Log: SPEC-008, text and names follow CSS text-transform

## How it was found (operator, 2026-11-30)

The operator loaded the extension MVP (PR #78) beside NVDA's Speech Viewer on a real site. NVDA
said "BECOME A MEMBER", "21+ · MALTA RESIDENTS", "heading level 1 HARM"; the panel showed
"Become a member", "21+ · Malta residents", "heading level 1 Harm reduction first". The page
uses `text-transform: uppercase`. A probe in Chrome confirmed that Chrome's tree holds the
transformed text.

The operator's wider point, recorded because it sets the order of the next work: the tool must
show every word the screen reader utters, so that someone who mutes the screen reader still
sees what a blind user gets. Roles and names alone miss that goal. "same page link", "main
landmark", "out of region", and NVDA reading a heading one line at a time are not in the panel
yet. The tool is to be built around how NVDA works. That is the NVDA profile (#10), next.

## Decisions (operator, 2026-11-30)

1. The casing applies in **both modes**, not Chrome mode only. AccName 1.2 reads a text node's
   contents as written and CSS Text 3 says `text-transform` has no effect on the underlying
   content; the default rests on CSS Text 3's note that accessibility interfaces may convey the
   apparent casing. The agent had recommended Chrome mode only. The README states that this is
   the one place the default goes beyond AccName.
2. The extension panel keeps the W3C reading as its default.

## What changed & why

- `packages/core/src/textcase.ts` (new): `caseOf`, `applyCase`, `langOf`.
- `linearize.ts`: `appendText` cases each piece of a text run by its holder's computed
  `text-transform`; `buildNode` passes the finished name through `caseName`.
- `roles.ts`: `caseName`. The name is still computed by `dom-accessibility-api`, which reads
  text nodes itself and has no hook for them. The casing is laid over the finished name: the
  text nodes the name can come from (aria-labelledby targets, labels, the element's own content
  when its role is named from content, a caption, legend, or figcaption) are looked for in the
  name in order and replaced by their cased text. Attribute text is in no text node and stays.
- Probe page `text-transform.html` (five cases), `text-transform.test.ts`, README section,
  `patch` changeset.

Chrome's rules, read from its tree: text from `aria-label`, `alt`, `title`, `placeholder`, and
an input's `value` is not transformed; label and aria-labelledby text is; `capitalize` starts a
word after anything that is not a letter, digit, underscore, or apostrophe ("E-Mail", "It's",
"O'clock", "3rd", "Über_x", "(Malta)", "A.B") and a word split across elements is one word;
`lang="tr"` gives "İSTANBUL"; `font-variant: small-caps` changes nothing.

## Tests

- `pnpm verify`: green. 198 passed and 4 expected-fail pins, 13 files (8 new tests). This branch
  is from `main` without PR #78, so the extension's tests are not in this count.
- Chrome oracle, Chrome mode: `text-transform.html` 0 differing lines on the first run.
  Unchanged: fidelity-followups 5, mismatches 0, web-components 7, live-regions 5,
  browser-modes 0, and the four real pages 0 each. The real-page goldens did not change.
- Not checked: Firefox and Safari; the operator's own site (the engine was run on the probe
  page, which copies its patterns, not on the site).

## Self code review

Stage 5.5 on `git diff origin/main...HEAD`, 2026-11-30.

- HIGH: none.
- LOW, fixed: `appendText` read the style for blank text nodes too; it now reads it only for a
  piece with visible characters.
- LOW, kept: `caseName` visits the text under every element named from content, also on pages
  with no `text-transform`. The name library already reads the style of each of those elements.
- LOW, kept and stated in the README: matching by text can case words an attribute repeats
  (SPEC-008 §9).
- Privacy: no network; reads computed style and `lang` only.

## State at end of session

Branch `feat/SPEC-008-text-transform` from `main` at e3dd6a0, pushed; PR #79 open. PR #78 (the
extension) is still open; the two do not touch the same files.

## Hand-off notes

1. Operator: merge #78 and this PR in either order, then `pnpm build` and reload the extension
   to see the capitals in the panel.
2. Next, by the operator's stated goal: the NVDA profile (#10). Inputs from the operator's
   screenshot: "same page link" for a link whose address points into the page (the engine must
   expose that), "main landmark", "<name> region", "out of region", a heading read one line at
   a time with "heading level 1" on each line, and two flex items read on one line ("OPENING
   SOONHOURS TO BE ANNOUNCED") where Chrome's tree has two texts. Exact words can only be
   guaranteed by capturing NVDA's speech (#72); a profile is a model of them, checked against
   captures.
3. Then: the label-in-name mismatch spec, and the web page and bookmarklet.
