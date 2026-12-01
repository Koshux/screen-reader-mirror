---
date: 2026-12-01
spec: n/a # journey only
branch: docs/JNY-011-first-use-in-one-step
status: in-progress # draft journey, awaiting the operator
---

# Log: JNY-011 drafted, getting started in one step

## What changed & why

After the on-page highlight was merged (PR #92, release PR #93), the operator counted four to
five steps for a developer to get the tool working and asked for the set-up to be shaped
around one step and a few clicks, with no cumbersome guide. Asked whether to capture that as a
journey now, they said yes.

- `docs/journeys/JNY-011-developer-gets-started-in-one-step.md`: new, status draft. One action
  to something useful with no screen reader; the real screen reader added in a few clicks from
  inside the tool, with no code to copy; the tool names what is missing. No implementation
  detail.

No code changed.

## Tests

None run: a journey document only.

## Self code review

Trivial change, Stage 5.5 not required.

## Later the same day

- The operator tried the tool on a work laptop with NVDA 2026.1. The NVDA add-on (0.1.2)
  installed but its menu item was absent. NVDA's log gave the cause: NVDA 2026.1 has no
  `secrets` module (NVDA ships part of Python's standard library, and the part differs by
  version). Fixed in the add-on's own repository as 0.1.3: the bridge imports only modules
  NVDA's own code uses, with its server written on a plain socket, and a test holds it to that
  list. The operator confirmed 0.1.3 works on 2026.1. Nothing changed in this repository.
- The operator asked what developer mode risks and what publishing involves; answered in the
  session, no file changed. The two items with the longest lead time are the operator's: the
  store developer account with its EU trader declaration, and a public repository for the
  add-on.
- The operator decided the order: the original plan stands. This journey is captured and
  waits. JNY-011 has a section saying so, with what the first use on a second machine showed.

## State at end of session

Branch `docs/JNY-011-first-use-in-one-step` from `main` at 59ec7e9, committed and pushed; PR
open for the operator. Documents only.

## Hand-off notes

1. Next to build: the second step of JNY-010, the re-built copy of the page in the site's own
   colours and fonts. Show the operator a mock-up before building anything visual.
2. JNY-011 waits until after that. Before its spec, the operator answers its three open
   questions: whether the pairing code may go, whether the extension may hand over the GPL-2
   add-on, and whether stepping through the page without NVDA is in the first release.
3. Operator, when ready: the GitHub repository for the NVDA add-on (0.1.3 is committed
   locally there), and the store developer account.
4. Not checked: whether NVDA 2026.1 words things differently from 2026.3.1, which the
   predicted lines were checked against. The count under the live view's controls will show
   it if lines stop matching.
5. Still open from before: whether a wording fix to `speak()` is a patch or a minor (ADR-0004,
   point 4), and whether `speak()` stays Chrome-only.
