// @vitest-environment happy-dom
/**
 * SPEC-002 AC-2: the built content script, run on core's real-page fixtures, returns the reviewed
 * goldens in both modes. Needs `pnpm build` first, as core's dist smoke test does.
 */
import { describe, it, expect, afterEach, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EXTRACT_GLOBAL, HIGHLIGHT_GLOBAL, type ExtractResult, type HighlightAnswer, type HighlightRequest, type Mode } from "../src/messages";

const pages = join(__dirname, "..", "..", "core", "test", "fixtures", "pages");
let extract: (mode: Mode) => ExtractResult;
let highlight: (request: HighlightRequest) => HighlightAnswer;
const code = readFileSync(join(__dirname, "..", "dist", "extract.js"), "utf8");

/** Run the built script, as an injection does, and pick up the functions it leaves. */
function inject(): void {
  new Function(code)();
  extract = (globalThis as Record<string, unknown>)[EXTRACT_GLOBAL] as typeof extract;
  highlight = (globalThis as Record<string, unknown>)[HIGHLIGHT_GLOBAL] as typeof highlight;
}

/** The overlay elements on `html`: anything beside head and body. */
const overlays = (): Element[] => Array.from(document.documentElement.children).filter((el) => el !== document.head && el !== document.body);

beforeAll(inject);

afterEach(() => {
  highlight(null);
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
    // The other modes send no lines and no look.
    expect(extract("chrome")).not.toHaveProperty("spoken");
    expect(extract("chrome")).not.toHaveProperty("look");
  });

  it("keeps the page's nodes in the tab and outlines a line when asked (SPEC-012 AC-5, AC-8)", () => {
    document.body.innerHTML = readFileSync(join(pages, "issue-tracker.html"), "utf8");
    // Before any "nvda" read there is nothing to point at.
    expect(highlight({ at: 0, end: 1, words: "x" })).toBe("stale");
    const before = extract("nvda");
    expect(before.ok && before.spoken).toBeTruthy();
    if (!before.ok || !before.spoken) return;
    const line = before.spoken.lines[2]!;
    // The test DOM does no layout, so the line has no box: the label is shown without an outline.
    expect(highlight({ at: line.at, end: line.end, words: line.text })).toBe("not-visible");
    expect(overlays()).toHaveLength(1);
    const host = overlays()[0]!;
    expect(host.getAttribute("aria-hidden")).toBe("true");
    expect(host.shadowRoot).toBeNull(); // closed
    // Each line comes with the look of its element, as plain data (SPEC-013 AC-1).
    expect(before.look?.lines).toHaveLength(before.spoken.lines.length);
    expect(before.look?.lines.every((look) => typeof look.background === "string" && typeof look.text === "object")).toBe(true);
    expect(Array.isArray(before.look?.webFonts)).toBe(true);
    // With the overlay shown, the page reads exactly as before, and the result is still plain data.
    const after = extract("nvda");
    expect(after).toEqual(before);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);
    // A new read starts clean: the old outline is gone until a line is asked for again.
    expect(overlays()).toHaveLength(0);
    expect(highlight(null)).toBe("cleared");
    expect(highlight({ at: line.at, end: line.end, words: line.text })).toBe("stale");
  });

  it("leaves one overlay at most when the script is injected again (SPEC-012 AC-8)", () => {
    document.body.innerHTML = readFileSync(join(pages, "issue-tracker.html"), "utf8");
    const read = extract("nvda");
    if (!read.ok || !read.spoken) throw new Error("no lines");
    const line = read.spoken.lines[0]!;
    highlight({ at: line.at, end: line.end, words: line.text });
    expect(overlays()).toHaveLength(1);
    inject(); // every read injects the script again
    expect(overlays()).toHaveLength(0);
    extract("nvda");
    highlight({ at: line.at, end: line.end, words: line.text });
    expect(overlays()).toHaveLength(1);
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
