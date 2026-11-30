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

A browser extension cannot hear a screen reader, so a small helper on your computer passes the
words on ([SPEC-010](../../docs/specs/SPEC-010-nvda-live-bridge.md)).

1. In NVDA: Settings, **Privacy and security**, set **Logging level** to **Input/output**.
2. In a terminal, in the repository folder: `pnpm nvda:listen`. It prints a pairing code.
3. In the panel: choose **NVDA, live**, paste the pairing code, press **Connect**.
4. Use NVDA on any page, with any of its commands. Each thing it says is a new line.
5. When you are done: Ctrl+C in the terminal, and set NVDA's logging level back to **Info**.

What to know before you use it:

- The list shows everything NVDA says in any program while the helper runs, including
  characters as you type them. Mind this when you share your screen.
- At the Input/output level, NVDA itself writes your key presses to its log file on your disk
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

## What it does not do yet

- Follow the page as it changes. It shows the moment you pressed the icon.
- Highlight a row's element on the page.
- Read closed shadow roots or frames from another site (those frames are listed as not readable).
- Firefox.
- Line up NVDA's real words with the page or with the predicted lines.

## Privacy

Nothing leaves your computer. The extension makes one kind of connection, and only when you
ask for it: the live view connects to the helper on your own machine (`127.0.0.1`) after you
press Connect ([ADR-0006](../../docs/decisions/ADR-0006-loopback-bridge-for-live-speech.md)).
It has no code that could reach any other address. It asks for three permissions: `activeTab`
(one tab, only after you press the icon there), `scripting` (to run the engine in that tab),
and `sidePanel`. It does not read the page's address or title, and it keeps nothing except your
choice of reading mode. A test checks all of this on every build.
