# The NVDA add-on carried here

This folder holds one built file that is not part of the extension's own code:

- **Work:** Screen Reader Mirror for NVDA, an add-on for the NVDA screen reader.
- **File:** `screenReaderMirror-0.2.0.nvda-addon`, version 0.2.0, unchanged from its release.
- **Licence:** GNU General Public License, version 2 or later. The full text is in `COPYING`,
  beside this notice.
- **Source:** https://github.com/Koshux/screen-reader-mirror-nvda (release `v0.2.0`).
- **SHA-256:** recorded in `addon.json`. A test fails if the file and the sum differ.

The extension is MIT. The add-on is a separate work under its own licence. The extension
offers the file as a download and does nothing else with it: it does not import, run, or link
to the add-on's code, and no add-on source file is in this repository. See
[ADR-0007](../../../docs/decisions/ADR-0007-extension-carries-the-nvda-add-on.md).

To replace the file: the maintainer builds the add-on from a tagged commit, publishes the
release, and changes the file, its name and sum in `addon.json`, this notice, the version in
`src/liveText.ts`, and the link in `public/panel.html`, in one commit. The tests in
`test/addon.test.ts` say which of these do not agree.
