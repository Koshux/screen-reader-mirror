---
id: JNY-010
title: A developer sees the page as the screen reader presents it, from its real words
status: approved # operator, 2026-11-30
persona: a sighted developer watching NVDA's live speech who thinks in pages, not transcripts
related-specs: [SPEC-011, SPEC-012, SPEC-013]
created: 2026-11-30
---

# JNY-010: A developer sees the page as the screen reader presents it

## Persona

The developer of JNY-009. They have NVDA's real words arriving in the tool as text. They are
sighted and visual: a column of phrases such as "heading level 2 same page link Romeo" takes
effort to turn back into "a heading that is also a link". They want to see what the blind user
is given in the form they already understand, a page.

## Trigger

They watched the live words on their own site and it worked, but it read as a log. The
operator's words, 2026-11-30: tie the real speech to "a re-built HTML version of the screen
reader output", to "mirror visually what the SR is interpreting". Their design handoff already
shows such a view, with headings drawn as headings and a nameless button drawn as an empty
button.

## Goal

"Show me the page the screen reader is presenting, built from what it really says, so I can
see at a glance that this heading is a heading, that button has no name, and that image has no
description."

## Story

With the live view connected, they move through their page with NVDA muted. As NVDA speaks, a
second page takes shape in the tool: a rule labelled "banner landmark", their name as a link,
"main landmark", a large "James Lanzon" marked heading 1, a paragraph, a list that says it has
three items. A button NVDA announced with no name appears as an empty outlined box marked "no
name". They did not have to read a sentence to see the problem. When they want the exact
phrasing, the words are one choice away.

## Success criteria

- [ ] What is drawn comes only from what the screen reader said. If the screen reader did not
      say it, it is not drawn.
- [ ] A heading, a link, a button, a field, an image, a list, and a landmark can each be told
      apart at a glance, with the screen reader's own words beside them.
- [ ] A control or image the screen reader announced with no name stands out.
- [ ] Nothing the screen reader said is lost: words the tool cannot draw are still shown.
- [ ] The exact words remain available.
- [ ] The drawing does not itself become a confusing second page for a screen reader user of
      the tool.

## Failure modes

- **A drawing that claims more than was said.** If the tool fills in structure the screen
  reader never announced, it is back to assumption.
- **Words silently dropped.** A phrase the tool does not recognise disappears, and the
  developer trusts an incomplete picture.
- **Reads as the real page.** The developer forgets that the drawing shows only what has been
  spoken so far, in the order it was spoken, and takes a gap for a defect.
- **A fake page for assistive technology.** Real headings, links, and buttons in the drawing
  would be announced and reachable in the tool itself.

## Out of scope

- Drawing the whole page up front and moving a highlight as the screen reader speaks. That is
  the agreed second step, after this one.
- Clicking a drawn piece to find its element on the page.
- Screen readers other than NVDA, and NVDA in other languages.

## Open questions

None. Decided by the operator on 2026-11-30: both views, this one first (drawn from the speech
itself), then the whole-page drawing with a moving highlight.

## Backfill (2026-11-30, after SPEC-011 shipped)

Shown the re-built page, the operator named what was missing: a page re-built on a new
background "is not familiar", so it does not feel like a mirror of what they see. The second
step changed. In order:

1. The element the screen reader is reading is outlined on the real page, in the developer's
   own browser, with the screen reader's words in a small label beside it (SPEC-012). This
   replaces "the whole page drawn up front" above.
2. After that, a re-built copy of the page in the site's own colours and fonts (a later spec).

Added success criteria for step 1:

- [ ] The developer sees, on their own page, which element the screen reader is on, without
      looking away to match words to the page.
- [ ] The outline does not change what the screen reader reads or how the page behaves.
- [ ] Words the screen reader says about anything else are never put on the page.

## Backfill (2026-12-01, the second step, SPEC-013)

From mock-ups the operator chose, for the re-built copy in the site's own look: the whole page
drawn up front and faded, the screen reader's words in a column beside each line, in the panel
with the closest available font.

This changes the first success criterion above. As first written, nothing is drawn unless the
screen reader said it. In this view the page is drawn before the screen reader speaks. The
criterion now reads:

- [ ] What is shown as said by the screen reader comes only from what it said. What is worked
      out from the page is visibly different (faded, and labelled as expected) until the
      screen reader says it.

The failure mode "a drawing that claims more than was said" stays, and is what the fading and
the label are for.
