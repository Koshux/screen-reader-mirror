---
id: JNY-012
title: A developer sees only what the screen reader said about their page, however they use the tool
status: draft # the operator approves; four of five questions answered 2026-12-02
persona: a sighted developer following their real screen reader in the tool, using the mouse as they always do
related-specs: [SPEC-014]
created: 2026-12-01
---

# JNY-012: A developer sees only the page's words

## Persona

A sighted front-end developer with the tool open beside their page and their real screen
reader running. They are not a screen reader user. They work with the mouse, they look around,
they click the tool's own controls. They do not know which of their movements make a screen
reader speak, and they should not have to.

## Trigger

They are following their page in the tool. They move the mouse across to the tool to pause,
to change the view, or to look closer at a row. The screen reader reads what the pointer
passes over, as it does for everything on the screen.

The operator's words, 2026-12-01, after using the whole-page view with NVDA: "whenever we
hover to open html, it overwrites what is read", and "I don't know how we can truly have a
button without infesting the log since moving the mouse reads new words".

## Goal

"Show me what my screen reader said about my page. When I reach for the tool itself, do not
count that as something my page said, and do not move me off the row I was looking at."

## Story

They are reading their page with the screen reader and watching the rows fill in. They move
the mouse over to the tool and press Pause. The page's rows do not change: the button they
passed over is not listed as something their page said, and the row marked as the current one
is still the last thing the screen reader said about their page. The words the screen reader
did say about the tool are still there to be seen, set apart and marked as not the page's.

They switch to another window for a moment, a chat message, their editor. The tool says that
it is not following: the screen reader is speaking about something else. What was said there
is kept apart in the same way. When they come back to their page and carry on, the tool
carries on from there.

Because the tool's own controls no longer add to the list, the tool can offer them real
controls where they are useful: something to open, something to press on a row. Using one
changes what they see and nothing else.

If the tool cannot tell where some words came from, it does not guess in silence. It shows
them as before and they can see that it could not tell.

## Success criteria

- [ ] Every word the screen reader utters is shown. None is left out.
- [ ] Words the screen reader says about the tool itself never appear as words of the page,
      and never appear as "not on the page". They are shown apart, marked as the tool's.
- [ ] Reaching for the tool, with the mouse or the keyboard, does not move the current row.
- [ ] Words the screen reader says about other windows, other programs, and other tabs are
      shown apart from the page's words, and do not move the current row.
- [ ] While the screen reader is speaking about something other than the page under test,
      the tool says that it is not following.
- [ ] Words the screen reader says about the page being followed still all appear. Nothing
      of the page's is lost by leaving the rest out.
- [ ] A control inside the tool's views can be used without adding to the list. The view that
      had to lose its button for this reason can have one.
- [ ] When the tool cannot tell where words came from, it shows them and does not hide them.
- [ ] The developer changes no setting in their screen reader to get this.
- [ ] The tool learns no more about the developer's machine than it needs to tell "this
      page" from "not this page". Apart from the uttered words shown separately, no additional
      details about other windows are kept or shown. Nothing is sent off the machine, and
      nothing the screen reader says can be read by a web page.

## Failure modes

- **The tool reads itself.** As today: a pass of the mouse over the tool adds rows and moves
  the current row off the thing being looked at.
- **The page's words go missing.** Leaving things out goes too far, and something the screen
  reader really said about the page is dropped. The developer takes the gap for a fault in
  their page, or misses one.
- **Filtering.** Words are left out, so the tool no longer shows everything the screen reader
  uttered. Ruled out by the operator: no word is ever left out.
- **Stale and silent.** The developer is in another window, the tool shows the last row of
  the page as current, and nothing says the screen reader has moved on.
- **Learning too much.** To tell the page from the rest, the tool is told what else is open
  on the machine: window titles, other programs, other sites. That is more than it needs.
- **Works on one version only.** It depends on something one version of the screen reader
  offers and another does not, and fails without a message, as the first add-on did on an
  older version.
- **An old add-on.** The developer has the earlier version of the screen reader addition. The
  tool must behave as it does today, not break.

## Where this sits in the plan

Captured now, order to be decided by the operator. It came out of the second step of JNY-010
(the whole page in the site's look, SPEC-013), where a button to open a row's HTML worked and
then had to be removed, and the view made unreachable as a whole, because using it changed
the list.

It is not the same as the workaround of turning off the screen reader's mouse tracking by
hand, which works today and which a developer new to screen readers will not know to do.

It touches both parts of the tool: the screen reader addition, which is kept in its own
repository under its own licence, and the browser part. It is related to JNY-011 (getting
started in one step), since both change what passes between the two parts; the operator may
want them specified together.

## Out of scope

- Screen readers other than NVDA.
- A view made for reading what the screen reader says about other programs. Those words are
  kept and set apart; this journey does not make them a feature of their own.
- Changing how lines of the page are matched to what was said.
- Words that are on the page and differ from what the tool expected. Those are still shown as
  they are now.

## Decisions (operator, 2026-12-02)

1. **No word is ever left out.** Everything the screen reader utters is still shown. Words
   that are not about the page are shown as such, apart from the page's words, and do not
   move the current row. How they are set apart is for a mock-up.
2. **The tool says when it is not following.** When the screen reader is speaking about
   something other than the page, the tool states that, plainly.
3. **"The page" is the page under test:** the one the developer is checking, the true source
   of the expected lines. Another tab of the same browser is not the page.
4. **One spec round with JNY-011.** Both change what passes between the screen reader
   addition and the browser part.

### From the mock-up, the same day

5. In the lists that are in the order of speaking, words that are not about the page stay
   where they were said, as a thin faint line marked with what they were about.
6. In the whole-page view, whose rows are in page order, they do not get rows. A band under
   the headings gives their count and the last one; all of them are in "Words only".
7. Not following is shown twice: a line under the controls, and the current row's mark
   changing from "NVDA is here" to a faint "NVDA was here".

## Open questions

1. To set the page's words apart from the rest, the screen reader addition has to tell the
   tool something about where each utterance came from. What is the least information needed
   to distinguish the page under test from the tool itself, other tabs, and other programs?
   A browser/not-browser answer, or a program or window name alone, is not enough. Should
   additional program or window details be shared to explain when the tool is not following,
   given that they reveal more about what else is open on the machine? The operator asked
   for this to be explained before deciding; a recommendation goes with the spec.
