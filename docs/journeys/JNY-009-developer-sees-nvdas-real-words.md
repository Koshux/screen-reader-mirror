---
id: JNY-009
title: A developer sees the words NVDA really says, with NVDA muted
status: approved # operator, 2026-11-30: "bridge first, I want the real words"
persona: a sighted developer who has NVDA installed and finds its speech hard to work beside
related-specs: [SPEC-010]
created: 2026-11-30
---

# JNY-009: A developer sees the words NVDA really says, with NVDA muted

## Persona

A sighted front-end developer or tester who has NVDA on their Windows machine. They can start
it and move through a page with the arrow keys, but they do not use it daily. Its speech is
fast and tiring, they cannot follow it while also reading code, and in an open office they
mute it. They want to know exactly what a blind user of NVDA is given on the page they are
building, including pages behind a login.

## Trigger

They tried the panel's predicted NVDA lines (JNY-008) and asked: "is this an assumption?" It
is. On their own site the prediction was wrong on six lines out of about 66. For a tool whose
purpose is to show what a blind person hears, a guess is not enough when the real thing is
running on the same machine.

## Goal

"With NVDA running but silent, I want to see every word it says, as it says it, next to the
page I am working on."

## Story

They mute NVDA, start it, and switch the tool to its live view. They move through the page
with the Down Arrow, the Tab key, or any NVDA command. Each thing NVDA says appears as a line
of text, in order, within a moment of the key press. They read "same page link Skip to
content", then "banner landmark visited link current page James Lanzon", and see for
themselves that a heading is announced twice or a button has no name. When they stop, nothing
of what was said is kept anywhere.

## Success criteria

- [ ] The words shown are NVDA's own, not worked out from the page: what NVDA says and what is
      shown never differ.
- [ ] A line appears soon enough after a key press to feel connected to it.
- [ ] It works on any page NVDA can read, a local or logged-in one included, and for any NVDA
      command, not only the Down Arrow.
- [ ] It works with NVDA's speech muted.
- [ ] The person can tell at all times whether the view is connected, and what to do when it is
      not.
- [ ] Nothing NVDA says leaves the machine, and nothing is stored after the view is closed.
- [ ] Setting it up takes a few minutes and no account.

## Failure modes

- **Silent failure.** The view looks connected and shows nothing, because NVDA is not writing
  what it says. The person concludes the page is silent.
- **Words that are not NVDA's.** If predicted and real words are mixed in one list, the person
  can no longer tell which is which.
- **A private thing on screen.** NVDA speaks what is typed and what other programs show. The
  person shares their screen with the view open and shows something they did not mean to.
- **A feedback loop.** The view itself is read by NVDA, which adds words to the view, without
  end.
- **Left switched on.** The setting that makes NVDA write its speech also makes it write key
  presses to a file on the person's disk. They forget to switch it back.

## Out of scope

- Screen readers other than NVDA, and NVDA on another machine.
- Comparing the real words with the predicted ones line by line (a later journey).
- Keeping, exporting, or sharing a transcript.
- Braille output.

## Open questions

None open. Decided by the operator on 2026-11-30: a small local helper that follows NVDA's own
log now (no existing add-on works on NVDA 2026: Speech Logger was last tested with 2025.1 and
the Add-on Store hides it); real words only in the view; the view may connect to the person's
own machine and nowhere else. An NVDA add-on of our own, which would need no logging setting,
is the later, more comfortable version.
