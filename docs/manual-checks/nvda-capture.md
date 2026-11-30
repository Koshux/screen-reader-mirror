# Recording NVDA for the wording model (SPEC-009)

The NVDA wording in the mirror is our own code, tested against what NVDA really says. This is
how a recording is made. It takes about five minutes. Nothing leaves the machine: NVDA writes a
log file, and the comparison reads that file locally.

The page to record: [`packages/core/test/fixtures/probes/nvda-reading.html`](../../packages/core/test/fixtures/probes/nvda-reading.html).
Every block on it holds a code word (alpha, bravo, ...) so a line of speech can be matched to
its markup.

## Before you start

- Use NVDA's **default settings**. If you have changed Browse Mode or Document Formatting
  settings, either reset them (NVDA menu, Preferences, Reset configuration to factory defaults)
  or note what you changed.
- Synthesizer and voice do not matter. You can turn the volume down; the log is what counts.

## Steps

1. NVDA menu (NVDA+N), Preferences, Settings, **Privacy and security**: set the **Logging
   level** drop-down to **Input/output**. Press OK. Older NVDA versions have the drop-down
   under **General**. If it is greyed out, restart NVDA from the Run box with `nvda -r -l 12`
   (12 is the input/output level; it lasts until NVDA next restarts).
2. Open `nvda-reading.html` from disk in Chrome (Ctrl+O), with the window in front.
3. Let NVDA finish, or silence it with Ctrl. NVDA starts reading the page by itself; that part
   is not needed.
4. Press **Ctrl+Home** to go to the top of the page.
5. Press **Down Arrow** once per line until NVDA says "SRM capture end". Leave about a second
   between presses. Do not use Tab or any other key. If you slip, carry on; say so afterwards.
6. Set the logging level back to **Info** (the Input/output level also records keys you type).
7. Tell the agent you are done. The log is `%TEMP%\nvda.log`. Starting NVDA again replaces it
   (the previous one becomes `nvda-old.log`), so do this before you restart NVDA.

## What is read from the log

Only the stretch between "SRM capture start" and "SRM capture end": each Down Arrow press and
the speech that followed it. NVDA's version and the browser's are noted from the log header.
The speech from this page is saved under `packages/core/test/fixtures/nvda/` as the reference
the tests check against. It holds nothing but the test page's own words.

## Recording again

A recording is tied to an NVDA version and a browser. When either changes its wording, record
again and review the difference like any other golden file.
