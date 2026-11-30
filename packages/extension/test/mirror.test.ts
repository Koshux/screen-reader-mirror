// @vitest-environment happy-dom
/**
 * SPEC-011: the mirror drawing of live speech. The inputs are what NVDA really said: lines of the
 * recording in core's fixtures (NVDA 2026.3.1, Chrome 158) and lines from the operator's logs.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { depthAfter, depthFor, mirrorPieces, type Piece } from "../src/mirror";
import { renderMirrorRow } from "../src/render";

const recording = JSON.parse(
  readFileSync(join(__dirname, "..", "..", "core", "test", "fixtures", "nvda", "nvda-reading.json"), "utf8"),
) as { lines: Array<{ parts: string[] }> };
const recorded = (start: string): string[] => {
  const line = recording.lines.find((l) => l.parts.join("|").includes(start));
  if (!line) throw new Error(`no recorded line with "${start}"`);
  return line.parts;
};
const text = (t: string): Piece => ({ kind: "text", text: t });

describe("landmarks, regions, and exits (AC-2)", () => {
  it("draws a landmark with its name, then what follows it", () => {
    expect(mirrorPieces(recorded("Alpha banner"))).toEqual([{ kind: "landmark", label: "banner", name: "" }, text("Alpha banner text.")]);
    expect(mirrorPieces(recorded("Kilo inside search"))).toEqual([
      { kind: "landmark", label: "search", name: "Juliet search" },
      text("Kilo inside search."),
    ]);
  });

  it("draws a named region and its end", () => {
    expect(mirrorPieces(recorded("Golf inside"))).toEqual([
      { kind: "enter", label: "region", name: "Foxtrot named", detail: "" },
      text("Golf inside the named region."),
    ]);
    expect(mirrorPieces(recorded("Hotel inside"))).toEqual([{ kind: "exit", label: "region" }, text("Hotel inside an unnamed section.")]);
  });

  it("draws the whole navigation line: three links, with what NVDA said about each", () => {
    expect(mirrorPieces(recorded("Bravo same page"))).toEqual([
      { kind: "landmark", label: "navigation", name: "Primary" },
      { kind: "link", text: "Bravo same page", states: ["same page"] },
      { kind: "link", text: "Charlie other site", states: [] },
      { kind: "link", text: "Delta current", states: ["same page", "current page"] },
    ]);
  });
});

describe("headings, links, and images (AC-2)", () => {
  it("draws a heading with its level, and a link inside it", () => {
    expect(mirrorPieces(recorded("Mike heading one"))).toEqual([{ kind: "heading", level: 1, content: [text("Mike heading one")] }]);
    expect(mirrorPieces(recorded("Romeo link in heading"))).toEqual([
      { kind: "heading", level: 2, content: [{ kind: "link", text: "Romeo link in heading", states: ["same page"] }] },
    ]);
  });

  it("keeps a link inside a sentence in its place", () => {
    expect(mirrorPieces(recorded("Whiskey inline link"))).toEqual([
      text("Victor text with"),
      { kind: "link", text: "Whiskey inline link", states: [] },
      text("and xray emphasis and yankee strong in one sentence."),
    ]);
  });

  it("draws an image, an image in a link, and an image with no alt", () => {
    expect(mirrorPieces(recorded("King graphic"))).toEqual([{ kind: "image", text: "King graphic", missing: false }, text("Love text after a graphic.")]);
    expect(mirrorPieces(recorded("Jig image link"))).toEqual([{ kind: "link", text: "Jig image link", states: ["same page"] }]);
    expect(mirrorPieces(recorded("Unlabelled graphic"))).toEqual([{ kind: "image", text: "", missing: true }, text("Mike text after an image with no alt.")]);
  });
});

describe("controls (AC-2)", () => {
  it("draws buttons with their states, two on one line, and one with no name", () => {
    expect(mirrorPieces(recorded("Fox disabled"))).toEqual([{ kind: "button", label: "button", text: "Fox disabled", states: ["unavailable"] }]);
    expect(mirrorPieces(recorded("Easy toggle off"))).toEqual([
      { kind: "button", label: "toggle button", text: "Easy toggle off", states: ["not pressed"] },
      { kind: "button", label: "toggle button", text: "Easy toggle on", states: ["pressed"] },
    ]);
    expect(mirrorPieces(recorded("How menu button"))).toEqual([{ kind: "button", label: "menu button", text: "How menu button", states: ["subMenu"] }]);
    // NVDA's blank announcement is the empty button; the text after it is not its name.
    expect(mirrorPieces(recorded("Item after an unnamed button"))).toEqual([
      { kind: "button", label: "button", text: "", states: [] },
      text("Item after an unnamed button."),
    ]);
  });

  it("draws fields with their name, states, and value", () => {
    expect(mirrorPieces(recorded("Apple edit"))).toEqual([{ kind: "field", label: "edit", name: "Apple edit", value: "", states: [] }]);
    expect(mirrorPieces(recorded("Banana with value"))).toEqual([{ kind: "field", label: "edit", name: "Banana with value", value: "typed text", states: [] }]);
    expect(mirrorPieces(recorded("Cherry required"))).toEqual([{ kind: "field", label: "edit", name: "Cherry required", value: "", states: ["required"] }]);
    expect(mirrorPieces(recorded("Fig read only"))).toEqual([{ kind: "field", label: "edit", name: "Fig read only", value: "fixed", states: ["read only"] }]);
    expect(mirrorPieces(recorded("Kiwi select"))).toEqual([
      { kind: "exit", label: "grouping" },
      { kind: "field", label: "combo box", name: "Kiwi select", value: "Kiwi green", states: ["collapsed"] },
    ]);
  });

  it("draws check boxes and radio buttons, in browse order and in the order NVDA uses on Tab", () => {
    expect(mirrorPieces(recorded("Iris checked"))).toEqual([{ kind: "toggle", label: "check box", text: "Iris checked", checked: true, states: [] }]);
    expect(mirrorPieces(recorded("Jam first"))).toEqual([{ kind: "toggle", label: "radio button", text: "Jam first", checked: false, states: [] }]);
    expect(mirrorPieces(["Honey unchecked", "check box", "not checked"])).toEqual([
      { kind: "toggle", label: "check box", text: "Honey unchecked", checked: false, states: [] },
    ]);
    expect(mirrorPieces(["Skip to content", "link"])).toEqual([{ kind: "link", text: "Skip to content", states: [] }]);
  });
});

describe("lists and structure (AC-2, AC-3)", () => {
  it("draws a list's start with its size, its items, and its end", () => {
    expect(mirrorPieces(recorded("Queen one"))).toEqual([{ kind: "enter", label: "list", name: "", detail: "with 3 items" }, text("• Queen one")]);
    expect(mirrorPieces(recorded("Roger first"))).toEqual([
      { kind: "exit", label: "list" },
      { kind: "enter", label: "list", name: "", detail: "with 2 items" },
      text("1. Roger first"),
    ]);
  });

  it("indents what is inside a list and comes back out, never below zero", () => {
    let depth = 0;
    const rows: number[] = [];
    for (const start of ["Sugar outer", "Sugar inner one", "Sugar inner two", "Sugar last", "Tare link item"]) {
      const pieces = mirrorPieces(recorded(start));
      rows.push(depthFor(depth, pieces));
      depth = depthAfter(depth, pieces);
    }
    // outer list start, inner list start, inner item, back in the outer list, a new list
    expect(rows).toEqual([0, 1, 2, 1, 0]);
    expect(depth).toBe(1);
    expect(depthAfter(0, mirrorPieces(["out of list", "out of list", "after"]))).toBe(0);
    // "out of edit" ends a text area, which never indented anything.
    expect(depthFor(2, mirrorPieces(recorded("Honey unchecked")))).toBe(2);
    // A landmark starts again at the left edge.
    expect(depthFor(3, mirrorPieces(["main landmark", "text"]))).toBe(0);
  });

  it("draws a separator, a quote, a figure with its caption, and a clickable element", () => {
    expect(mirrorPieces(["separator"])).toEqual([{ kind: "separator" }]);
    expect(mirrorPieces(recorded("William quoted"))).toEqual([{ kind: "enter", label: "block quote", name: "", detail: "" }, text("William quoted text.")]);
    expect(mirrorPieces(recorded("Xray figure image"))).toEqual([
      { kind: "exit", label: "block quote" },
      { kind: "enter", label: "figure", name: "", detail: "" },
      { kind: "image", text: "Xray figure image", missing: false },
    ]);
    expect(mirrorPieces(recorded("Nan clickable"))).toEqual([{ kind: "note", text: "clickable" }, text("Nan clickable div")]);
  });
});

describe("words it does not know (AC-4)", () => {
  it("draws speech from other programs, and anything unknown, as plain text", () => {
    expect(mirrorPieces(["nvda-reading.html - Visual Studio Code", "window"])).toEqual([text("nvda-reading.html - Visual Studio Code window")]);
    // A role with no drawing yet (a tab) and a state said on its own stay as words, in order.
    expect(mirrorPieces(["tab control", "Settings", "tab", "selected", "1 of 3"])).toEqual([text("tab control Settings tab selected 1 of 3")]);
    expect(mirrorPieces(["", " ", "\n"])).toEqual([]);
  });

  it("never loses a word: every announcement of the recording is somewhere in its row", () => {
    for (const line of recording.lines) {
      const row = renderMirrorRow(document, mirrorPieces(line.parts), 0).textContent ?? "";
      for (const part of line.parts) {
        const word = part.replace(/\s+/g, " ").trim();
        // NVDA's own words are shown re-worded in places ("out of list" as "end of list");
        // the page's words must all be there.
        if (word === "" || /^(out of |with \d|level \d|To get missing|Unlabelled graphic$)/.test(word)) continue;
        if (["heading", "link", "list", "edit", "graphic", "figure", "caption", "grouping", "region", "separator", "clickable", "checked", "not checked"].includes(word)) continue;
        expect(row, `${JSON.stringify(line.parts)} -> ${row}`).toContain(word.replace(/ landmark$/, ""));
      }
    }
  });
});

describe("the drawing (AC-5)", () => {
  it("draws each piece as text in a row that holds no real control", () => {
    const pieces = mirrorPieces(["main landmark", "heading", "level 1", "<b>Title</b>", "button", "Go", "Unlabelled graphic", "link", "Home", "Name", "edit", "required", "x"]);
    const row = renderMirrorRow(document, [...pieces, ...mirrorPieces(["button", "Go", "Unlabelled graphic", "link", "Home", "Name", "edit", "required", "x"])], 2);
    expect(row.style.getPropertyValue("--depth")).toBe("2");
    expect(row.querySelector(".m-landmark")?.textContent).toBe("main landmark");
    expect(row.querySelector(".m-heading")?.getAttribute("data-level")).toBe("1");
    expect(row.querySelector(".m-heading")?.textContent).toContain("<b>Title</b>");
    expect(row.querySelector("b")).toBeNull(); // page text is never parsed as HTML
    expect(row.querySelector(".m-chip")?.textContent).toBe("Go");
    expect(row.querySelector(".m-dashed")?.textContent).toBe("image, no alt");
    expect(row.querySelector(".m-flag")?.textContent).toBe("no alt");
    expect(row.querySelector(".m-link-text")?.textContent).toBe("Home");
    expect(row.querySelector(".m-input")?.textContent).toBe("x");
    // Nothing focusable or interactive: a screen reader in the panel is not given a fake page.
    expect(row.querySelector("a, button, input, select, textarea, [tabindex], [role], h1, h2, h3, h4, h5, h6")).toBeNull();
  });

  it("flags a button with no name", () => {
    const row = renderMirrorRow(document, mirrorPieces(["button", " ", " after"]), 0);
    expect(row.querySelector(".m-chip")?.textContent).toBe("(no name)");
    expect(row.querySelector(".m-flag")?.textContent).toBe("no name");
  });
});
