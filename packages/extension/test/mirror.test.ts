// @vitest-environment happy-dom
/**
 * SPEC-011: the mirror drawing of live speech. The inputs are what NVDA really said: lines of the
 * recording in core's fixtures (NVDA 2026.3.1, Chrome 158) and lines from the operator's logs.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mirrorPieces, type Piece } from "../src/mirror";
import { MirrorPage } from "../src/mirrorPage";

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
    expect(mirrorPieces(recorded("Jig image link"))).toEqual([{ kind: "link", text: "Jig image link", states: ["same page"], graphic: true }]);
    expect(mirrorPieces(recorded("Unlabelled graphic"))).toEqual([
      { kind: "image", text: "", missing: true, hint: "To get missing image descriptions, open the context menu." },
      text("Mike text after an image with no alt."),
    ]);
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

});

/** A page built from the given utterances, in a fresh container. */
function build(utterances: string[][]): HTMLElement {
  const root = document.createElement("div");
  const page = new MirrorPage(root);
  for (const parts of utterances) page.add(mirrorPieces(parts));
  return root;
}

describe("the re-built page is real HTML (AC-5, AC-6)", () => {
  it("makes real headings, links, lists, buttons, and fields from what NVDA said", () => {
    const root = build([
      ["banner landmark", "visited", "same page", "link", "current page", "James Lanzon"],
      ["main landmark", "heading", "level 1", "James Lanzon"],
      ["UX Architect"],
      ["heading", "level 2", "Selected work"],
      ["list", "with 2 items", "heading", "level 3", "link", "Above Bored"],
      ["President"],
      ["• Second item"],
      ["out of list", "heading", "level 2", "Contact"],
      ["Apple edit", "edit", "required", "typed"],
      ["check box", "checked", "Iris"],
      ["Kiwi select", "combo box", "collapsed", "Kiwi green"],
      ["button", "unavailable", "Send"],
      ["separator"],
    ]);
    expect(root.querySelector("header.landmark a")?.textContent).toBe("James Lanzon");
    expect(root.querySelector("main.landmark > h1")?.firstChild?.textContent).toBe("James Lanzon");
    expect(root.querySelector("main > p")?.textContent).toBe("UX Architect");
    expect(Array.from(root.querySelectorAll("main > h2")).map((h) => h.firstChild?.textContent)).toEqual(["Selected work", "Contact"]);
    // The list is a real list: three utterances inside it are its three items, and it ended.
    const items = Array.from(root.querySelectorAll("main > ul > li"));
    expect(items).toHaveLength(3);
    expect(items[0]!.querySelector("h3 > a")?.textContent).toBe("Above Bored");
    expect(items[2]!.textContent).toBe("• Second item");
    expect(root.querySelector("main > ul")?.previousElementSibling?.textContent).toBe("list, with 2 items");
    expect((root.querySelector("label > input[type=text]") as HTMLInputElement).value).toBe("typed");
    expect(root.querySelector("label")?.firstChild?.textContent).toBe("Apple edit");
    expect((root.querySelector("input[type=checkbox]") as HTMLInputElement).checked).toBe(true);
    expect(root.querySelector("select > option")?.textContent).toBe("Kiwi green");
    expect((root.querySelector("button") as HTMLButtonElement).disabled).toBe(true);
    expect(root.querySelector("hr")).not.toBeNull();
    // NVDA's own words stay beside each thing.
    expect(root.querySelector("header a + .said")?.textContent).toBe("link, visited, same page, current page");
    expect(root.querySelector("h1 > .said")?.textContent).toBe("heading 1");
  });

  it("nests what NVDA nests, and ends each container where NVDA says it left", () => {
    const root = build([
      ["list", "with 2 items", "• Outer"],
      ["list", "with 1 items", "◦ Inner"],
      ["out of list", "• Last"],
      ["out of list", "Foxtrot", "region", "Inside"],
      ["out of region", "grouping", "Choices"],
      ["radio button", "not checked", "One"],
      ["out of grouping", "After"],
      ["out of list", "out of edit", "Still after"], // exits of things that are not open change nothing
    ]);
    expect(root.querySelector(":scope > ul > li > ul > li")?.textContent).toBe("◦ Inner");
    expect(Array.from(root.querySelectorAll(":scope > ul > li")).map((li) => li.firstChild?.textContent)).toEqual(["• Outer", "• Last"]);
    expect(root.querySelector(":scope > section > p")?.textContent).toBe("Inside");
    expect(root.querySelector(":scope > fieldset > legend")?.textContent).toBe("grouping");
    expect(root.querySelector(":scope > fieldset input[type=radio]")).not.toBeNull();
    expect(Array.from(root.querySelectorAll(":scope > p")).map((p) => p.textContent)).toEqual(["After", "Still after"]);
  });

  it("flags a button with no name, a link with no text, and an image with no alt", () => {
    const root = build([["button", " ", " after"], ["link"], ["Unlabelled graphic", "To get missing image descriptions, open the context menu."]]);
    expect(Array.from(root.querySelectorAll("mark")).map((m) => m.textContent)).toEqual(["no name", "no text", "no alt"]);
    expect(root.querySelector("button")?.textContent).toBe("");
    expect(root.querySelector(".image.missing")).not.toBeNull();
  });

  it("sets page text as text, never as markup", () => {
    const root = build([["heading", "level 2", "<img src=x onerror=alert(1)>"], ["link", "<b>bold</b>"], ["<script>alert(1)</script>"]]);
    expect(root.querySelector("img, b, script")).toBeNull();
    expect(root.querySelector("h2")?.firstChild?.textContent).toBe("<img src=x onerror=alert(1)>");
  });

  it("never loses a word: every word of the page in the recording is in the re-built page", () => {
    const root = build(recording.lines.map((line) => line.parts));
    const values = Array.from(root.querySelectorAll("input, textarea")).map((el) => (el as HTMLInputElement).value);
    const all = (root.textContent ?? "") + " " + values.join(" ");
    for (const line of recording.lines) {
      for (const part of line.parts) {
        const word = part.replace(/\s+/g, " ").trim();
        // NVDA's own words are shown re-worded in places; the page's words must all be there.
        if (word === "" || /^(out of |with \d|level \d|To get missing|Unlabelled graphic$)/.test(word)) continue;
        if (["heading", "link", "list", "edit", "graphic", "figure", "caption", "grouping", "region", "separator", "clickable", "checked", "not checked"].includes(word)) continue;
        expect(all, JSON.stringify(line.parts)).toContain(word.replace(/ landmark$/, ""));
      }
    }
    expect(root.querySelectorAll("h1, h2, h3, h4").length).toBeGreaterThan(5);
    expect(root.querySelectorAll("ul").length).toBeGreaterThan(3);
  });

  it("starts again when cleared", () => {
    const root = document.createElement("div");
    const page = new MirrorPage(root);
    page.add(mirrorPieces(["list", "with 1 items", "• One"]));
    page.clear();
    expect(root.childElementCount).toBe(0);
    expect(page.count).toBe(0);
    page.add(mirrorPieces(["Plain"]));
    expect(root.querySelector(":scope > p")?.textContent).toBe("Plain"); // not inside the old list
  });
});

describe("words that were not about the page, in the re-built page (SPEC-014 AC-9)", () => {
  it("adds them in place as words only: no heading, link, or control is drawn", () => {
    const root = document.createElement("div");
    const page = new MirrorPage(root);
    page.add(mirrorPieces(["heading", "level 1", "Welcome"]));
    const line = page.aside(["button", "Pause", "<b>x</b>"], "this panel");
    page.aside(["heading", "level 2", "Inbox"], "elsewhere");
    page.add(mirrorPieces(["link", "Contact"]));
    expect(Array.from(root.children).map((el) => `${el.tagName}.${el.className}`)).toEqual(["H1.", "P.aside", "P.aside", "P."]);
    expect(line.querySelector(".tag")?.textContent).toBe("this panel");
    expect(line.textContent).toBe("this panel button Pause <b>x</b>");
    expect(root.querySelectorAll("button, h2, b")).toHaveLength(0);
    expect(root.querySelectorAll("h1, a")).toHaveLength(2);
    expect(page.count).toBe(4);
  });

  it("goes into the list being read as an item, and does not close the list", () => {
    const root = document.createElement("div");
    const page = new MirrorPage(root);
    page.add(mirrorPieces(["list", "with 2 items", "bullet", "One"]));
    const line = page.aside(["button", "Clear"], "this panel");
    page.add(mirrorPieces(["bullet", "Two"]));
    expect(line.tagName).toBe("LI");
    const list = root.querySelector("ul")!;
    expect(Array.from(list.children).map((el) => el.className)).toEqual(["", "aside", ""]);
  });
});
