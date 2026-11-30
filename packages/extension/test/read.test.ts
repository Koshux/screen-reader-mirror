/** SPEC-002 AC-6, AC-7: reading a tab through the scripting API, with a fake in its place. */
import { describe, it, expect } from "vitest";
import type { ScriptInjection, ScriptingApi } from "../src/chrome";
import { EXTRACT_GLOBAL } from "../src/messages";
import { readTab } from "../src/read";

type Results = Array<{ result?: unknown }>;

function fake(call: () => Promise<Results>, inject: () => Promise<void> = async () => {}) {
  const calls: ScriptInjection[] = [];
  const api: ScriptingApi = {
    executeScript: async (injection) => {
      calls.push(injection);
      if (!injection.files) return call();
      await inject();
      return [];
    },
  };
  return { api, calls };
}

const interpretation = { nodes: [{ role: "text", name: "Hi" }], mismatches: [] };

describe("readTab", () => {
  it("injects the engine, then calls it with the mode, in the given tab", async () => {
    const { api, calls } = fake(async () => [{ result: { ok: true, interpretation } }]);
    expect(await readTab(api, 7, "chrome")).toEqual({ status: "ok", interpretation });
    expect(calls[0]).toEqual({ target: { tabId: 7 }, files: ["extract.js"] });
    expect(calls[1]!.target).toEqual({ tabId: 7 });
    expect(calls[1]!.args).toEqual(["chrome"]);
  });

  it("reports a refusal when the browser rejects the injection", async () => {
    const { api } = fake(
      async () => [],
      async () => {
        throw new Error("Cannot access a chrome:// URL");
      },
    );
    expect(await readTab(api, 1, "w3c")).toEqual({ status: "refused", detail: "Cannot access a chrome:// URL" });
  });

  it("reports a refusal when the page returns nothing", async () => {
    expect(await readTab(fake(async () => []).api, 1, "w3c")).toMatchObject({ status: "refused" });
    expect(await readTab(fake(async () => [{ result: null }]).api, 1, "w3c")).toMatchObject({ status: "refused" });
  });

  it("reports the engine's error text", async () => {
    const { api } = fake(async () => [{ result: { ok: false, error: "boom" } }]);
    expect(await readTab(api, 1, "w3c")).toEqual({ status: "failed", error: "boom" });
  });

  it("passes spoken lines through when the page returns them", async () => {
    const spoken = { lines: [], unrecorded: [], checkedAgainst: { screenReader: "NVDA", version: "1", browser: "Chrome", date: "2026-11-30" } };
    const { api, calls } = fake(async () => [{ result: { ok: true, interpretation, spoken } }]);
    expect(await readTab(api, 1, "nvda")).toEqual({ status: "ok", interpretation, spoken });
    expect(calls[1]!.args).toEqual(["nvda"]);
  });

  it("passes a function that finds the injected global by name, and gives null without it", async () => {
    const { api, calls } = fake(async () => [{ result: { ok: true, interpretation } }]);
    await readTab(api, 1, "w3c");
    const call = calls[1]!.func as unknown as (mode: string) => unknown;
    expect(call("w3c")).toBeNull();
    const g = globalThis as Record<string, unknown>;
    g[EXTRACT_GLOBAL] = (mode: string) => `ran ${mode}`;
    try {
      expect(call("chrome")).toBe("ran chrome");
    } finally {
      delete g[EXTRACT_GLOBAL];
    }
  });
});
