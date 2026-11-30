// @vitest-environment happy-dom
/**
 * SPEC-002 AC-2: the built content script, run on core's real-page fixtures, returns the reviewed
 * goldens in both modes. Needs `pnpm build` first, as core's dist smoke test does.
 */
import { describe, it, expect, afterEach, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXTRACT_GLOBAL, type ExtractResult, type Mode } from "../src/messages";

const pages = join(__dirname, "..", "..", "core", "test", "fixtures", "pages");
let extract: (mode: Mode) => ExtractResult;

beforeAll(() => {
  const code = readFileSync(join(__dirname, "..", "dist", "extract.js"), "utf8");
  new Function(code)();
  extract = (globalThis as Record<string, unknown>)[EXTRACT_GLOBAL] as typeof extract;
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("dist/extract.js", () => {
  for (const page of ["issue-tracker", "service-form"]) {
    for (const [mode, golden] of [["w3c", "expected"], ["chrome", "chrome"]] as const) {
      it(`reads ${page} as the ${golden} golden`, () => {
        document.body.innerHTML = readFileSync(join(pages, `${page}.html`), "utf8");
        const result = extract(mode);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const expected = JSON.parse(readFileSync(join(pages, `${page}.${golden}.json`), "utf8"));
        expect(result.interpretation.nodes).toEqual(expected);
        // Plain data: it survives the trip from the tab to the panel unchanged.
        expect(JSON.parse(JSON.stringify(result))).toEqual(result);
      });
    }
  }

  it("returns NVDA's lines over Chrome's reading in the nvda mode (SPEC-009 AC-6)", () => {
    document.body.innerHTML = readFileSync(join(pages, "issue-tracker.html"), "utf8");
    const result = extract("nvda");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.interpretation.nodes).toEqual(JSON.parse(readFileSync(join(pages, "issue-tracker.chrome.json"), "utf8")));
    expect(result.spoken?.checkedAgainst.screenReader).toBe("NVDA");
    expect(result.spoken!.lines.length).toBeGreaterThan(5);
    expect(result.spoken!.lines.every((line) => typeof line.text === "string" && line.end <= result.interpretation.nodes.length)).toBe(true);
    expect("nodes" in result.spoken!).toBe(false); // the nodes are sent once, in the interpretation
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    // The other modes send no lines.
    expect(extract("chrome")).not.toHaveProperty("spoken");
  });

  it("returns the error text when the engine throws", () => {
    const body = document.body;
    Object.defineProperty(document, "body", { value: null, configurable: true });
    try {
      const result = extract("w3c");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).not.toBe("");
    } finally {
      Object.defineProperty(document, "body", { value: body, configurable: true });
    }
  });
});
