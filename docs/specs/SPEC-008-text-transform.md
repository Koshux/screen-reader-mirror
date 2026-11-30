---
id: SPEC-008
title: Text and names follow CSS text-transform
status: implemented # feat/SPEC-008-text-transform; draft | spec-reviewed | in-progress | done | superseded
journeys: [JNY-007]
target: core
created: 2026-11-30
---

# SPEC-008: Text and names follow CSS text-transform

> Found by the operator on 2026-11-30, with the extension MVP beside NVDA on a real site: NVDA
> said "BECOME A MEMBER" and "HARM", the panel showed "Become a member" and "Harm reduction
> first". The page styles them with `text-transform: uppercase`.

> **Self-review applied (2026-11-30, Stage 2.5).** Reviewed against `main` at e3dd6a0.
> 1. HIGH: the first design put the casing inside `accessibleName()`. That function is called
>    by role resolution (`hasAccessibleName`, which decides whether a `<section>` is a region),
>    and casing needs the role, so it would have recursed. Casing is applied in `buildNode`,
>    where the role is known; every role decision only tests whether a name is empty, which
>    casing never changes.
> 2. MEDIUM: an element named by its `title` whose own text happens to equal the title would
>    have been cased. The text nodes consulted are limited to the ones the name can come from
>    (AC-3).
> 3. MEDIUM: the name library reads text nodes itself and has no hook for them, and the page's
>    DOM must never be changed. The name stays computed by `dom-accessibility-api`; casing is
>    laid over the finished string, piece by piece (§3). The limit of that is stated in §9.
> 4. LOW: `capitalize` needs the character before a piece, so "ma" + `<b>lta</b>` is "Malta",
>    not "MaLta". Both the text run and the name pass it.
> 5. Reuse confirmed: `ctx.styleOf` (the per-call style cache in `interpret`), `hasAuthorLabel`,
>    `takesNameFromContent`, `isHiddenFromAT`. No library applies `text-transform` to a name.
>    No API change, no network.

## 1. Summary

A page can show text in capitals with `text-transform` while its markup holds lower case. Chrome
gives a screen reader the text as shown, so NVDA reads, and may spell out, the capitals. The
engine reads the markup's text. This spec makes text runs and names follow `uppercase`,
`lowercase`, and `capitalize`, as Chrome's tree does, for JNY-007 (names word for word).

**In both modes** (operator decision, 2026-11-30). The W3C texts do not ask for it: AccName 1.2
says a text node gives "its textual contents", and CSS Text 3 says `text-transform` "has no effect
on the underlying content". CSS Text 3 also notes that "accessibility interfaces may wish to
convey the apparent casing of the rendered text to the user". The default rests on that note.
This is the one place the default goes beyond AccName's wording, and the README says so. It is
not a SPEC-006 inventory row, since the modes do not differ.

## 2. Acceptance criteria

- **AC-1** A text run follows the computed `text-transform` of the element holding each piece of
  it: `uppercase`, `lowercase`, `capitalize`; `none` (and any other value) leaves it as written.
  A run can mix them: `<p class="upper">before<span class="lower">MID</span>after</p>` reads
  "BEFOREmidAFTER".
- **AC-2** A name built from text follows it the same way, piece by piece: a name from content
  (`<button class="upper">Save <span class="none">draft</span></button>` is "SAVE draft"), from
  a `<label>`, from `aria-labelledby`, and from a `<caption>`, `<legend>`, or `<figcaption>`.
- **AC-3** A name or part of a name that comes from an attribute is left as written:
  `aria-label`, `alt`, `title`, `placeholder`, and an input's `value` (Chrome's tree,
  2026-11-30). An element with a non-empty `aria-label` and no `aria-labelledby` is never cased.
- **AC-4** `capitalize` raises the first letter of each word, where a word starts after any
  character that is not a letter, a digit, an underscore, or an apostrophe, as Chrome does:
  "e-mail it's o'clock 3rd über_x (malta) a.b" reads "E-Mail It's O'clock 3rd Über_x (Malta)
  A.B". A word split across elements is one word.
- **AC-5** Casing uses the language of the nearest `lang` attribute: `istanbul` in `lang="tr"`
  reads "İSTANBUL"; "straße" reads "STRASSE". An unknown language tag falls back to the
  default casing.
- **AC-6** When style cannot be read (`getComputedStyle` returns null, or a test DOM with no
  styles), text and names are as written. Markup with no `text-transform` reads exactly as
  before: the real-page goldens do not change.
- **AC-7** Both modes give the same casing. `pnpm ax:compare` on the new probe page shows 0
  differing lines in Chrome mode, apart from any line listed in the log with its reason, and the
  four real pages stay at 0.
- **AC-8** The README says that text follows `text-transform` in both modes, why, and the known
  limit (§9). `patch` changeset.

## 3. Design

New `packages/core/src/textcase.ts`:

- `caseOf(style)`: the case keyword in the computed `text-transform` (`uppercase`, `lowercase`,
  `capitalize`), or null. The value can hold other keywords (`full-width`), which are ignored.
- `applyCase(text, kind, lang, before)`: the text in that case. `before` is the character in
  front of it, which decides whether `capitalize` starts a word.
- `langOf(el)`: the nearest `lang` attribute.

**Text runs.** `appendText` in `linearize.ts` already receives the element holding each piece.
It reads that element's style through `ctx.styleOf` and adds the cased piece to the pending run,
passing the run's last character as `before`. `text-transform` is inherited, so the holder's
computed value is the one that applies.

**Names.** The name is still computed by `dom-accessibility-api`. In `buildNode`, when the name
is not empty, `caseName(el, role, name, ctx)` lays the casing over it:

1. No casing when the element has a non-empty `aria-label` and no `aria-labelledby` (AC-3).
2. The sources the name's text can come from, in order: the elements `aria-labelledby` points
   to; otherwise the element's `<label>`s; otherwise the element itself when its role takes its
   name from content, or its `<caption>`, `<legend>`, or `<figcaption>` child for a table,
   fieldset, or figure.
3. The text nodes under those sources that are not hidden, in document order, each with its
   holder's case. When none has a case, the name is returned as it is (the usual path, and the
   only cost on pages without `text-transform`).
4. For each text node with a case, its whitespace-collapsed text is looked for in the name from
   the point the last piece ended, and replaced by the cased text. A piece that is not found
   (left out of the name by Chrome's row 4, or replaced by an author label) is skipped.

Text from `alt`, `title`, `placeholder`, and `value` is not in any text node, so it is never
touched.

### Public API / data shapes

None. Interpretation only: a `patch` under ADR-0004.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/core/src/textcase.ts` | new: `caseOf`, `applyCase`, `langOf` |
| `packages/core/src/linearize.ts` | `appendText` cases each piece; `buildNode` calls `caseName` |
| `packages/core/src/roles.ts` | `caseName` and its sources |
| `packages/core/test/fixtures/probes/text-transform.html` | one `data-case` per behaviour |
| `packages/core/test/text-transform.test.ts` | AC-1 to AC-6, both modes |
| `packages/core/README.md`, `.changeset/*.md` | AC-8 |

## 5. Edge cases

- **Shadow DOM / slots:** a run's holder is the element the walk met the text under, a slot
  included, so slotted text takes the style it inherits in the composed tree. A name's text
  nodes are found in the light tree, as the name library finds them.
- **Frames:** each element's style comes from its own window, as today.
- **`aria-hidden` / `display:none`:** hidden text nodes are not consulted.
- **Empty `alt=""` vs missing `alt`:** unchanged; `alt` text is never cased.
- **Circular `aria-labelledby`:** the sources are the referenced elements, each visited once.
- **Live regions, verbosity profiles:** unchanged.
- **`font-variant: small-caps`:** not a text transform; Chrome leaves the text as written, and
  so does the engine.
- **Mismatch heuristics:** they compare lengths and styles, not case; unchanged.

## 6. Privacy check (mandatory)

No network. Reads computed style and `lang` already available in the DOM. Nothing is stored.

## 7. Task breakdown

Branch `feat/SPEC-008-text-transform` from `main` at e3dd6a0.

- [x] `textcase.ts`.
- [x] `appendText` and `buildNode`; `caseName` in `roles.ts`.
- [x] Probe page and tests.
- [x] Oracle on the probe page and the four real pages; goldens unchanged.
- [x] README, `patch` changeset, `pnpm verify`, log.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | case `runs`: each keyword, `none` inside `uppercase`, a mixed run | fixture | `packages/core/test/text-transform.test.ts` |
| AC-2 | case `names`: content, mixed content, label, labelledby, caption, legend | fixture | same |
| AC-3 | case `attributes`: aria-label, alt inside a link, title, placeholder, submit value | fixture | same |
| AC-4 | case `capitalize`: the word rules, a word split across elements, a heading with `<em>` | fixture + unit (`applyCase`) | same |
| AC-5 | case `language`: `tr`, `ß`; an invalid tag | fixture + unit | same |
| AC-6 | `getComputedStyle: () => null` gives the text as written; `real-pages.test.ts` green | fixture | same, `real-pages.test.ts` |
| AC-7 | every case equal in both modes; oracle numbers in the log | fixture + oracle | same, `scripts/ax-compare.mjs` |
| AC-8 | README text | review | docs |

## 9. Risks & rollback

- **Risk: a wrong piece is cased.** Step 4 matches text, so when a text node is left out of the
  name and the same words appear later in the name from an attribute, those words are cased.
  It needs a cased, excluded text node and an attribute repeating it; the result differs in
  letter case only. Stated in the README.
- **Risk: `capitalize` differs from Chrome on rare scripts** (titlecase digraphs, word breaks in
  languages without spaces). The probe pins the Latin cases.
- **Risk: Firefox and Safari were not checked.** The default now shows what Chrome gives.
- **Rollback:** remove the two calls; the text is as written again.

## 10. Non-goals

- `full-width`, `full-size-kana`, `math-auto`.
- How a screen reader pronounces capitals (spelling out, pitch change): the NVDA profile (#10).
- "same page link", landmark words, and line-by-line reading of a heading, from the same
  operator report: the NVDA profile (#10), which is next.
