---
date: 2026-12-02
spec: SPEC-014
branch: feat/SPEC-014-where-words-came-from
status: complete # the spec; the build has its own log
---

# Log: SPEC-014 written, where NVDA's words came from and getting started

## What changed & why

The operator merged JNY-012 (PR #96) and answered JNY-011's three questions: the pairing code
stays; the extension hands over the NVDA add-on, which stays GPL while the tool stays MIT;
stepping through the page without NVDA is in the first release, with the caution that it is
an assumption and only NVDA proves anything. They had already decided on one spec round for
both journeys.

- `docs/journeys/JNY-011-*.md`: a Decisions section with the three answers; status approved.
  The criterion "no code to copy" is withdrawn there, since the code stays.
- `docs/journeys/JNY-012-*.md`: the three choices from the mock-up added to its decisions.
- `docs/specs/SPEC-014-where-words-came-from-and-getting-started.md`: new. Three slices, each
  its own PR: A, the add-on says what each utterance was about and the panel sets the rest
  apart; B, the add-on and its steps from inside the panel; C, stepping with no screen reader.
- `docs/decisions/ADR-0007-extension-carries-the-nvda-add-on.md`: new, proposed.

No code changed.

## What was checked, and how

- NVDA's source on GitHub at `release-2026.1` and `release-2026.3.2`, read by a helper agent
  and reported with the lines quoted: what a speech handler is given (the sequence, the symbol
  level, the priority, and no object); that global plugins are offered a mouse move first and
  NVDA's own handling speaks inside the call to the next handler; the names for the focus
  object, the tree interceptor, and the document's address. The same in both versions.
- Not checked: anything on a running NVDA. The local installation was not looked for after a
  search of the machine was refused. In particular not checked: that Chrome gives the side
  panel's address through the document's value, and what the lookup costs in time. The spec's
  first task (A1) is that trial, and the spec says it may change the design.
- Not read at the release tags: `NVDAObjects/IAccessible/chromium.py` and the browse-mode
  base class's own `documentConstantIdentifier`.

## Mock-up

Shown before the spec's visual parts were written. The operator chose: words that are not
about the page stay in place in the two lists in order of speaking, as a thin marked line; in
the whole-page view, a band under the headings with their count and the last one; "not
following" as a line under the controls plus the current row's mark changing to a faint "NVDA
was here".

## Stage 2.5

Done on the spec the same day, findings in its section 11. Five HIGH, all resolved in the
spec: a panel that never had the focus has no document in NVDA; "this panel" must be the
connected extension only; the address must not leave the add-on; the work runs before every
utterance on NVDA's thread; the design rests on an unchecked belief about Chrome, so a trial
comes first.

## Tests

None run: documents only.

## Self code review

No code. Stage 5.5 not required.

## State at end of session

Branch `feat/SPEC-014-where-words-came-from` (first named `docs/...`, renamed before its first
push) from `main` at 74e298c. On 2026-12-03 the operator asked for the commit and the PR, with
the implementation on the same PR: committed, pushed, PR #97 opened as a draft. The build
continues in `2026-12-03-spec-014-slice-a-what-the-words-were-about.md`.

## Hand-off notes

1. The operator reads SPEC-014 and ADR-0007. One thing was decided for them and needs a yes
   or no: JNY-012's last question. The spec takes the least: the add-on sends one of three
   words (this tool, a web document, something else) and never an address or a title.
2. Next to build, on the operator's go-ahead: task A1, the trial. It changes the add-on in
   its own repository and adds a throwaway display to the panel, and needs the operator at a
   running NVDA on both versions.
3. Slice B's carried file waits for the add-on's public repository and for ADR-0007 to be
   accepted. Its steps and messages do not wait.
4. Slice C needs its own mock-up before it is built.
5. Still open from before: the store developer account; the three faults seen on
   eur-lex.europa.eu; whether a wording fix to `speak()` is a patch or a minor (ADR-0004,
   point 4), and whether `speak()` stays Chrome-only.
