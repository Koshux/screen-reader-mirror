# @screen-reader-mirror/cli

Not published yet. Today it holds one thing: the local helper behind the extension's live NVDA
view ([SPEC-010](../../docs/specs/SPEC-010-nvda-live-bridge.md)). The planned
`npx screen-reader-mirror <url>` command (roadmap M4) needs its own journey and spec.

## The NVDA helper

```sh
pnpm nvda:listen            # from the repository folder
pnpm nvda:listen --log "C:\path\to\nvda.log"   # if NVDA's log is somewhere else
```

It follows NVDA's log file (`%TEMP%\nvda.log`) and offers what NVDA says, as it says it, to
the browser extension on the same computer. It prints a pairing code; paste it into the side
panel's **NVDA, live** view. Stop it with Ctrl+C. The steps for NVDA and the panel are in the
[extension README](../extension/README.md#nvdas-real-words-live).

### Network use, stated in full

This is the only part of the project that opens a port
([ADR-0006](../../docs/decisions/ADR-0006-loopback-bridge-for-live-speech.md)).

- It listens on `127.0.0.1` only, on a port the system picks. It is not reachable from another
  machine, and it makes no outgoing connection.
- It answers one request, `GET /speech`, and only when the request comes from a browser
  extension, is addressed to `127.0.0.1`, and carries the pairing code. A web page cannot meet
  the first condition. After five wrong codes it refuses everything for a minute.
- It sends speech only. NVDA's log also holds key presses at this logging level; the helper
  skips those lines and never sends or prints them.
- It starts at the end of the log: nothing said before it started is sent.
- It saves nothing. It opens the log for reading and no other file.
- No telemetry, no account, no dependency beyond Node.

### What it needs

- Node 20 or later, Windows, NVDA with its logging level set to **Input/output** (NVDA Settings,
  Privacy and security). At that level NVDA writes your key presses to its own log file on your
  disk, so set it back to **Info** when you are done.
