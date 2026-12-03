# @screen-reader-mirror/extension

A Chrome and Edge extension (Manifest V3). Press its toolbar icon and a side panel lists what a
screen reader is given for the page you are on: each item's role and accessible name in reading
order, flags for the common mistakes, and places where the page looks like one thing and the
markup says another. It works on pages behind a login, because it reads the tab you already have
open. Nothing is sent anywhere. With NVDA running, it can also list the words NVDA really says,
as it says them.

This is an MVP ([SPEC-002](../../docs/specs/SPEC-002-browser-extension-mvp.md)): the panel is
plain, and it is not in the Chrome Web Store. You load it from this folder.

## Build and load

```sh
pnpm install
pnpm build
```

1. Open `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and pick `packages/extension/dist`.
4. Pin "Screen Reader Mirror" to the toolbar.

After a code change, run `pnpm build` again and press the reload arrow on the extension's card.

## Use

1. Open the page you want to check.
2. Press the toolbar icon, or Alt+Shift+M. The panel opens and reads the page.
3. Change the page (open a menu, submit a form), then press the icon again to read it again.

Pressing the icon is what gives the extension access to that one tab. The panel cannot read a
tab you have not pressed the icon on, and it says so. Browser pages (`chrome://...`) and the
extension store cannot be read at all.

**Reading follows** chooses between the W3C specifications (the default) and Chrome, where the
two differ. The differences are listed in the [core README](../core/README.md). A third choice,
**NVDA (in Chrome)**, lists the words NVDA says, one line for each press of the Down Arrow.

## Beside NVDA

1. Start NVDA and open its Speech Viewer (NVDA menu, Tools, Speech Viewer).
2. In the panel, set **Reading follows** to **NVDA (in Chrome)**.
3. Press the icon on the page, then press Ctrl+Home and move through the page with the Down
   Arrow in NVDA.
4. Compare the Speech Viewer with the panel, line by line.

The lines are worked out from the page, not captured from NVDA. They were checked against a
recording of NVDA 2026.3.1 with default settings in Chrome 158 on one reference page, where
they match line for line. On other pages they may differ, and a difference is worth reporting.
The panel says so when the page uses something that was not recorded (tables, tabs, dialogs):
those parts are shown as their content, without the words NVDA adds. The limits are listed in
the [core README](../core/README.md). For NVDA's real words, use the live view below.

## NVDA's real words, live

The fourth choice under **Reading follows**, **NVDA, live (its real words)**, lists everything
NVDA says as it says it. Nothing is worked out from the page. NVDA can be muted (NVDA+Ctrl+S,
choose "No speech"): it still reports what it would have said.

A browser extension cannot hear a screen reader, so an NVDA add-on on your computer passes the
words on ([SPEC-010](../../docs/specs/SPEC-010-nvda-live-bridge.md),
[SPEC-014](../../docs/specs/SPEC-014-where-words-came-from-and-getting-started.md)).

1. Install the NVDA add-on, **Screen Reader Mirror for NVDA**. In the panel, choose
   **NVDA, live** and use the download in step 1. Open the file; NVDA asks once whether to
   install it. The add-on is its own work under its own licence (GPL-2 or later); its source
   is at https://github.com/Koshux/screen-reader-mirror-nvda. The extension carries the built
   file unchanged, with its licence text and a notice, in [`addon/`](addon/NOTICE.md)
   ([ADR-0007](../../docs/decisions/ADR-0007-extension-carries-the-nvda-add-on.md)).
2. In NVDA's menu: **Tools**, **Screen Reader Mirror**. A pairing code is put on the clipboard.
3. In the panel: choose **NVDA, live**, paste the pairing code, press **Connect**.
4. Use NVDA on any page, with any of its commands. Each thing it says is a new line.
5. When you are done: choose the same item in NVDA's menu again.

The pairing code stays: it is what keeps anything but this extension from listening. When the
panel cannot connect it says which part is missing and what to do. When an add-on older than
the carried one connects, the panel says so and offers the newer file; the older one still
works.

For work on the tool itself there is also a terminal helper that reads NVDA's log; it needs
NVDA's logging level changed and is described in the [CLI README](../cli/README.md). The two
notes below about the log file apply to the helper only.

What to know before you use it:

- The list shows everything NVDA says in any program while it is on, including
  characters as you type them. Mind this when you share your screen.
- With the terminal helper only: at the Input/output level, NVDA itself writes your key presses to its log file on your disk
  (`%TEMP%\nvda.log`). The helper never sends or shows them, but the file holds them until NVDA
  restarts twice. Switch the level back when you are done.
- **Page, re-built from its words** (the default) builds a plain HTML page from what NVDA
  says: a heading it announced becomes a real heading, a link a link, a list a list, a button a
  button, a field a field with its value, an image with no alt a dashed box marked "no alt".
  It is shown in the panel's own look: large headings, underlined links, outlined buttons. It
  cannot be clicked, and a screen reader does
  not read it (the same content is in **Words only**). It is built from NVDA's words alone ([SPEC-011](../../docs/specs/SPEC-011-live-mirror-drawing.md)). It shows only
  what has been spoken so far, in the order it was spoken, so it is not the whole page. It
  knows NVDA's English words with default settings; anything else is shown as plain text, never
  dropped. **Words only** shows the plain list.
- **Outline on the page what NVDA is reading** (on by default) shows, on the real page, where
  NVDA is ([SPEC-012](../../docs/specs/SPEC-012-highlight-on-the-real-page.md)). Press the
  toolbar icon while your page is in front, so the page can be read; then, as NVDA speaks, the
  element it is reading gets a blue outline and a small dark label with NVDA's exact words.
  - When a line covers a container and something in it ("main landmark, heading level 1 ..."),
    the inner element has the solid outline and the container a thin dashed one.
  - A line NVDA says differently from what the page reading predicted also shows "expected:"
    and the predicted words.
  - Text with no box on screen (the usual visually hidden patterns: a 1 pixel clip, a large
    negative offset) has no outline; the label sits in the top right corner and says "Not
    visible on screen". Text hidden in other ways, such as zero opacity, is outlined where it
    is laid out.
  - The page is never scrolled by the tool. When the element is outside the window the label
    sits at the top or bottom edge and says so.
  - Speech that matches no line of the page (another program, another tab) only dims the
    outline. Those words are never put on the page; they stay in the panel.
  - The outline is drawn over the page, so it also shows over a fixed header that covers the
    element. It follows scrolling and resizing; a layout change without either leaves it in
    place until NVDA speaks again.
  - The outline is not part of the page for a screen reader: it is hidden from assistive
    technology, cannot be clicked, and its content cannot be read by the page's scripts.
  - If the page changes or you move to another page on the same site, it is read again. After
    a move to another site, press the toolbar icon again.
  - When you switch to another tab, the panel follows it if you have pressed the toolbar icon
    on that tab before; if not, the line under the controls asks you to press it.
  - That line also counts how many of the things NVDA has said matched a line of the page. If
    most do not match, the page that was read is not the one NVDA is on, or NVDA words this
    page differently from what the tool predicts.
- **Whole page, in the site's look** lists every line NVDA is expected to say on the page, in
  order ([SPEC-013](../../docs/specs/SPEC-013-whole-page-in-the-sites-look.md)). Press the
  toolbar icon while your page is in front, as for the outline. Three headings say what each
  part of a row is:
  - **Status**: "Expected, not heard yet", "Heard", "Heard differently", or "Not on the page".
  - **NVDA said**: NVDA's own words. The words it adds, such as "heading level 2", "link", or
    "collapsed", are small outlined chips; what it read from the page is plain text.
  - **On your page**: the line drawn once, as HTML, in the colours, sizes, and weights of the
    element it comes from on your page.

  A line NVDA has not said yet is one faint line of text, with no drawing, so the screen stays
  calm. When NVDA says it, the row opens. The row NVDA is on has an outline and says "NVDA is
  here". Where NVDA's words differ from the expected ones, both are shown. What NVDA says that
  is no line of the page gets a row of its own with no drawing.

  Under the words of every row NVDA has said, the same thing is re-built as HTML: a heading,
  a link, a button, in the panel's plain look. Where NVDA's words differ from the expected
  ones both are drawn, labelled, so the difference shows as structure (a landmark that was
  expected and not said, for example). It is always shown. There is no button to open it:
  with NVDA's mouse tracking on, moving the pointer to a button makes NVDA read what is under
  it, and those words would arrive in this list and move the row you were looking at.
  - It is one column in reading order. It has no layout, no images, and no background
    images. Where a background image was behind light text, the row gets a dark background
    so the text can be read.
  - Fonts your page downloads cannot be used in the panel without fetching them, and the
    extension fetches nothing. Such text is shown in the next font of your page's own list,
    and a note names the fonts. Fonts installed on the computer are used as they are.
  - A row is styled from the first thing its line reads. In the side panel very large type is
    capped at 36 pixels; the full tab shows the page's own sizes.
  - Nothing in this view can be clicked or read by a screen reader, so moving the mouse over
    it adds nothing to the list. The same words are in **Words only**.
- **A heard row keeps three things apart, each under its own label.** *NVDA said*: its
  words, with the ones it adds as small outlined chips. *Expected*: the words that were
  expected, written out in full, marked "same words" or "differs". *NVDA's words drawn as
  HTML*: a picture of those words as a heading, a link, a button. The drawing is not a third
  set of words. Words with no shape, such as "out of list", are named under it as not drawn.
  When the words differ, the expected words are drawn too.
- **Moving up the page.** NVDA announces a landmark, list, or table on the line where you
  enter it. Moving down, that is its first line; moving up, its last. The expected words are
  for moving down. When NVDA's words are the same apart from such an announcement, the row is
  **Heard**, and a note names the announcement and says why. A row whose other words differ
  is still **Heard differently**.
- **"visited" is not compared.** NVDA says it for a link you have opened before. The page
  cannot show that, so the word is never expected and is left out when comparing. A row
  where NVDA said it says so.
- **Every word NVDA says is listed. Words that are not about your page are marked.** With
  the NVDA add-on from version 0.2.0, each thing NVDA says arrives with one word for what it
  was about: this extension's own pages, some other web document, or anything else
  ([SPEC-014](../../docs/specs/SPEC-014-where-words-came-from-and-getting-started.md)).
  - What NVDA says about this panel (when your mouse or the keyboard goes to it) is tagged
    **this panel**. What it says about another program is tagged **elsewhere**. Both stay in
    their place in **Words only** and in the first re-built page, as a thin faint line.
  - They are never matched to a line of your page, never shown as "Not on the page", and
    never move the row NVDA was on. In the whole page view a band under the headings counts
    them and shows the last one.
  - While NVDA is reading something else, the line under the controls begins **Not
    following**, the current row's mark reads **NVDA was here**, and the outline on your page
    turns faint. All three go back when NVDA reads your page again.
  - The add-on passes on that one word only. It never passes on an address, a window's title,
    or a program's name.
  - Not told apart: a second browser window, or another browser, while your page's tab is
    still in front in its own window. Those words are tried against your page and, when they
    fit no line, shown as "Not on the page".
  - With the terminal helper, or an add-on before 0.2.0, nothing is marked and the panel says
    so when it connects.
  - Run with a real NVDA on one machine (the current NVDA). Not yet run on NVDA 2026.1.
- The controls stay at the top while the list grows. Untick **Keep the newest line in view**,
  or just scroll back, to read earlier lines without being pulled down.
- **Open in a full tab** moves the live view into a browser tab of its own, with room to read
  the drawing as a page. Put that tab in a second window beside the page you are testing.
- **Pause** stops the list while you work in another program. What NVDA says while paused is
  dropped, not held back; **Resume** carries on from that moment.
- The words stay in the panel, in memory, and are gone when it closes. The helper saves nothing.
- The pairing code is new every time the helper starts.
- Checked in Chrome 158 with NVDA 2026.3.1 and in Edge: it connects straight away, with no
  prompt. If a later browser version asks whether the extension may reach your local network,
  the helper is on your own computer, so the answer is yes.

## Stepping through the page with no screen reader

In the reading **NVDA (in Chrome)**, the list is the words NVDA is expected to say. **Next**
and **Previous** move through it, and any line can be clicked. The chosen line's element is
outlined on your page with a dashed outline and a label that starts "Expected, not heard:".

These words are worked out from the page. Nobody heard them. They are useful for finding your
way around what a screen reader would be given; only NVDA itself proves what it says, and
**Hear it with NVDA** takes you to the live view for that. The dashed outline and the notice
are there so that the two are never confused.

## What it does not do yet

- Follow the page as it changes. It shows the moment you pressed the icon.
- Highlight a row's element on the page from the W3C and Chrome readings. The NVDA reading
  and the live view do (see above).
- Read closed shadow roots or frames from another site (those frames are listed as not readable).
- Firefox.
- List where NVDA's real words differ from the predicted lines. The on-page label shows the
  difference for the line being read, one line at a time.

## Privacy

Nothing leaves your computer. The extension makes one kind of connection, and only when you
ask for it: the live view connects to the helper on your own machine (`127.0.0.1`) after you
press Connect ([ADR-0006](../../docs/decisions/ADR-0006-loopback-bridge-for-live-speech.md)).
It has no code that could reach any other address. It asks for three permissions: `activeTab`
(one tab, only after you press the icon there), `scripting` (to run the engine in that tab),
and `sidePanel`. It does not read the page's address or title, and it keeps nothing except your
choice of reading mode. A test checks all of this on every build.
