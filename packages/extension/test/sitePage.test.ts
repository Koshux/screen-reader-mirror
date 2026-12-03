// @vitest-environment happy-dom
/**
 * SPEC-013 AC-3 to AC-8, AC-10, AC-12: the whole page in the site's look. The lines are
 * `speak()` on the recording's page (NVDA 2026.3.1, Chrome 158) and on small fragments.
 */
import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { speak, type SpokenLine } from "../../core/src/index";
import type { Look, PageLook } from "../src/messages";
import { applyLook, contrast, families, HEADINGS, parseColor, readableBackground, safe, bandText, DRAWN, notDrawn, PARTS, saidVisited, SitePage, STATUS, NARROW_FONT_CAP, type LookOptions } from "../src/sitePage";

const fixtures = join(__dirname, "..", "..", "core", "test", "fixtures");
const src = join(__dirname, "..", "src");

afterEach(() => {
  document.body.innerHTML = "";
});

function linesOf(html: string): SpokenLine[] {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  document.body.append(holder);
  const { lines } = speak(holder, { screenReader: "nvda" });
  holder.remove();
  return lines;
}

function page(narrow = false): { root: HTMLElement; site: SitePage } {
  const root = document.createElement("div");
  document.body.append(root);
  return { root, site: new SitePage(root, () => narrow) };
}

const rows = (root: HTMLElement): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(".row"));
const words = (row: HTMLElement): string => row.querySelector(".words")!.textContent ?? "";
const cell = (row: HTMLElement): HTMLElement => row.querySelector<HTMLElement>(".cell")!;
const plain = (text: Record<string, string> = {}, background = ""): Look => ({ text, background });
const OPTIONS: LookOptions = { webFonts: [], narrow: false, panelBackground: "rgb(255, 255, 255)" };

const status = (row: HTMLElement): string => row.querySelector(".status")!.textContent ?? "";
const chips = (row: HTMLElement): string[] => Array.from(row.querySelectorAll(".words .chip")).map((chip) => chip.textContent ?? "");
const names = (row: HTMLElement): string[] => Array.from(row.querySelectorAll(".words .name")).map((name) => name.textContent ?? "");

describe("the rows (AC-3, AC-4)", () => {
  it("draws every expected line of the recording's page as one faint line of text, in order, under headings", () => {
    document.body.innerHTML = readFileSync(join(fixtures, "probes", "nvda-reading.html"), "utf8");
    const { lines } = speak(document.body, { screenReader: "nvda" });
    document.body.innerHTML = "";
    const { root, site } = page();
    site.show(lines, undefined);
    expect(site.count).toBe(lines.length);
    expect(rows(root)).toHaveLength(lines.length);
    // The headings say what each part of a row is.
    expect(Array.from(root.querySelectorAll(".head > div")).map((el) => el.textContent)).toEqual([...HEADINGS]);
    expect(root.firstElementChild?.className).toBe("head");
    rows(root).forEach((row, index) => {
      expect(row.className).toBe("row predicted");
      // Said to be expected, not heard; the words are the expected ones as plain text.
      expect(status(row)).toBe(STATUS.predicted);
      expect(words(row)).toBe(lines[index]!.text);
      expect(row.querySelector(".words")!.children).toHaveLength(0);
    });
  });

  it("re-builds each line once, as real HTML, with the existing page builder", () => {
    const lines = linesOf(`<main><h1>James Lanzon</h1><p>Intro text.</p><a href="#x">Get in touch</a><button>Menu</button></main>`);
    const { root, site } = page();
    site.show(lines, undefined);
    const all = rows(root);
    expect(all.some((row) => cell(row).querySelector("h1")?.textContent?.includes("James Lanzon"))).toBe(true);
    expect(all.some((row) => cell(row).querySelector("a")?.textContent === "Get in touch")).toBe(true);
    expect(all.some((row) => cell(row).querySelector("button")?.textContent === "Menu")).toBe(true);
    // One drawing per row: the words column holds no heading, link, or button.
    expect(root.querySelector(".words :is(h1, h2, h3, a, button, input)")).toBeNull();
  });

  it("keeps NVDA's word tags in the drawing only where there is nothing else to show", () => {
    const { root, site } = page();
    site.show(
      [
        { text: "banner landmark", parts: ["banner landmark"] },
        { text: "heading level 2 Work", parts: ["heading", "level 2", "Work"] },
        { text: "button", parts: ["button", " "] },
      ],
      undefined,
    );
    const [landmark, heading, button] = rows(root);
    expect(cell(landmark!).classList.contains("only-said")).toBe(true);
    expect(cell(heading!).classList.contains("only-said")).toBe(false);
    // A button with no name has no text, but it is something to show.
    expect(cell(button!).classList.contains("only-said")).toBe(false);
    expect(cell(button!).querySelector("mark")?.textContent).toBe("no name");
  });

  it("shows markup in a line as text", () => {
    const { root, site } = page();
    const parts = [`<img src=x onerror=alert(1)>`];
    site.show([{ text: parts[0]!, parts }], undefined);
    site.heard(0, parts);
    expect(root.querySelector("img")).toBeNull();
    expect(cell(rows(root)[0]!).textContent).toContain("<img src=x");
    expect(words(rows(root)[0]!)).toContain("<img src=x");
  });
});

describe("NVDA's words as chips (AC-8)", () => {
  const said = (parts: string[]): HTMLElement => {
    const { root, site } = page();
    site.show([{ text: parts.join(" "), parts }], undefined);
    site.heard(0, parts);
    return rows(root)[0]!;
  };

  it("makes a chip of each word NVDA adds, and leaves what it read as text", () => {
    const heading = said(["main landmark", "heading", "level 1", "James Lanzon"]);
    expect(chips(heading)).toEqual(["main landmark", "heading level 1"]);
    expect(names(heading)).toEqual(["James Lanzon"]);
    const link = said(["same page", "link", "current page", "James Lanzon"]);
    expect(chips(link)).toEqual(["link", "same page", "current page"]);
    expect(names(link)).toEqual(["James Lanzon"]);
    const button = said(["button", "collapsed", "Contact menu"]);
    expect(chips(button)).toEqual(["button", "collapsed"]);
    expect(names(button)).toEqual(["Contact menu"]);
    const list = said(["list", "with 3 items", "heading", "level 3", "link", "Above Bored"]);
    expect(chips(list)).toEqual(["list", "with 3 items", "heading level 3", "link"]);
    expect(names(list)).toEqual(["Above Bored"]);
    expect(chips(said(["out of list", "heading", "level 2", "Skills"]))).toEqual(["out of list", "heading level 2"]);
  });

  it("covers fields, toggles, images, and plain text", () => {
    const field = said(["Email", "edit", "required", "me@example.com"]);
    expect(chips(field)).toEqual(["edit", "required"]);
    expect(names(field)).toEqual(["Email", "me@example.com"]);
    expect(chips(said(["check box", "not checked", "Remember me"]))).toEqual(["check box", "not checked"]);
    expect(chips(said(["graphic", "Logo"]))).toEqual(["graphic"]);
    const text = said(["Just some text."]);
    expect(chips(text)).toEqual([]);
    expect(names(text)).toEqual(["Just some text."]);
  });

  it("flags a control NVDA announced with no name", () => {
    const row = said(["button", " "]);
    expect(chips(row)).toEqual(["button"]);
    expect(row.querySelector(".words mark")?.textContent).toBe("no name");
  });

  it("loses none of NVDA's words", () => {
    document.body.innerHTML = readFileSync(join(fixtures, "probes", "nvda-reading.html"), "utf8");
    const { lines } = speak(document.body, { screenReader: "nvda" });
    document.body.innerHTML = "";
    const { root, site } = page();
    site.show(lines, undefined);
    lines.forEach((line, index) => {
      site.heard(index, line.parts);
      const shown = words(rows(root)[index]!).replace(/\s+/g, " ");
      for (const part of line.parts) {
        const word = part.replace(/\s+/g, " ").trim();
        // "level 2" is shown inside the chip "heading level 2".
        if (word !== "") expect(shown, `${line.text}: ${word}`).toContain(word);
      }
    });
  });
});

describe("the look (AC-5, AC-6, AC-7)", () => {
  it("sets the listed text properties and the background on the cell", () => {
    const { root, site } = page();
    const look: PageLook = {
      lines: [plain({ color: "rgb(200, 0, 0)", "font-size": "28px", "font-weight": "700", "font-family": "Georgia, serif", cursor: "pointer" }, "rgb(250, 240, 230)")],
      webFonts: [],
    };
    site.show([{ text: "heading level 1 Title", parts: ["heading", "level 1", "Title"] }], look);
    const style = cell(rows(root)[0]!).style;
    expect(style.getPropertyValue("color")).toBe("rgb(200, 0, 0)");
    expect(style.getPropertyValue("font-size")).toBe("28px");
    expect(style.getPropertyValue("font-weight")).toBe("700");
    expect(style.getPropertyValue("font-family")).toBe("Georgia, serif, system-ui, sans-serif");
    expect(style.getPropertyValue("background-color")).toBe("rgb(250, 240, 230)");
    // A property that is not on the list is never set.
    expect(style.getPropertyValue("cursor")).toBe("");
  });

  it("drops a value that could load or carry something else", () => {
    for (const bad of ["url(https://example.com/a.png)", "URL (x)", "red; background: url(x)", "expression(alert(1))", "red } body { color: blue", "@import 'x'", "a\\62 c"]) {
      expect(safe(bad), bad).toBe("");
    }
    expect(safe("rgb(1, 2, 3)")).toBe("rgb(1, 2, 3)");
    expect(safe(' "Segoe UI", Arial ')).toBe('"Segoe UI", Arial');
    expect(safe(undefined)).toBe("");
    const target = document.createElement("div");
    applyLook(target, plain({ color: "red; background: url(https://example.com/x)" }, "url(https://example.com/y)"), OPTIONS);
    expect(target.getAttribute("style") ?? "").not.toContain("example.com");
  });

  it("puts the box on the link or control inside the cell", () => {
    const { root, site } = page();
    const look: PageLook = {
      lines: [
        {
          text: { color: "rgb(255, 255, 255)" },
          background: "rgb(250, 250, 250)",
          box: { "background-color": "rgb(0, 80, 160)", "border-top-width": "2px", "border-top-style": "solid", "border-top-color": "rgb(0, 40, 80)", "border-radius": "8px", "padding-left": "12px" },
        },
      ],
      webFonts: [],
    };
    site.show([{ text: "link Get in touch", parts: ["link", "Get in touch"] }], look);
    const link = cell(rows(root)[0]!).querySelector("a")!;
    expect(link.classList.contains("boxed")).toBe(true);
    expect(link.style.getPropertyValue("background-color")).toBe("rgb(0, 80, 160)");
    expect(link.style.getPropertyValue("border-width")).toBe("2px");
    expect(link.style.getPropertyValue("border-style")).toBe("solid");
    expect(link.style.getPropertyValue("border-radius")).toBe("8px");
    expect(link.style.getPropertyValue("padding-left")).toBe("12px");
  });

  it("does not judge text in a filled box against the colour behind the box", () => {
    // Dark text on a green button, on a dark page: readable on the button, so the page's dark
    // background stays.
    const filled = document.createElement("div");
    filled.innerHTML = `<p><a href="#">Get in touch</a></p>`;
    applyLook(filled, { text: { color: "rgb(9, 9, 11)" }, background: "rgb(10, 10, 10)", box: { "background-color": "rgb(0, 220, 130)" } }, OPTIONS);
    expect(filled.style.getPropertyValue("background-color")).toBe("rgb(10, 10, 10)");
    // An outlined box has no fill: the text is on the page, and is judged against it.
    const outlined = document.createElement("div");
    outlined.innerHTML = `<p><button>Menu</button></p>`;
    applyLook(outlined, { text: { color: "rgb(9, 9, 11)" }, background: "rgb(10, 10, 10)", box: { "background-color": "rgba(0, 0, 0, 0)", "border-top-width": "1px" } }, OPTIONS);
    expect(outlined.style.getPropertyValue("background-color")).toBe("rgb(255, 255, 255)");
  });

  it("replaces a background the text cannot be read on", () => {
    // White text whose image was not copied: on the page's white, it would vanish.
    expect(readableBackground("rgb(255, 255, 255)", "rgb(250, 250, 250)", "rgb(255, 255, 255)")).toBe("rgb(0, 0, 0)");
    expect(readableBackground("rgb(255, 255, 255)", "", "rgb(255, 255, 255)")).toBe("rgb(0, 0, 0)");
    expect(readableBackground("rgb(20, 20, 20)", "", "rgb(30, 30, 30)")).toBe("rgb(255, 255, 255)");
    // Readable pairs are left alone, however faint.
    expect(readableBackground("rgb(120, 120, 120)", "rgb(255, 255, 255)", "rgb(255, 255, 255)")).toBe("rgb(255, 255, 255)");
    expect(readableBackground("rgb(0, 0, 0)", "", "rgb(255, 255, 255)")).toBe("");
    // A notation this does not parse is left as it is.
    expect(readableBackground("oklch(0.9 0.1 100)", "rgb(255, 255, 255)", "rgb(255, 255, 255)")).toBe("rgb(255, 255, 255)");
    expect(parseColor("rgba(1, 2, 3, 0.5)")).toEqual([1, 2, 3]);
    expect(parseColor("rgb(1 2 3 / 50%)")).toEqual([1, 2, 3]);
    expect(parseColor("blue")).toBeNull();
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
  });

  it("leaves out fonts the page loaded itself, and names them once", () => {
    const { root, site } = page();
    const text = { "font-family": '"Inter", "Segoe UI", sans-serif' };
    site.show(
      [
        { text: "one", parts: ["one"] },
        { text: "two", parts: ["two"] },
        { text: "three", parts: ["three"] },
      ],
      { lines: [plain(text), plain(text), plain({ "font-family": "Arial, sans-serif" })], webFonts: ["Inter"] },
    );
    expect(site.missingFonts).toEqual(["Inter"]);
    expect(cell(rows(root)[0]!).style.getPropertyValue("font-family")).toBe('"Segoe UI", sans-serif, system-ui, sans-serif');
    expect(cell(rows(root)[2]!).style.getPropertyValue("font-family")).toBe("Arial, sans-serif, system-ui, sans-serif");
    expect(families(`"Inter", 'Open Sans', serif`)).toEqual(["Inter", "Open Sans", "serif"]);
  });

  it("caps very large type in the narrow side panel only", () => {
    const look: PageLook = { lines: [plain({ "font-size": "72px" })], webFonts: [] };
    const line = [{ text: "heading level 1 Big", parts: ["heading", "level 1", "Big"] }];
    const narrow = page(true);
    narrow.site.show(line, look);
    expect(cell(rows(narrow.root)[0]!).style.getPropertyValue("font-size")).toBe(`${NARROW_FONT_CAP}px`);
    const wide = page(false);
    wide.site.show(line, look);
    expect(cell(rows(wide.root)[0]!).style.getPropertyValue("font-size")).toBe("72px");
  });
});

describe("following NVDA (AC-8, AC-10)", () => {
  const lines = [
    { text: "banner landmark link Home", parts: ["banner landmark", "link", "Home"] },
    { text: "heading level 1 Title", parts: ["heading", "level 1", "Title"] },
    { text: "Some text here", parts: ["Some text here"] },
  ];

  it("opens a heard row, says it was heard, and marks it as where NVDA is", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    const row = site.heard(1, ["heading", "level 1", "Title"]);
    expect(row).toBe(rows(root)[1]);
    expect(row!.className).toBe("row heard current");
    expect(status(row!)).toBe(`${STATUS.here}${STATUS.heard}`);
    expect(chips(row!)).toEqual(["heading level 1"]);
    // One row is where NVDA is; a row heard before stays open and says only that it was heard.
    site.heard(2, ["Some text here"]);
    expect(rows(root).map((r) => r.className)).toEqual(["row predicted", "row heard", "row heard current"]);
    expect(status(rows(root)[1]!)).toBe(STATUS.heard);
    expect(root.querySelectorAll(".here")).toHaveLength(1);
    expect(site.heard(9, ["x"])).toBeNull();
  });

  it("says when NVDA's words differ, shows NVDA's, and keeps the expected ones under them", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(0, ["banner landmark", "visited", "link", "House"], "banner landmark link Home");
    const row = rows(root)[0]!;
    expect(row.className).toBe("row heard differs current");
    expect(status(row)).toBe(`${STATUS.here}${STATUS.differs}`);
    expect(chips(row)).toEqual(["banner landmark", "link", "visited"]);
    expect(names(row)).toEqual(["House"]);
    expect(row.querySelector(".verdict")?.textContent).toBe(PARTS.differs);
    expect(row.querySelector(".verdict")?.className).toBe("verdict differs");
    expect(row.querySelector(".expected-words")?.textContent).toBe("banner landmark link Home");
    // NVDA said "visited" here: the note that it is not compared comes before the drawing.
    expect(row.querySelector(".expected-words")?.nextElementSibling?.className).toBe("context visited");
    expect(row.querySelector(".context.visited")?.nextElementSibling?.className).toBe("drawn");
    // The drawing stays the page's own: the expected line, in its look.
    expect(cell(row).querySelector("a")?.textContent).toBe("Home");
  });

  it("adds speech that matches no row after the current one, said to be not on the page", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(0, lines[0]!.parts);
    const added = site.unexpected(["Inbox", "3 unread"]);
    expect(rows(root).indexOf(added)).toBe(1);
    expect(added.className).toBe("row unexpected current");
    expect(status(added)).toBe(`${STATUS.here}${STATUS.unexpected}`);
    expect(names(added)).toEqual(["Inbox 3 unread"]);
    // Nothing on the page to take a look from: no drawing.
    expect(cell(added).textContent).toBe("");
    expect(rows(root)[0]!.className).toBe("row heard");
    // The next one goes after it, and a matched line takes the mark back.
    const more = site.unexpected(["More"]);
    expect(rows(root).indexOf(more)).toBe(2);
    site.heard(1, lines[1]!.parts);
    expect(root.querySelectorAll(".current")).toHaveLength(1);
    expect(root.querySelectorAll(".here")).toHaveLength(1);
    expect(site.count).toBe(3);
  });

  it("puts unmatched speech first, under the headings, when nothing has been heard yet", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    const first = site.unexpected(["Chrome"]);
    expect(rows(root).indexOf(first)).toBe(0);
    expect(root.firstElementChild?.className).toBe("head");
    expect(first.parentElement).toBe(root);
  });

  it("closes every row again and removes the added ones on reset; replaces all on a new read", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(1, lines[1]!.parts, "something else");
    site.unexpected(["Other"]);
    site.reset();
    expect(rows(root).map((r) => r.className)).toEqual(["row predicted", "row predicted", "row predicted"]);
    expect(status(rows(root)[1]!)).toBe(STATUS.predicted);
    expect(words(rows(root)[1]!)).toBe("heading level 1 Title");
    expect(root.querySelector(".differs, .here, .chip")).toBeNull();
    site.show(lines.slice(0, 1), undefined);
    expect(rows(root)).toHaveLength(1);
    expect(root.querySelectorAll(".head")).toHaveLength(1);
    site.clear();
    expect(rows(root)).toHaveLength(0);
    expect(site.count).toBe(0);
  });
});

describe("the HTML of what NVDA said, under its words", () => {
  const lines = [
    { text: "banner landmark link Home", parts: ["banner landmark", "link", "Home"] },
    { text: "heading level 1 Title", parts: ["heading", "level 1", "Title"] },
    { text: "Some text here", parts: ["Some text here"] },
  ];
  const drawn = (row: HTMLElement): HTMLElement => row.querySelector<HTMLElement>(".drawn")!;

  it("re-builds what NVDA said as HTML in every heard row, always shown", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    // A line not heard yet has no drawing.
    expect(root.querySelector(".drawn")).toBeNull();
    const row = site.heard(1, lines[1]!.parts)!;
    expect(drawn(row).hidden).toBe(false);
    // A real heading, with NVDA's words for it beside it. One drawing, labelled as a drawing.
    expect(drawn(row).querySelector("h1")?.textContent).toContain("Title");
    expect(drawn(row).querySelector("h1 .said")?.textContent).toBe("heading 1");
    expect(drawn(row).querySelectorAll(".page-html")).toHaveLength(1);
    expect(drawn(row).querySelector(".label")?.textContent).toBe(DRAWN.said);
    // Said again: still one drawing.
    site.heard(1, lines[1]!.parts);
    expect(row.querySelectorAll(".drawn")).toHaveLength(1);
  });

  it("draws both, labelled, when NVDA's words differ from the expected ones", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(0, ["link", "House"], "banner landmark link Home")!;
    const parts = Array.from(drawn(row).querySelectorAll<HTMLElement>(".page-html"));
    expect(parts.map((part) => part.querySelector(".label")?.textContent)).toEqual([DRAWN.said, DRAWN.expected]);
    // What NVDA said: a link, and no landmark. What was expected: the landmark and the link.
    expect(parts[0]!.querySelector("a")?.textContent).toBe("House");
    expect(parts[0]!.querySelector("header")).toBeNull();
    expect(parts[1]!.querySelector("header")).not.toBeNull();
    expect(parts[1]!.querySelector("a")?.textContent).toBe("Home");
  });

  it("draws speech that is not on the page too", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.unexpected(["button", "Send"]);
    expect(drawn(row).querySelector("button")?.textContent).toBe("Send");
    expect(drawn(row).querySelectorAll(".page-html")).toHaveLength(1);
  });

  it("has nothing to press: no control of its own that NVDA could announce (AC-11)", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(0, lines[0]!.parts);
    site.heard(1, lines[1]!.parts, "x");
    site.unexpected(["link", "Elsewhere"]);
    // Every button and link in the view is part of a drawing, never a control of the view.
    for (const el of Array.from(root.querySelectorAll("button, a, input, select, textarea"))) {
      expect(el.closest(".drawn, .cell"), el.outerHTML).not.toBeNull();
    }
    expect(root.querySelector("[aria-expanded], [tabindex]")).toBeNull();
  });

  it("removes the drawings when the rows are closed again", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(1, lines[1]!.parts);
    site.unexpected(["Other"]);
    site.reset();
    expect(root.querySelector(".drawn")).toBeNull();
  });
});

describe("nothing is loaded (AC-12)", () => {
  it("has no code that fetches a font, an image, or anything else", () => {
    for (const file of ["sitePage.ts", "look.ts"]) {
      const code = readFileSync(join(src, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      for (const forbidden of ["fetch(", "FontFace", "XMLHttpRequest", "new Image", "createElement(\"img\")", "@font-face", "innerHTML"]) {
        expect(code, `${file}: ${forbidden}`).not.toContain(forbidden);
      }
    }
  });
});

describe("what NVDA said that was not about the page (SPEC-014 AC-8, AC-10, AC-11, AC-12)", () => {
  const lines = [
    { text: "heading level 1 Welcome", parts: ["heading", "level 1", "Welcome"] },
    { text: "link Products", parts: ["link", "Products"] },
    { text: "link Contact", parts: ["link", "Contact"] },
  ];
  const band = (root: HTMLElement): HTMLElement => root.querySelector<HTMLElement>(".head .band")!;
  const picture = (root: HTMLElement): string[] => rows(root).map((row) => `${row.className}|${row.querySelector(".status")!.textContent}|${words(row)}`);

  it("has an empty, hidden band until something is said that is not the page's", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    expect(band(root).hidden).toBe(true);
    expect(band(root).textContent).toBe("");
    // The headings are still the three columns.
    expect(Array.from(root.querySelectorAll(".head > div")).map((el) => el.textContent)).toEqual([...HEADINGS]);
  });

  it("counts them in the band with the last one, as text, and adds no row", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(1, lines[1]!.parts);
    const before = picture(root);
    site.elsewhere(["button", "Pause"], "this panel");
    site.elsewhere(["Document1", "<img src=x>"], "elsewhere");
    expect(band(root).hidden).toBe(false);
    expect(band(root).textContent).toBe(bandText(2, "elsewhere", "Document1 <img src=x>"));
    expect(band(root).textContent).toBe('Not about your page: 2. Last: elsewhere, "Document1 <img src=x>". All of them are in "Words only".');
    expect(band(root).querySelector("img")).toBeNull();
    // The rows, their status, their words, and the current row are untouched.
    expect(picture(root)).toEqual(before);
    expect(root.querySelectorAll(".row.unexpected")).toHaveLength(0);
    expect(root.querySelectorAll(".row.current")).toHaveLength(1);
  });

  it("changes only the current row's mark while NVDA is away, and puts it back", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(1, lines[1]!.parts)!;
    expect(row.querySelector(".here")?.textContent).toBe(STATUS.here);
    site.away(true);
    expect(row.querySelector(".here")?.textContent).toBe(STATUS.was);
    expect(STATUS.was).toBe("NVDA was here");
    expect(row.classList.contains("current")).toBe(true);
    expect(row.classList.contains("away")).toBe(true);
    site.away(false);
    expect(row.querySelector(".here")?.textContent).toBe(STATUS.here);
    expect(row.classList.contains("away")).toBe(false);
  });

  it("is here again as soon as NVDA reads a line of the page", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    const first = site.heard(1, lines[1]!.parts)!;
    site.away(true);
    const next = site.heard(2, lines[2]!.parts)!;
    expect(first.classList.contains("away")).toBe(false);
    expect(first.querySelector(".here")).toBeNull();
    expect(next.querySelector(".here")?.textContent).toBe(STATUS.here);
    expect(root.querySelectorAll(".away")).toHaveLength(0);
  });

  it("does nothing when no row is current, or before a page is shown", () => {
    const { root, site } = page();
    site.away(true);
    site.elsewhere(["x"], "elsewhere");
    expect(root.childElementCount).toBe(0);
    site.show(lines, undefined);
    site.away(true);
    expect(root.querySelector(".here")).toBeNull();
  });

  it("empties the band on Clear, and starts the count again", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.elsewhere(["a"], "this panel");
    site.reset();
    expect(band(root).hidden).toBe(true);
    expect(band(root).textContent).toBe("");
    site.elsewhere(["b"], "this panel");
    expect(band(root).textContent).toBe(bandText(1, "this panel", "b"));
  });

  it("makes nothing that announces itself or takes the focus", () => {
    const { root, site } = page();
    site.show(lines, undefined);
    site.heard(0, lines[0]!.parts);
    site.elsewhere(["a"], "this panel");
    site.away(true);
    expect(root.querySelector("[aria-live], [role=status], [role=alert], [role=log], [tabindex]")).toBeNull();
  });
});

describe("the three parts of a heard row, each labelled (operator, 2026-12-03)", () => {
  const lines = [
    { text: "out of list menu button collapsed subMenu Open Navigation Menu", parts: ["out of list", "menu button", "collapsed", "subMenu", "Open Navigation Menu"] },
    { text: "button collapsed How do you know?", parts: ["button", "collapsed", "How do you know?"] },
  ];
  const labels = (row: HTMLElement): string[] => Array.from(row.querySelectorAll(".words > .part, .words .drawn .label")).map((el) => el.firstChild?.textContent ?? "");

  it("writes out the expected words under their own label even when NVDA said the same", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(0, lines[0]!.parts)!;
    // Said, expected, drawn: in that order, each named.
    expect(labels(row)).toEqual([PARTS.said, PARTS.expected, DRAWN.said]);
    expect(row.querySelector(".said-words .chip")?.textContent).toBe("out of list");
    expect(row.querySelector(".verdict")?.textContent).toBe(PARTS.same);
    expect(row.querySelector(".verdict")?.className).toBe("verdict same");
    expect(row.querySelector(".expected-words")?.textContent).toBe(lines[0]!.text);
    // The drawing is named as a drawing of NVDA's words, so it is not taken for the expectation.
    expect(DRAWN.said).toBe("NVDA's words drawn as HTML");
    expect(row.querySelectorAll(".drawn .page-html")).toHaveLength(1);
  });

  it("says which of NVDA's words the drawing has no shape for", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(0, lines[0]!.parts)!;
    expect(row.querySelector(".not-drawn")?.textContent).toBe(`${PARTS.notDrawn}: out of list`);
    expect(notDrawn([{ kind: "exit", label: "list" }, { kind: "text", text: "x" }, { kind: "exit", label: "table" }])).toEqual(["out of list", "out of table"]);
    // Nothing is said about it when everything was drawn.
    expect(site.heard(1, lines[1]!.parts)!.querySelector(".not-drawn")).toBeNull();
  });

  it("names both drawings when the words differ, and gives the expected words in full", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(1, ["clickable", "button", "collapsed", "How do you know?"], lines[1]!.text)!;
    expect(labels(row)).toEqual([PARTS.said, PARTS.expected, DRAWN.said, DRAWN.expected]);
    expect(row.querySelector(".verdict")?.textContent).toBe(PARTS.differs);
    expect(row.querySelector(".expected-words")?.textContent).toBe(lines[1]!.text);
  });

  it("gives speech that is no line of the page no expected part", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.unexpected(["button", "Send"]);
    expect(labels(row)).toEqual([PARTS.said, DRAWN.said]);
    expect(row.querySelector(".expected-words, .verdict")).toBeNull();
  });

  it("starts each part afresh when the row is said again", () => {
    const { site } = page();
    site.show(lines, undefined);
    site.heard(1, ["clickable", "button", "collapsed", "How do you know?"], lines[1]!.text);
    const row = site.heard(1, lines[1]!.parts)!;
    expect(labels(row)).toEqual([PARTS.said, PARTS.expected, DRAWN.said]);
    expect(row.querySelectorAll(".said-words, .expected-words, .drawn")).toHaveLength(3);
  });
});

describe("a row heard with a container announced on another line, and the note on visited (operator, 2026-12-03)", () => {
  const lines = [
    { text: "navigation landmark same page link current page ABSystem", parts: ["navigation landmark", "same page", "link", "current page", "ABSystem"] },
    { text: "menu button collapsed subMenu JL", parts: ["menu button", "collapsed", "subMenu", "JL"] },
  ];

  it("counts as heard, says the words are the same apart from the container, and names it", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(0, ["link", "visited", "same page", "current page", "ABSystem"], undefined, { missing: ["navigation landmark"], added: [] })!;
    expect(row.className).toBe("row heard current");
    expect(row.querySelector(".status .state")?.textContent).toBe(STATUS.heard);
    expect(row.querySelector(".verdict")?.textContent).toBe(PARTS.sameApart);
    expect(row.querySelector(".verdict")?.className).toBe("verdict same");
    const note = row.querySelector(".context:not(.visited)")!;
    expect(note.children[0]!.textContent).toBe("Expected here and not said: navigation landmark.");
    expect(note.querySelector(".why")?.textContent).toBe(PARTS.why);
    expect(PARTS.why).toContain("Moving up the page");
    // One drawing: there is no mismatch to draw a second time.
    expect(row.querySelectorAll(".drawn .page-html")).toHaveLength(1);
  });

  it("names an announcement NVDA made here that was expected on another line", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(1, ["navigation landmark", "menu button", "collapsed", "subMenu", "JL"], undefined, { missing: [], added: ["navigation landmark"] })!;
    const note = row.querySelector(".context")!;
    expect(note.children).toHaveLength(2);
    expect(note.children[0]!.textContent).toBe("Said here and not expected: navigation landmark.");
  });

  it("says that visited is not compared, wherever NVDA said it", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(0, ["navigation landmark", "link", "visited", "same page", "current page", "ABSystem"])!;
    expect(row.querySelector(".verdict")?.textContent).toBe(PARTS.same);
    expect(row.querySelector(".context.visited")?.textContent).toBe(PARTS.visited);
    expect(PARTS.visited).toContain("a link you have opened before");
    // Not said: no note.
    expect(site.heard(1, lines[1]!.parts)!.querySelector(".context")).toBeNull();
    expect(saidVisited(["link", "visited", "Home"])).toBe(true);
    expect(saidVisited(["visited link", "Home"])).toBe(true);
    expect(saidVisited(["link", "Revisited"])).toBe(false);
  });

  it("keeps a real difference a difference, even when a container differs too", () => {
    const { site } = page();
    site.show(lines, undefined);
    const row = site.heard(1, ["menu button", "expanded", "subMenu", "JL"], lines[1]!.text)!;
    expect(row.className).toBe("row heard differs current");
    expect(row.querySelector(".verdict")?.textContent).toBe(PARTS.differs);
    expect(row.querySelector(".context")).toBeNull();
  });
});
