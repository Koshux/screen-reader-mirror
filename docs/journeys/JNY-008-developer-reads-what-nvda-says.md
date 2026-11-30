---
id: JNY-008
title: A developer reads, word for word, what NVDA says on their page
status: draft # operator confirms at PR review
persona: Sighted developer who checks pages for screen-reader users and keeps the screen reader muted or does not have one
related-specs: [SPEC-009]
created: 2026-11-30
---

# JNY-008: A developer reads, word for word, what NVDA says on their page

> A journey is the why. No implementation detail.

## Persona

Amara builds public-sector pages and is responsible for how they sound to a blind user. Amara
can see, and finds a talking screen reader hard to work beside: it speaks over their thinking,
and in an open office it cannot be on at all. They want to read what the screen reader would
say, at their own pace, the way they read any other test output.

## Trigger

Amara tried the mirror's first panel beside NVDA and compared the two. The panel listed roles
and names: "link Become a member", "main", "heading level 1 Harm reduction first". NVDA said
something else: "same page link, BECOME A MEMBER", "main landmark", "out of region", and the
heading as three lines, each starting "heading level 1". The panel was right about the
structure and still did not tell Amara what a blind user hears. The words NVDA adds, and the
way it moves through a page line by line, are part of the experience and were missing.

## Goal

To see every word NVDA would speak as a user moves down the page, in the order and the lines
NVDA uses, without NVDA having to be heard, or even running.

## Story

Amara opens the panel and chooses NVDA. The list changes from roles and names to lines of
speech, one for each press of the Down Arrow: "banner landmark", "navigation landmark, Primary",
"same page link, Bravo", "main landmark", "heading level 1, HARM", "heading level 1,
REDUCTION". Amara reads down it as they would read a transcript. They notice that a decorative
strip is read as two glued sentences, and that a button says only "button" because it has no
name. They fix both and read the transcript again.

Later a colleague asks whether the transcript can be trusted. Amara points to the tool's notes:
each wording rule was checked against recordings of NVDA itself on a reference page, with the
NVDA and browser versions named, and the places the tool cannot know (whether a link has been
visited, a user's own NVDA settings) are listed.

## Success criteria

- [ ] Choosing NVDA shows the page as lines of speech, one per Down Arrow press, in NVDA's
      order.
- [ ] The words NVDA adds are there: roles as NVDA names them, "landmark", "same page",
      states such as "not checked", list sizes, and "out of" when leaving a container.
- [ ] Text that NVDA reads over several lines is shown over the same lines.
- [ ] Each line can be traced to the part of the page it comes from.
- [ ] The tool says which NVDA version, browser, and settings the wording was checked against.
- [ ] What the tool cannot know is stated, not guessed.
- [ ] The plain roles-and-names view stays available.

## Failure modes

- The transcript looks exact and is wrong in places, so Amara ships with false confidence. A
  wording rule with no recording behind it must be marked as unchecked.
- Amara takes NVDA's wording for every screen reader's. JAWS and VoiceOver speak differently.
- A user with changed NVDA settings hears something else and thinks the tool is broken.
- NVDA changes its wording in a new version and the transcript silently goes stale.

## Out of scope

- JAWS, VoiceOver, Narrator, and NVDA in Firefox. Each needs its own recordings.
- What NVDA says when moving by Tab, by quick-navigation keys, or through tables. Later.
- Languages other than English.
- Capturing a live NVDA session beside the page (a separate bridge).
- How the synthesizer pronounces the words (spelling out capitals, pitch).

## Open questions

- None that block a spec. The recordings decide the details.
