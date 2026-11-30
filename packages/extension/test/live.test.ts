/** SPEC-010 AC-5, AC-7: the live view's one connection, with a stand-in for the request. */
import { describe, it, expect } from "vitest";
import { listen, parsePairing, speechUrl, type LiveEnd, type LiveHandlers } from "../src/live";

const pairing = { port: 51712, code: "K7QFM2XD9TRAB3CE" };

function recorder() {
  const seen: unknown[] = [];
  const handlers: LiveHandlers = {
    onOpen: (nvda) => seen.push(["open", nvda]),
    onSpeech: (parts) => seen.push(["speech", parts]),
    onRestart: () => seen.push(["restart"]),
  };
  return { seen, handlers };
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
