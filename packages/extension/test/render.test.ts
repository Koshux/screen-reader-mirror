// @vitest-environment happy-dom
/** SPEC-002: the panel's rows and wording, from the engine's output alone. */
import { describe, it, expect } from "vitest";
import type { Interpretation } from "screen-reader-mirror";
import type { SpokenLines } from "../src/messages";
import {
  mismatchText,
  notesFor,
  renderLines,
  renderMismatches,
  renderRows,
  renderUtterance,
  spokenSummaryText,
  summaryText,
  unrecordedText,
} from "../src/render";

const reading: Interpretation = {
  nodes: [
    { role: "heading", name: "Orders", level: 2, ref: { tag: "h2" } },
    { role: "text", name: "Three open" },
    { role: "button", name: "", ref: { tag: "button" }, flags: { unnamed: true } },
    { role: "img", name: "", ref: { tag: "img" }, flags: { missingAlt: true } },
    { role: "document", name: "Map", ref: { tag: "iframe", frame: 1 }, flags: { unreachable: true } },
    { role: "status", name: "", ref: { tag: "div" }, live: { politeness: "polite", atomic: true, relevant: ["additions", "text"] } },
    { role: "text", name: "Saved" },
  ],
  mismatches: [
    { kind: "clickable-not-button", at: 1, end: 2, ref: { tag: "div" }, signals: ["click-attribute", "cursor-pointer"] },
    { kind: "looks-like-table", at: 5, end: 7, ref: { tag: "div" }, signals: ["grid-layout"] },
    { kind: "clickable-not-button", at: 3, end: 3, ref: { tag: "div" }, signals: ["tabindex"] },
  ],
};

describe("rows (AC-2, AC-4)", () => {
  it("lists every node in order with its role, level, and name", () => {
    const rows = renderRows(document, reading);
    expect(rows.map((r) => r.id)).toEqual(["row-1", "row-2", "row-3", "row-4", "row-5", "row-6", "row-7"]);
    expect(rows[0]!.querySelector(".role")!.textContent).toBe("heading level 2");
    expect(rows[0]!.querySelector(".name")!.textContent).toBe("Orders");
    expect(rows[1]!.textContent).toBe("text Three open");
    expect(rows[2]!.querySelector(".name")).toBeNull();
  });

  it("puts flags and a live region in words", () => {
    const rows = renderRows(document, reading);
    const notes = rows.map((r) => Array.from(r.querySelectorAll(".note")).map((n) => n.textContent));
    expect(notes[2]).toEqual(["no accessible name"]);
    expect(notes[3]).toEqual(["image with no alt attribute"]);
    expect(notes[4]).toEqual(["frame cannot be read from this page"]);
    expect(notes[5]).toEqual(["live region: polite, read in full on a change"]);
    expect(
      notesFor({ role: "log", name: "", live: { politeness: "assertive", atomic: false, relevant: ["text"], busy: true } }),
    ).toEqual(["live region: assertive, only the change is read, busy"]);
  });

  it("inserts page text as text, never as markup (AC-8)", () => {
    const markup = '<img src=x onerror="alert(1)"><b>Save</b>';
    const hostile: Interpretation = {
      nodes: [{ role: "button", name: markup, ref: { tag: "button" } }],
      mismatches: [{ kind: "<i>kind</i>" as never, at: 0, end: 0, ref: { tag: "<u>tag</u>" }, signals: ["<s>sig</s>" as never] }],
    };
    const host = document.createElement("div");
    host.append(...renderRows(document, hostile), ...renderMismatches(document, hostile));
    expect(host.querySelector("img, b, i, u, s")).toBeNull();
    expect(host.querySelector(".name")!.textContent).toBe(markup);
  });
});

describe("mismatches (AC-5)", () => {
  it("marks the rows a mismatch covers", () => {
    const rows = renderRows(document, reading);
    expect(rows.map((r) => r.className === "marked")).toEqual([false, true, false, false, false, true, true]);
  });

  it("lists each one in words with a link to its rows", () => {
    const items = renderMismatches(document, reading);
    expect(items.map((li) => li.textContent)).toEqual([
      "Looks clickable, but is not a button or link: a click handler, pointer cursor. Row 2",
      "Looks like a table: grid layout. Rows 6 to 7",
      "Looks clickable, but is not a button or link: in the tab order. An empty <div>, before row 4.",
    ]);
    expect(items.map((li) => li.querySelector("a")?.getAttribute("href") ?? null)).toEqual(["#row-2", "#row-6", null]);
  });

  it("shows a kind or signal it does not know as its identifier", () => {
    const unknown = { kind: "new-kind" as never, at: 0, end: 1, ref: { tag: "p" }, signals: ["new-signal" as never] };
    expect(mismatchText(unknown)).toBe("new-kind: new-signal.");
  });
});

describe("the status line (AC-6, AC-9)", () => {
  it("counts items and mismatches and names the mode", () => {
    expect(summaryText(reading, "chrome")).toBe(
      "Read 7 items, 3 possible mismatches. Reading follows Chrome. Showing the last tab read.",
    );
    expect(summaryText({ nodes: [reading.nodes[0]!], mismatches: [reading.mismatches[0]!] }, "w3c")).toBe(
      "Read 1 item, 1 possible mismatch. Reading follows W3C specifications. Showing the last tab read.",
    );
  });
});

describe("live utterances (SPEC-010 AC-6)", () => {
  it("shows what was said as one line of text, never as markup", () => {
    const item = renderUtterance(document, ["heading", "level 1", " ", "Orders\n", "<img src=x onerror=alert(1)>"]);
    expect(item.textContent).toBe("heading level 1 Orders <img src=x onerror=alert(1)>");
    expect(item.querySelector("img")).toBeNull();
  });
});

describe("spoken lines (SPEC-009 AC-6)", () => {
  const spoken: SpokenLines = {
    lines: [
      { text: "heading level 2 Orders", parts: ["heading", "level 2", "Orders"], at: 0, end: 1 },
      { text: "Three open", parts: ["Three open"], at: 1, end: 2 },
      { text: "button <b>Go</b>", parts: ["button", "<b>Go</b>"], at: 2, end: 5 },
      { text: "Saved", parts: ["Saved"], at: 5, end: 7 },
    ],
    checkedAgainst: { screenReader: "NVDA", version: "2026.3.1", browser: "Chrome 158", date: "2026-11-30" },
    unrecorded: [],
  };

  it("lists one item per line with the engine's words, as text", () => {
    const items = renderLines(document, reading, spoken);
    expect(items.map((li) => li.id)).toEqual(["line-1", "line-2", "line-3", "line-4"]);
    expect(items.map((li) => li.textContent)).toEqual(["heading level 2 Orders", "Three open", "button <b>Go</b>", "Saved"]);
    expect(items[2]!.querySelector("b")).toBeNull(); // page text is never parsed as HTML
  });

  it("marks the lines that speak a node a mismatch covers, and links each mismatch to them", () => {
    const items = renderLines(document, reading, spoken);
    expect(items.map((li) => li.className)).toEqual(["", "marked", "", "marked"]);
    const found = renderMismatches(document, reading, spoken);
    expect(found.map((li) => li.querySelector("a")?.textContent ?? null)).toEqual(["Line 2", "Line 4", null]);
    expect(found.map((li) => li.querySelector("a")?.getAttribute("href") ?? null)).toEqual(["#line-2", "#line-4", null]);
    expect(found[2]!.textContent).toContain("In a <div> that no line speaks.");
  });

  it("says whose words they are, and names the recording", () => {
    expect(spokenSummaryText(reading, spoken)).toBe(
      "Read 4 lines, 3 possible mismatches. Words as NVDA 2026.3.1 says them in Chrome 158, one line for each press of the Down Arrow. Showing the last tab read.",
    );
  });

  it("says so when the page uses roles with no recorded words", () => {
    expect(unrecordedText(spoken)).toBe("");
    expect(unrecordedText({ ...spoken, unrecorded: ["table", "row"] })).toBe(
      "Incomplete on this page. There is no recording yet of how NVDA reads: table, row. Those parts are shown as their content, without the words it adds.",
    );
  });
});

describe("words that were not about the page (SPEC-014 AC-9)", () => {
  it("keeps them as a line of text with a tag saying what they were about", () => {
    const item = renderUtterance(document, ["button", "Pause", "<img src=x onerror=alert(1)>"], "this panel");
    expect(item.className).toBe("aside");
    expect(item.querySelector(".tag")?.textContent).toBe("this panel");
    expect(item.querySelector(".spoken")?.textContent).toBe("button Pause <img src=x onerror=alert(1)>");
    expect(item.querySelector("img, button")).toBeNull();
  });

  it("leaves a line about the page exactly as it was", () => {
    const item = renderUtterance(document, ["link", "Home"]);
    expect(item.className).toBe("");
    expect(item.querySelector(".tag")).toBeNull();
    expect(item.textContent).toBe("link Home");
  });
});
