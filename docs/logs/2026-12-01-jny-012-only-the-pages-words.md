---
date: 2026-12-01
spec: n/a # journey only
branch: docs/JNY-012-only-the-pages-words
status: in-progress # draft journey, awaiting the operator
---

# Log: JNY-012 drafted, only the page's words

## What changed & why

The operator merged SPEC-013 (PR #95) and asked for the follow-up from it to be captured as a
journey: the screen reader reads the tool's own controls under the mouse, those words arrive
in the list as if they were about the page, and the current row moves. In SPEC-013 that cost
the whole-page view its button.

- `docs/journeys/JNY-012-developer-sees-only-the-pages-words.md`: new, status draft. Words
  about the tool itself and about other windows do not appear as the page's; nothing of the
  page's is lost; controls in the tool can be used without adding to the list; the tool learns
  no more about the machine than it needs. No implementation detail.

No code changed.

## Tests

None run: a journey document only.

## Self code review

Trivial change, Stage 5.5 not required.

## The next day, 2026-12-02: the operator's answers

- No word is ever left out. Words that are not the page's are shown apart and marked.
- The tool states when it is not following.
- "The page" is the page under test, the true source; another tab is not.
- One spec round with JNY-011.
- The question of how much the addition tells the tool about where words came from was not
  understood as written. It is reworded in the journey and stays open; explained in the
  session.

The journey has a Decisions section with these, and its story, criteria, failure modes and
scope are changed to match. The operator asked for the commit and the PR.

## State at end of session

Branch `docs/JNY-012-only-the-pages-words` from `main` at 4626d4f, committed and pushed; PR
open for the operator. Documents only.

## Hand-off notes

1. One question is left in the journey: how much the addition tells the tool about where an
   utterance came from. A recommendation goes with the spec.
2. JNY-011 and JNY-012 get one spec round together. JNY-011's three questions are still to
   be answered first. How the words that are not the page's are set apart needs a mock-up
   before anything is built.
3. Not checked: what NVDA can tell the addition about where an utterance came from, on
   2026.1 and 2026.3.1. That is for the spec, and should be checked on both versions before
   anything is promised.
4. Still open from before: JNY-011's three questions; the GitHub repository for the add-on
   (0.1.3 is local only); the store developer account; the three faults seen on
   eur-lex.europa.eu (raw markup as expected text, "subMenu" before a role word, predicted
   wording there); whether a wording fix to `speak()` is a patch or a minor (ADR-0004, point
   4), and whether `speak()` stays Chrome-only.
