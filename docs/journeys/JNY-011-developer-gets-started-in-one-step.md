---
id: JNY-011
title: A developer gets the tool working in one step, and adds their real screen reader in a few clicks
status: approved # open questions answered by the operator on 2026-12-02
persona: a sighted developer who has heard of the tool and has ten minutes to try it
related-specs: [SPEC-014]
created: 2026-12-01
---

# JNY-011: A developer gets started in one step

## Persona

A sighted front-end developer who has just been shown the tool by a colleague, or read about it
in a post. They have never used a screen reader. They may or may not have NVDA on their
machine. They are on a work laptop where they can add a browser extension but would rather not
run an installer or read a set-up guide. They will give it about ten minutes.

## Trigger

They want to see what a screen reader makes of the page they are working on today. They go to
get the tool.

The operator's words, 2026-11-30, after using the tool end to end: "I can already see 4-5
steps for the developer to get this working", and it "should be shaped around ideally bringing
the installation steps to 1 step and just a few clicks and not having an installation guide
that is cumbersome".

## Goal

"Let me add one thing to my browser and see something useful on my own page straight away. If
I then want my real screen reader's words, let that be a few clicks, with nothing to copy or
configure."

## Story

They add the tool to their browser and press its button on their page. With nothing else
installed, they see the words a screen reader is expected to say, and can step through the
page with each element pointed out as its words are shown. It is clearly marked as worked out
from the page, not heard.

Later they want proof from a real screen reader. The tool itself offers that, in one place,
with one action. They follow it; their screen reader asks once whether to accept the addition,
and they say yes. From then on, whenever their screen reader is running, the tool shows its
real words by itself. They never copy a code, change a setting in the screen reader, or keep a
second window open.

If something is missing or not running, the tool says which thing and what to press. They do
not go looking for a guide.

## Success criteria

- [ ] One action gets a developer from nothing to something useful on their own page.
- [ ] That first experience needs no screen reader on the machine.
- [ ] What is worked out from the page and what was really said by a screen reader are never
      confused, in either mode.
- [ ] Adding the real screen reader takes a few clicks, started from inside the tool, with no
      code to copy, no setting to change in the screen reader, and no terminal.
- [ ] After that first time, the real words appear whenever the screen reader is running,
      with nothing to do.
- [ ] When a part is missing, not running, or refused, the tool names it and says the one
      thing to do next.
- [ ] A developer can get through all of it without opening a written guide.
- [ ] Nothing the screen reader says can be read by a web page, and nothing leaves the
      machine. Getting started more easily does not weaken that.

## Failure modes

- **A wall of steps.** They see a numbered list of five things and close the tab.
- **Silent nothing.** They pressed the button, nothing happened, and nothing says why.
- **False proof.** They take the worked-out words for what a real screen reader says, because
  the easy mode looked like the real one.
- **Ease bought with exposure.** The connection to the screen reader is made effortless in a
  way that lets something else on the machine, or a web page, listen in.
- **Blocked at work.** Their employer's laptop does not allow one of the parts, and the tool
  gives no useful first experience without it.
- **A surprise at the screen reader's prompt.** The screen reader asks to install something
  they do not recognise, and they refuse.

## Where this sits in the plan

Captured now, built later. The operator's decision, 2026-12-01: the work so far was the MVP,
and trying it for real is what showed these set-up steps and their cost. That is recorded here
so it is not lost, but the original plan keeps its order. The next thing built is the second
step of JNY-010, the re-built copy of the page in the site's own colours and fonts. This
journey is specified after that, unless the operator moves it.

What the first real use on a second machine showed, as input for the spec:

- The screen reader addition failed to load on an older NVDA version (2026.1) than the one it
  was written on, with no message to the developer: its menu item was simply absent. "The tool
  names what is missing" must cover the addition itself failing.
- Loading the browser part by hand needs the browser's developer mode, which a colleague
  judged risky and which a managed work laptop may forbid. Until the browser part is in the
  store, there is no first step at all for those developers.
- The on-page outline followed the wrong tab until the icon was pressed again, and nothing
  said so. Since fixed (SPEC-012, section 12); the lesson for this journey is the same: say
  which page is being followed.

## Out of scope

- Getting and installing the screen reader itself. The tool can point to it; it does not
  install it.
- Screen readers other than NVDA, and browsers other than Chrome and Edge.
- A single installer program that sets everything up.
- Publishing to the stores, as a release task. This journey says what the experience must be;
  the listings are how some of it is reached.

## Decisions (operator, 2026-12-02)

The three open questions were answered. Where an answer changes the story or a criterion
above, the answer wins; the text above is left as first written so the change can be seen.

1. **The pairing code stays.** It is what keeps anything but the tool from listening. So the
   criterion "no code to copy" is withdrawn: the developer pastes one code, which the screen
   reader has already put on the clipboard. The rest of that criterion stands: no setting to
   change in the screen reader, and no terminal.
2. **The tool hands over the screen reader addition itself.** The addition stays its own
   work under its own licence (GPL-2); the tool stays MIT. The developer gets it from inside
   the tool and does not go looking for it.
3. **Stepping through the page without a screen reader is in the first release.** The
   operator's caution: what it shows is an assumption, something anyone could work out, and
   the tool only proves anything with NVDA. So it must look like an assumption, and must point
   to the real thing.

One spec round covers this journey and JNY-012 (SPEC-014).

## Open questions

None.
