/**
 * SPEC-010: the local helper. A real helper is started on 127.0.0.1 against a temporary file
 * that stands in for NVDA's log, and real requests are made to it.
 */
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { request as httpRequest } from "node:http";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { followFile } from "../src/follow.mjs";
import { createBridge, newCode, startText } from "../src/listen.mjs";

const EXTENSION = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
const HEAD = "INFO - __main__ (12:00:00.000) - MainThread (1):\nStarting NVDA version 2026.3.1 AMD64\n";

let dir: string;
let log: string;
let bridge: Awaited<ReturnType<typeof createBridge>> | undefined;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "srm-bridge-"));
  log = join(dir, "nvda.log");
});

afterEach(async () => {
  await bridge?.close();
  bridge = undefined;
  rmSync(dir, { recursive: true, force: true });
});

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  lines: unknown[];
  end: () => void;
}

/** A request with full control of its headers. Resolves when the headers arrive; the body keeps filling `lines`. */
function ask(port: number, headers: Record<string, string>, options: { path?: string; method?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      { host: "127.0.0.1", port, path: options.path ?? "/speech", method: options.method ?? "GET", headers: { host: `127.0.0.1:${port}`, ...headers } },
      (res) => {
        const lines: unknown[] = [];
        let rest = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          rest += chunk;
          const parts = rest.split("\n");
          rest = parts.pop() ?? "";
          for (const part of parts) if (part) lines.push(JSON.parse(part));
        });
        res.on("error", () => {});
        resolve({ status: res.statusCode ?? 0, headers: res.headers, lines, end: () => req.destroy() });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(check()).toBe(true);
};

const authorised = (code: string) => ({ origin: EXTENSION, authorization: `Bearer ${code}` });

describe("following a file (AC-2)", () => {
  it("gives only whole lines added after it starts, and starts again when the file is replaced", () => {
    writeFileSync(log, "old line\n");
    const lines: string[] = [];
    let replaced = 0;
    const follower = followFile(log, (line) => lines.push(line), { interval: 100_000, onReplaced: () => replaced++ });
    try {
      follower.poll();
      expect(lines).toEqual([]);
      appendFileSync(log, "first\nsec");
      follower.poll();
      expect(lines).toEqual(["first"]); // the unfinished line waits
      appendFileSync(log, "ond\r\nthird é\n");
      follower.poll();
      expect(lines).toEqual(["first", "second", "third é"]);
      writeFileSync(log, "new\n"); // NVDA restarted: a shorter file
      follower.poll();
      expect(replaced).toBe(1);
      expect(lines).toEqual(["first", "second", "third é", "new"]);
    } finally {
      follower.stop();
    }
  });

  it("waits for a file that does not exist yet, then reads all of it", () => {
    const lines: string[] = [];
    const follower = followFile(log, (line) => lines.push(line), { interval: 100_000 });
    try {
      follower.poll();
      writeFileSync(log, "appeared\n");
      follower.poll();
      expect(lines).toEqual(["appeared"]);
    } finally {
      follower.stop();
    }
  });
});

describe("the speech stream (AC-2, AC-3)", () => {
  it("sends each thing NVDA says after the start, once, and never a key press", async () => {
    writeFileSync(log, HEAD + "Speaking ['said before the helper started']\n");
    bridge = await createBridge({ logPath: log, interval: 100_000 });
    const reply = await ask(bridge.port, authorised(bridge.code));
    expect(reply.status).toBe(200);
    expect(reply.headers["access-control-allow-origin"]).toBe(EXTENSION);
    expect(reply.headers["cache-control"]).toBe("no-store");
    await until(() => reply.lines.length === 1);
    expect(reply.lines[0]).toEqual({ type: "hello", nvda: "2026.3.1" });

    appendFileSync(
      log,
      [
        "IO - inputCore.InputManager.executeGesture (12:00:01.000) - winInputHook (2):",
        "Input: kb(desktop):downArrow",
        "IO - speech.speech.speak (12:00:01.010) - MainThread (1):",
        "Speaking [LangChangeCommand ('en_GB'), 'heading', 'level 1', 'James Lanzon']",
        "Input: kb(desktop):s",
        "Speaking [CallbackCommand(name=say-all:lineReached)]",
        "Speaking [LangChangeCommand ('en_GB'), 'button', \"it's\"]",
        "",
      ].join("\n"),
    );
    bridge.poll();
    await until(() => reply.lines.length === 3);
    expect(reply.lines.slice(1)).toEqual([
      { type: "speech", parts: ["heading", "level 1", "James Lanzon"] },
      { type: "speech", parts: ["button", "it's"] },
    ]);
    expect(JSON.stringify(reply.lines)).not.toMatch(/Input|downArrow|kb\(|before the helper/);

    writeFileSync(log, HEAD); // NVDA restarted
    bridge.poll();
    await until(() => reply.lines.length === 4);
    expect(reply.lines[3]).toEqual({ type: "restart" });
    reply.end();
  });

  it("refuses a wrong code, a missing or web origin, a wrong host, and another path", async () => {
    writeFileSync(log, HEAD);
    bridge = await createBridge({ logPath: log, interval: 100_000 });
    const { port, code } = bridge;
    const status = async (headers: Record<string, string>, options = {}) => {
      const reply = await ask(port, headers, options);
      reply.end();
      return reply.status;
    };
    expect(await status({ origin: EXTENSION, authorization: "Bearer WRONGWRONGWRONG22" })).toBe(401);
    expect(await status({ origin: EXTENSION })).toBe(401);
    expect(await status({ authorization: `Bearer ${code}` })).toBe(403); // no Origin: not a browser extension
    expect(await status({ origin: "https://example.com", authorization: `Bearer ${code}` })).toBe(403);
    expect(await status({ origin: "null", authorization: `Bearer ${code}` })).toBe(403);
    expect(await status({ ...authorised(code), host: `evil.example:${port}` })).toBe(403); // a rebound name
    expect(await status(authorised(code), { path: "/other" })).toBe(404);
    expect(await status(authorised(code), { method: "POST" })).toBe(405);
    // A web origin is never told it may read the answer.
    const web = await ask(port, { origin: "https://example.com", authorization: `Bearer ${code}` });
    expect(web.headers["access-control-allow-origin"]).toBeUndefined();
    web.end();
  });

  it("answers an extension's preflight, and no one else's", async () => {
    writeFileSync(log, HEAD);
    bridge = await createBridge({ logPath: log, interval: 100_000 });
    const ok = await ask(bridge.port, { origin: EXTENSION, "access-control-request-headers": "authorization" }, { method: "OPTIONS" });
    expect(ok.status).toBe(204);
    expect(ok.headers["access-control-allow-origin"]).toBe(EXTENSION);
    expect(ok.headers["access-control-allow-headers"]).toBe("authorization");
    ok.end();
    const web = await ask(bridge.port, { origin: "https://example.com" }, { method: "OPTIONS" });
    expect(web.status).toBe(403);
    web.end();
  });

  it("refuses everything for a minute after five wrong codes", async () => {
    writeFileSync(log, HEAD);
    let time = 1_000_000;
    bridge = await createBridge({ logPath: log, interval: 100_000, now: () => time });
    const { port, code } = bridge;
    const status = async (auth: string) => {
      const reply = await ask(port, { origin: EXTENSION, authorization: auth });
      reply.end();
      return reply.status;
    };
    for (let i = 0; i < 5; i++) expect(await status("Bearer NOPE")).toBe(401);
    expect(await status(`Bearer ${code}`)).toBe(429); // even the right code
    time += 61_000;
    expect(await status(`Bearer ${code}`)).toBe(200);
  });
});

describe("the command (AC-1, AC-4)", () => {
  it("makes a new 16-character code each time", () => {
    const codes = new Set(Array.from({ length: 50 }, () => newCode()));
    expect(codes.size).toBe(50);
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{16}$/);
  });

  it("prints the pairing code, the steps, and what it does with speech and keys", () => {
    const text = startText("51712-K7QFM2XD9TRAB3CE", "C:/Temp/nvda.log");
    expect(text).toContain("51712-K7QFM2XD9TRAB3CE");
    expect(text).toContain("Logging level to Input/output");
    expect(text).toContain("back to Info");
    expect(text).toContain("127.0.0.1 only");
    expect(text).toContain("never sends or shows them");
  });

  it("listens on 127.0.0.1 and opens files for reading only", async () => {
    writeFileSync(log, HEAD);
    bridge = await createBridge({ logPath: log, interval: 100_000 });
    expect(bridge.pairing).toBe(`${bridge.port}-${bridge.code}`);
    for (const file of ["listen.mjs", "follow.mjs", "nvda-speech.mjs"]) {
      const source = readFileSync(join(__dirname, "..", "src", file), "utf8");
      expect(source, file).not.toMatch(/writeFile|appendFile|createWriteStream|openSync\([^)]*["'][wa]\+?["']/);
      expect(source, file).not.toMatch(/0\.0\.0\.0|\blisten\(\s*port\s*\)/);
    }
    expect(readFileSync(join(__dirname, "..", "src", "listen.mjs"), "utf8")).toContain('server.listen(port, "127.0.0.1"');
  });
});
