---
id: SPEC-010
title: Live NVDA speech in the side panel, through a local helper
status: implemented
journeys: [JNY-009]
target: cli, extension
created: 2026-11-30
---

# SPEC-010: Live NVDA speech in the side panel

> Issue #72 (the NVDA bridge), first slice. Decisions by the operator on 2026-11-30: a local
> helper that follows NVDA's own log; the panel shows the real words only; the extension may
> connect to the user's own machine and nowhere else (ADR-0006).

> **Self-review applied (Stage 2.5, 2026-11-30).** Reviewed against `packages/extension/src`,
> `scripts/nvda-log.mjs`, the lint rule, and `manifest.test.ts` on `main`. Corrections folded
> in; findings in §11.
> 1. The transcript is not a live region, or NVDA would read each new line and feed the view
>    for ever (JNY-009 failure mode).
> 2. The helper starts at the end of NVDA's log, so nothing said before it started is sent.
> 3. The pairing code goes in a request header, not the address, and is checked together with
>    the request's `Origin` and `Host`.
> 4. The log parser is the one `scripts/nvda-log.mjs` already uses, moved to the CLI package.

## 1. Summary

Two parts. A helper, `pnpm nvda:listen`, follows NVDA's log file and offers what NVDA says as
a stream on `127.0.0.1`. The side panel gets a fourth choice, "NVDA, live (its real words)",
which connects to the helper with a pairing code and lists each utterance as it arrives.
Nothing is predicted: the words are NVDA's.

## 2. Acceptance criteria

- **AC-1** `pnpm nvda:listen` starts the helper. It prints the pairing code, the steps, and
  the reminder about the logging level, and stops on Ctrl+C. It listens on `127.0.0.1` only.
- **AC-2** The helper reads NVDA's log from its end at the moment it starts: nothing said
  earlier is sent. Each `Speaking [...]` entry written afterwards is sent once, as the list of
  spoken strings in it. Key presses (`Input:` entries) are never sent. When NVDA restarts and
  the log starts again, the helper follows the new log.
- **AC-3** The helper answers only `GET /speech` with the pairing code in the `Authorization`
  header, an `Origin` of a browser extension, and a `Host` of `127.0.0.1` with its own port.
  Anything else gets an error and no speech. After five wrong codes it refuses every request
  for 60 seconds.
- **AC-4** The helper writes nothing to disk and holds no speech in memory beyond what it is
  sending.
- **AC-5** In the panel, choosing the live view shows the steps, a field for the pairing code,
  and a Connect button. Connecting opens one request to `127.0.0.1`; nothing is connected
  before the user asks. Choosing another view, pressing Disconnect, or closing the panel ends
  it.
- **AC-6** Each utterance appears as one item at the end of the transcript, in order, as text
  (never parsed as HTML). The transcript is not a live region. It holds at most the last 2000
  items, in memory only; Clear empties it.
- **AC-7** The status line says whether the view is connected, and why not when it is not:
  no helper found, wrong code, locked out, or connection lost. When connected and nothing has
  arrived for 20 seconds it says that NVDA's logging level may not be set.
- **AC-8** The manifest is unchanged: no host permission. The only file in the extension with
  a network call is `src/live.ts`, and the only address in it is `127.0.0.1`. Core is unchanged.

- **AC-9** (added 2026-11-30, after the operator's first use listed speech from their editor)
  A Pause button, usable only while connected. While paused, what NVDA says is dropped: it is
  not listed then and not listed on Resume. The status line says the view is paused, and the
  20-second hint does not appear. Disconnecting ends the pause.

## 3. Design

### The helper (`packages/cli/src/`)

- `nvda-speech.mjs`: `spokenParts(line)`, moved from `scripts/nvda-log.mjs`, which now imports
  it. One parser for the recording script and the helper.
- `follow.mjs`: `followFile(path, onLine, { interval })`. Polls the file's size (a watcher is
  not reliable for a file another program keeps open on Windows), reads the new bytes, and
  gives whole lines. Starts at the current end. A size smaller than the offset means the file
  was replaced: it starts again from 0 of the new file.
- `listen.mjs`: `createBridge({ logPath, port, code })` returns `{ port, code, close }` and
  `main()` for the command. Node's own `http` and `crypto`; no dependency added.

The stream is one HTTP response of newline-separated JSON, kept open:

```
{"type":"hello","nvda":"2026.3.1"}      // nvda: from the log's first line, or null
{"type":"speech","parts":["heading","level 1","James Lanzon"]}
{"type":"restart"}                      // NVDA started a new log
{"type":"ping"}                         // every 10 seconds, so a dead connection is noticed
```

The pairing string the helper prints is `<port>-<code>`, for example `51712-K7QFM2XD9TRAB3CE`:
the port it was given by the system and 16 characters from 80 random bits. A new one every
run.

### The panel (`packages/extension/src/`)

- `live.ts`: `parsePairing(text)`, and `listen(pairing, handlers, signal)`, which makes the one
  request, reads the stream line by line, checks each message's shape, and reports how it
  ended. The only file allowed a network call.
- `render.ts`: `renderUtterance(doc, parts)`, text only.
- `panel.ts`, `panel.html`: the fourth choice and its section. In the live view the tab is not
  read and the reading-order list is hidden.

### What the user does

1. NVDA: set the logging level to Input/output (Settings, Privacy and security).
2. Terminal, in the repository: `pnpm nvda:listen`.
3. Panel: choose "NVDA, live", paste the pairing code, Connect.
4. Afterwards: Ctrl+C in the terminal, and the logging level back to Info.

## 4. File-level changes

| File | Change |
|---|---|
| `packages/cli/src/nvda-speech.mjs`, `follow.mjs`, `listen.mjs` | new: parser (moved), file follower, the helper |
| `packages/cli/README.md`, `package.json` (root: `nvda:listen`) | how to run it, what it does and does not do |
| `scripts/nvda-log.mjs` | imports the parser |
| `packages/extension/src/live.ts` | new: the connection |
| `packages/extension/src/render.ts`, `panel.ts`, `messages.ts` | the live view |
| `packages/extension/public/panel.html`, `panel.css` | the section (the manifest does not change) |
| `eslint.config.js` | `live.ts` is the one file exempt from the no-network rule |
| `packages/extension/test/*.test.ts`, `packages/cli/test/*.test.ts` | §8 |
| `docs/decisions/ADR-0006-*.md`, `packages/extension/README.md` | the exception; the steps |

## 5. Edge cases

- **The log does not exist yet** (NVDA not started): the helper waits for it.
- **A line split across two reads:** the follower keeps the unfinished part until its end comes.
- **Speech with no strings** (commands only): not sent.
- **A flood** (say-all on a long page): each utterance is one small message; the panel keeps
  the last 2000.
- **Two panels:** both may connect; each gets the stream from the moment it connected.
- **A message that is not the expected shape:** ignored by the panel.
- **Shadow DOM, frames, `aria-hidden`, `alt`, `aria-labelledby`, live regions:** not this
  spec's concern. The words come from NVDA, whatever the page holds.

## 6. Privacy check (mandatory)

- **What is read:** NVDA's log, from the moment the helper starts. At the Input/output level
  that file also holds key presses; the helper skips those entries and never sends or prints
  them.
- **What speech can hold:** anything NVDA says, on any program, while the helper runs. That
  includes characters as they are typed (NVDA echoes them; in a password field it says "star")
  and text from other windows. The steps say so, and say to stop the helper when done.
- **Where it goes:** to extension pages on the same machine that present the pairing code.
  A web page cannot: browsers set `Origin` themselves and the helper requires an extension's.
  Another program run by the same user could already read NVDA's log directly.
- **What is kept:** nothing on disk by the helper or the panel. The panel's transcript is in
  memory and ends with the panel.
- **Network:** `127.0.0.1` only (ADR-0006). No telemetry. Core unchanged.

## 7. Task breakdown

- [x] Journey, ADR-0006, this spec, Stage 2.5.
- [x] Parser moved; file follower; the helper; tests.
- [x] Panel connection, view, lint exception; tests.
- [x] READMEs, `pnpm verify`, Stage 5.5, log, PR.

## 8. Test plan

| AC | Test | Layer | File |
|---|---|---|---|
| AC-1 | the command's printed text holds the code, the steps, the logging reminder; it listens on 127.0.0.1 | unit | `packages/cli/test/listen.test.ts` |
| AC-2 | follower: starts at the end, whole lines, a replaced file; helper: speech sent once, `Input:` never, restart message | unit, a real temp file | `packages/cli/test/follow.test.ts`, `listen.test.ts` |
| AC-3 | real requests to a running helper: right code; wrong code; no `Origin`; a web `Origin`; wrong `Host`; another path; lock after five | integration, loopback | `listen.test.ts` |
| AC-4 | the helper's source has no file write | unit | `listen.test.ts` |
| AC-5, AC-7 | `listen()` with a stand-in for the request: the one address and header; each way it ends | unit | `packages/extension/test/live.test.ts` |
| AC-6 | utterance rendering as text; the panel page's transcript has no live-region attribute | DOM | `render.test.ts`, `manifest.test.ts` |
| AC-8 | manifest permissions unchanged; no network call outside `live.ts`; only `127.0.0.1` inside it | unit | `manifest.test.ts` |

| AC-9 | the page has the button, disabled at first; pause, speech, resume, speech in a real browser | DOM; manual end to end | `manifest.test.ts`; the log |

The panel on screen, and the whole path with a running NVDA, are the operator's check.

## 9. Risks & rollback

- **Risk: the log level is a cost.** Key presses on disk while it is on. Mitigated by the
  steps and the reminder on start and stop; removed by the later add-on.
- **Risk: a loopback request from an extension page is blocked by a browser rule.** Checked in
  headless Edge on 2026-11-30 with a throwaway extension: the request works with no host
  permission, with a preflight, and carries `Origin: chrome-extension://<id>`. With a host
  permission the browser sends no `Origin`, so none is asked for. The operator
  checked Chrome 158 with NVDA 2026.3.1 on 2026-11-30: it connected with no prompt and listed
  NVDA's speech.
- **Risk: NVDA changes its log format.** The parser is shared with the recording script and
  tested; a change shows as an empty transcript, and AC-7's hint appears.
- **Rollback:** remove the fourth choice and `live.ts`; the helper is a
  separate program.

## 10. Non-goals

- An NVDA add-on; other screen readers; a published CLI command (`npx ...`), which waits for
  the CLI's own spec (#8).
- Lining up real words with predicted lines, or with the page.
- Saving or exporting a transcript.
- Firefox.

## 11. Stage 2.5 review (2026-11-30)

**HIGH, resolved in the spec**

1. *Feedback loop.* A transcript marked as a live region, or one that moves focus, would be
   read by NVDA and feed itself. AC-6 forbids it; status changes go to the existing status line
   only when the connection changes, not per utterance.
2. *Old speech.* Reading the log from its start would send everything said since NVDA
   started, typed characters included. AC-2: from the end only.
3. *The code in the address.* A code in a query string ends up in history and logs. AC-3: a
   header. A request with a custom header from a web page needs the helper's permission
   (CORS), which it never gives to a web origin.

**MEDIUM**

4. *DNS rebinding.* A web page whose name is pointed at 127.0.0.1 sends its own name in
   `Host`. AC-3 checks `Host`, and the `Origin` rule already excludes web pages.
5. *Duplicate parser.* Fixed: correction 4.
6. *No-network tests would be weakened by a blanket exception.* AC-8 keeps them and names the
   one file and the one address.

**LOW**

7. Another extension that knows the port and guesses the code: 80 random bits and the lock.
8. The helper reads the first line of the log for NVDA's version; that line is not speech.

**Gap analysis.** No new dependency. Core API unchanged, so no changeset (the CLI is private
and unpublished; the extension is not on npm). Verbosity stays out of the linearizer: this
adds no wording at all.

**Verdict:** ready to implement.
