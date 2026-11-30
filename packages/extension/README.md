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
two differ. The differences are listed in the [core README](../core/README.md).

## Beside NVDA

1. Start NVDA and open its Speech Viewer (NVDA menu, Tools, Speech Viewer).
2. In the panel, set **Reading follows** to **Chrome**, since NVDA reads Chrome's tree.
3. Press the icon on the page, then move through the page with the Down Arrow in NVDA.
4. Compare the Speech Viewer with the panel, row by row.

The panel shows roles and names, not NVDA's exact words: NVDA says "heading level 2, Orders"
where the panel shows `heading level 2 Orders`, and it adds its own words for lists, landmarks,
and states. Phrasing profiles and capturing NVDA's speech automatically are later work.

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
