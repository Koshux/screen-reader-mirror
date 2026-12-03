/** SPEC-010 AC-5, AC-7: the live view's one connection, with a stand-in for the request. */
import { describe, it, expect } from "vitest";
import { BAD_CODE, LIVE_ENDS, LIVE_IDLE, MENU, QUIET } from "../src/liveText";
import { listen, parsePairing, speechUrl, type LiveEnd, type LiveHandlers, type Sender } from "../src/live";

const pairing = { port: 51712, code: "K7QFM2XD9TRAB3CE" };

function recorder() {
  const seen: unknown[] = [];
  const senders: Sender[] = [];
  const abouts: Array<string | undefined> = [];
  const handlers: LiveHandlers = {
    onOpen: (nvda, sender) => {
      seen.push(["open", nvda]);
      senders.push(sender);
    },
    onSpeech: (parts, about) => {
      seen.push(["speech", parts]);
      abouts.push(about);
    },
    onRestart: () => seen.push(["restart"]),
  };
  return { seen, handlers, senders, abouts };
}

/** A response whose body delivers the given chunks, then ends (or stays open until aborted). */
function streaming(chunks: string[], init: { status?: number; stayOpen?: AbortSignal } = {}): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      if (init.stayOpen) init.stayOpen.addEventListener("abort", () => controller.error(new Error("aborted")));
      else controller.close();
    },
  });
  return new Response(body, { status: init.status ?? 200 });
}

describe("the pairing code", () => {
  it("reads the port and the code, forgiving spaces and case", () => {
    expect(parsePairing("51712-K7QFM2XD9TRAB3CE")).toEqual(pairing);
    expect(parsePairing("  51712-k7qf m2xd 9tra b3ce \n")).toEqual(pairing);
  });

  it("refuses anything else", () => {
    for (const bad of ["", "K7QFM2XD9TRAB3CE", "51712-SHORT", "80-K7QFM2XD9TRAB3CE", "99999-K7QFM2XD9TRAB3CE", "51712-K7QFM2XD9TRAB3C0", "evil.example-K7QFM2XD9TRAB3CE"]) {
      expect(parsePairing(bad), bad).toBeNull();
    }
  });
});

describe("the connection (AC-5)", () => {
  it("makes one request, to 127.0.0.1, with the code in a header and not in the address", async () => {
    const calls: Array<[string, RequestInit]> = [];
    const { handlers } = recorder();
    const request = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return streaming(['{"type":"hello","nvda":"2026.3.1"}\n']);
    }) as unknown as typeof fetch;
    await listen(pairing, handlers, new AbortController().signal, request);
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe("http://127.0.0.1:51712/speech");
    expect(speechUrl(51712)).toBe("http://127.0.0.1:51712/speech");
    expect(calls[0]![0]).not.toContain(pairing.code);
    expect(calls[0]![1].headers).toEqual({ Authorization: "Bearer K7QFM2XD9TRAB3CE" });
    expect(calls[0]![1].credentials).toBe("omit");
  });

  it("passes on what NVDA says, across chunk edges, and ignores anything of another shape", async () => {
    const { seen, handlers } = recorder();
    const request = (async () =>
      streaming([
        '{"type":"hello","nvda":"2026.3.1"}\n{"type":"spe',
        'ech","parts":["heading","level 1","Title"]}\n',
        '{"type":"ping"}\nnot json\n{"type":"speech","parts":[1,2]}\n{"type":"speech","parts":"x"}\n{"type":"other"}\n',
        '{"type":"restart"}\n{"type":"speech","parts":["<b>button</b>"]}\n',
      ])) as unknown as typeof fetch;
    const end = await listen(pairing, handlers, new AbortController().signal, request);
    expect(seen).toEqual([
      ["open", "2026.3.1"],
      ["speech", ["heading", "level 1", "Title"]],
      ["restart"],
      ["speech", ["<b>button</b>"]],
    ]);
    expect(end).toBe("lost"); // the helper closed the stream
  });
});

describe("how it ends (AC-7)", () => {
  const endOf = async (request: typeof fetch, signal = new AbortController().signal): Promise<LiveEnd> =>
    listen(pairing, recorder().handlers, signal, request);

  it("tells no helper, a wrong code, a lock, and something that is not the helper apart", async () => {
    expect(await endOf((async () => Promise.reject(new TypeError("Failed to fetch"))) as unknown as typeof fetch)).toBe("unreachable");
    expect(await endOf((async () => streaming([], { status: 401 })) as unknown as typeof fetch)).toBe("wrong-code");
    expect(await endOf((async () => streaming([], { status: 429 })) as unknown as typeof fetch)).toBe("locked");
    expect(await endOf((async () => streaming([], { status: 403 })) as unknown as typeof fetch)).toBe("refused");
    expect(await endOf((async () => streaming(["<html>some other server</html>\n"])) as unknown as typeof fetch)).toBe("refused");
    // Speech before the greeting is not from the helper.
    const { seen, handlers } = recorder();
    const end = await listen(pairing, handlers, new AbortController().signal, (async () =>
      streaming(['{"type":"speech","parts":["x"]}\n'])) as unknown as typeof fetch);
    expect(end).toBe("refused");
    expect(seen).toEqual([]);
  });

  it("stops when the user disconnects", async () => {
    const controller = new AbortController();
    const { seen, handlers } = recorder();
    const request = (async () => streaming(['{"type":"hello","nvda":null}\n'], { stayOpen: controller.signal })) as unknown as typeof fetch;
    const running = listen(pairing, handlers, controller.signal, request);
    await new Promise((r) => setTimeout(r, 20));
    controller.abort();
    expect(await running).toBe("stopped");
    expect(seen).toEqual([["open", null]]);
  });

  it("stops before connecting when already disconnected", async () => {
    const controller = new AbortController();
    controller.abort();
    const request = (async (_url: string, init: RequestInit) => {
      if (init.signal?.aborted) throw new DOMException("aborted", "AbortError");
      return streaming([]);
    }) as unknown as typeof fetch;
    expect(await endOf(request, controller.signal)).toBe("stopped");
  });
});

describe("what the words were about (SPEC-014 AC-1, AC-13)", () => {
  const run = async (lines: string[]) => {
    const recorded = recorder();
    const request = (async () => streaming(lines.map((line) => line + "\n"))) as unknown as typeof fetch;
    await listen(pairing, recorded.handlers, new AbortController().signal, request);
    return recorded;
  };

  it("passes on one of the three words, and drops any other value", async () => {
    const { abouts, seen } = await run([
      '{"type":"hello","nvda":"2026.3.2","addon":"0.2.0","about":true}',
      '{"type":"speech","parts":["button","Pause"],"about":"tool"}',
      '{"type":"speech","parts":["link","Home"],"about":"web"}',
      '{"type":"speech","parts":["Document1"],"about":"other"}',
      '{"type":"speech","parts":["a"]}',
      '{"type":"speech","parts":["b"],"about":"page"}',
      '{"type":"speech","parts":["c"],"about":"chrome-extension://abcdefghijklmnopabcdefghijklmnop/panel.html"}',
      '{"type":"speech","parts":["d"],"about":["tool"]}',
      '{"type":"speech","parts":["e"],"about":null}',
    ]);
    expect(abouts).toEqual(["tool", "web", "other", undefined, undefined, undefined, undefined, undefined]);
    // Every utterance still arrives, whatever its word.
    expect(seen.filter((item) => (item as unknown[])[0] === "speech")).toHaveLength(8);
  });

  it("learns from the greeting whether the sender can tell, and its version", async () => {
    expect((await run(['{"type":"hello","nvda":"2026.3.2","addon":"0.2.0","about":true}'])).senders).toEqual([{ addon: "0.2.0", about: true }]);
    // The terminal helper and add-ons before 0.2.0 say neither.
    expect((await run(['{"type":"hello","nvda":"2026.1"}'])).senders).toEqual([{ addon: null, about: false }]);
    // Only a version is taken as a version, and only `true` as true.
    expect((await run(['{"type":"hello","nvda":null,"addon":"<b>0.2.0</b>","about":"yes"}'])).senders).toEqual([{ addon: null, about: false }]);
  });
});

describe("the words for not being connected (SPEC-014 AC-18)", () => {
  it("has one message for each way a connection ends or fails", () => {
    const ends: LiveEnd[] = ["stopped", "unreachable", "wrong-code", "locked", "refused", "lost"];
    expect(Object.keys(LIVE_ENDS).sort()).toEqual([...ends].sort());
    for (const end of ends) expect(LIVE_ENDS[end].length, end).toBeGreaterThan(0);
  });

  it("names both causes of no answer, and what to do for each", () => {
    expect(LIVE_ENDS.unreachable).toContain("If NVDA is not running, start it.");
    expect(LIVE_ENDS.unreachable).toContain(`If it is running, choose ${MENU} in NVDA's menu`);
    expect(LIVE_ENDS.unreachable).toContain("new pairing code");
  });

  it("names NVDA and the menu item wherever something has to be done there", () => {
    for (const end of ["wrong-code", "refused", "lost"] as const) expect(LIVE_ENDS[end], end).toContain(MENU);
    expect(LIVE_ENDS["wrong-code"]).toContain("off, then on");
    expect(LIVE_ENDS.locked).toContain("one minute");
    expect(LIVE_IDLE).toContain(MENU);
    expect(BAD_CODE).toContain(MENU);
  });

  it("no longer sends a developer to a terminal or to the logging level to get connected", () => {
    for (const text of [LIVE_IDLE, BAD_CODE, ...Object.values(LIVE_ENDS)]) {
      expect(text).not.toMatch(/pnpm|terminal|helper|[Ll]ogging/);
    }
    // The one place the helper is still named: connected and silent, where its logging level is a cause.
    expect(QUIET).toContain("terminal helper");
  });
});
