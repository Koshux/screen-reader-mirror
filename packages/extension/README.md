# @screen-reader-mirror/extension

A Chrome and Edge extension (Manifest V3). Press its toolbar icon and a side panel lists what a
screen reader is given for the page you are on: each item's role and accessible name in reading
order, flags for the common mistakes, and places where the page looks like one thing and the
markup says another. It works on pages behind a login, because it reads the tab you already have
open. Nothing is sent anywhere.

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
the [core README](../core/README.md). Capturing NVDA's speech automatically is later work.

## What it does not do yet

- Follow the page as it changes. It shows the moment you pressed the icon.
- Highlight a row's element on the page.
- Read closed shadow roots or frames from another site (those frames are listed as not readable).
- Firefox.

## Privacy

The extension makes no network request and has no code that could. It asks for three
permissions: `activeTab` (one tab, only after you press the icon there), `scripting` (to run the
engine in that tab), and `sidePanel`. It does not read the page's address or title, and it keeps
nothing except your choice of reading mode. A test checks all of this on every build.
