#!/usr/bin/env node
// SPEC-010: the local helper behind the side panel's live NVDA view.
//
//   pnpm nvda:listen [--log <path to nvda.log>]
//
// It follows NVDA's log and offers what NVDA says, as it says it, to the browser extension on
// this machine. What it does and does not do (ADR-0006):
//   - listens on 127.0.0.1 only, on a port the system picks; no other network use
//   - answers only a browser extension that presents the pairing code printed below
//   - sends speech only: key presses in the log are skipped and never sent or printed
//   - starts at the end of the log: nothing said before it started is sent
//   - keeps nothing: it opens the log for reading and nothing else
import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { closeSync, openSync, readSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { followFile } from "./follow.mjs";
import { spokenParts } from "./nvda-speech.mjs";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 characters, none easily confused
const MAX_FAILURES = 5;
const LOCK_MS = 60_000;
const PING_MS = 10_000;
/** Origins of browser extension pages. A web page cannot send one of these. */
const EXTENSION_ORIGIN = /^chrome-extension:\/\/[a-p]{32}$/;

/** A pairing code: 16 characters from 80 random bits. */
export function newCode() {
  return Array.from(randomBytes(16), (byte) => ALPHABET[byte % 32]).join("");
}

/**
 * Start the bridge. Resolves once it is listening.
 *
 * @param {{ logPath: string, port?: number, code?: string, interval?: number, now?: () => number }} options
 * @returns {Promise<{ port: number, code: string, pairing: string, close: () => Promise<void>, poll: () => void }>}
 */
export function createBridge(options) {
  const { logPath, port = 0, code = newCode(), interval, now = Date.now } = options;
  /** @type {Set<import("node:http").ServerResponse>} */
  const clients = new Set();
  let failures = 0;
  let lockedUntil = 0;

  const send = (message) => {
    const line = JSON.stringify(message) + "\n";
    for (const client of clients) client.write(line);
  };

  const follower = followFile(
    logPath,
    (line) => {
      // Only "Speaking [...]" lines are read; "Input: ..." lines (key presses) fall through.
      const parts = spokenParts(line);
      if (parts && parts.length > 0) send({ type: "speech", parts });
    },
    { interval, onReplaced: () => send({ type: "restart" }) },
  );

  const server = createServer((request, response) => {
    const origin = request.headers.origin ?? "";
    const fromExtension = EXTENSION_ORIGIN.test(origin);
    const deny = (status, reason) => {
      response.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
        ...(fromExtension ? { "access-control-allow-origin": origin } : {}),
      });
      response.end(JSON.stringify({ error: reason }));
    };

    // A page whose name was pointed at this machine sends its own name here.
    if (request.headers.host !== `127.0.0.1:${server.address().port}`) return deny(403, "host");
    if (!fromExtension) return deny(403, "origin");
    if (new URL(request.url ?? "/", "http://127.0.0.1").pathname !== "/speech") return deny(404, "path");
    if (request.method === "OPTIONS") {
      response.writeHead(204, {
        "access-control-allow-origin": origin,
        "access-control-allow-headers": "authorization",
        "access-control-allow-methods": "GET",
        "access-control-max-age": "600",
      });
      return response.end();
    }
    if (request.method !== "GET") return deny(405, "method");
    if (now() < lockedUntil) return deny(429, "locked");
    if (!sameCode(request.headers.authorization, code)) {
      if (++failures >= MAX_FAILURES) {
        failures = 0;
        lockedUntil = now() + LOCK_MS;
      }
      return deny(401, "code");
    }
    failures = 0;

    response.writeHead(200, {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": origin,
    });
    response.write(JSON.stringify({ type: "hello", nvda: nvdaVersion(logPath) }) + "\n");
    clients.add(response);
    request.on("close", () => clients.delete(response));
  });

  const ping = setInterval(() => send({ type: "ping" }), PING_MS);
  ping.unref?.();

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    // 127.0.0.1 only: the helper is not reachable from another machine.
    server.listen(port, "127.0.0.1", () => {
      const actual = server.address().port;
      resolve({
        port: actual,
        code,
        pairing: `${actual}-${code}`,
        poll: follower.poll,
        close: () =>
          new Promise((done) => {
            clearInterval(ping);
            follower.stop();
            for (const client of clients) client.end();
            clients.clear();
            server.close(() => done());
            server.closeAllConnections?.();
          }),
      });
    });
  });
}

function sameCode(header, code) {
  const given = Buffer.from(typeof header === "string" ? header : "");
  const wanted = Buffer.from(`Bearer ${code}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** NVDA's version from the top of its log ("Starting NVDA version ..."), or null. Not speech. */
function nvdaVersion(logPath) {
  let fd;
  try {
    fd = openSync(logPath, "r");
    const buffer = Buffer.alloc(300);
    const read = readSync(fd, buffer, 0, buffer.length, 0);
    return /Starting NVDA version (\S+)/.exec(buffer.toString("utf8", 0, read))?.[1] ?? null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** What the command prints when it starts. */
export function startText(pairing, logPath) {
  return [
    "Screen Reader Mirror: live NVDA speech for the side panel",
    "",
    `  Pairing code:  ${pairing}`,
    "",
    "1. In NVDA: Settings, Privacy and security, set Logging level to Input/output.",
    '2. In the side panel: choose "NVDA, live (its real words)", paste the pairing code, Connect.',
    "3. When you are done: press Ctrl+C here, and set NVDA's logging level back to Info.",
    "",
    `Following ${logPath}`,
    "Listening on 127.0.0.1 only. Speech goes to the browser extension on this computer and",
    "nowhere else, and nothing is saved. While the logging level is Input/output, NVDA itself",
    "writes your key presses to its log file; this helper never sends or shows them.",
    "The panel will show everything NVDA says, in any program, including characters you type.",
  ].join("\n");
}

async function main(argv) {
  const at = argv.indexOf("--log");
  const logPath = at >= 0 && argv[at + 1] ? argv[at + 1] : join(tmpdir(), "nvda.log");
  const bridge = await createBridge({ logPath });
  console.log(startText(bridge.pairing, logPath));
  process.on("SIGINT", () => {
    console.log("\nStopped. Remember to set NVDA's logging level back to Info.");
    void bridge.close().then(() => process.exit(0));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) void main(process.argv.slice(2));
