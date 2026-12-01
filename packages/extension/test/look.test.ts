// @vitest-environment happy-dom
/**
 * SPEC-013 AC-1, AC-2: the look of each spoken line's element, read in the tab. Styles are set
 * inline here, which the test DOM computes as a browser does.
 */
import { describe, it, expect, afterEach } from "vitest";
import { speak } from "../../core/src/index";
import { isTransparent, linesLook, lookOf } from "../src/look";
import { BOX_PROPERTIES, TEXT_PROPERTIES } from "../src/messages";

afterEach(() => {
  document.body.innerHTML = "";
  document.body.removeAttribute("style");
});

/** Read the body as extract.ts does: the lines, and the look of each. */
function read(html: string) {
  document.body.innerHTML = html;
  const sources: Array<readonly Node[]> = [];
  const { lines } = speak(document.body, { screenReader: "nvda", onNode: (index, nodes) => (sources[index] = nodes) });
  return { lines, look: linesLook(lines, sources, document) };
}

describe("lookOf (AC-1)", () => {
  it("reads the text style of the element", () => {
    document.body.innerHTML = `<h1 id="h" style="color: rgb(10, 20, 30); font-family: Inter, Arial, sans-serif; font-size: 40px; font-weight: 700; letter-spacing: 1px">Title</h1>`;
    const look = lookOf(document.getElementById("h")!);
    expect(look.text["color"]).toBe("rgb(10, 20, 30)");
    expect(look.text["font-family"]).toContain("Inter");
    expect(look.text["font-size"]).toBe("40px");
    expect(look.text["font-weight"]).toBe("700");
    expect(look.box).toBeUndefined();
  });

  it("reads only the listed properties", () => {
    document.body.innerHTML = `<p id="p" style="color: red; background-image: url(https://example.com/x.png); cursor: pointer; content: 'x'">Text</p>`;
    const look = lookOf(document.getElementById("p")!);
    for (const property of Object.keys(look.text)) expect(TEXT_PROPERTIES as readonly string[]).toContain(property);
    expect(JSON.stringify(look)).not.toContain("example.com");
    expect(JSON.stringify(look)).not.toContain("pointer");
  });

  it("finds the background behind the element, from the nearest ancestor that has one", () => {
    document.body.innerHTML = `<section style="background-color: rgb(1, 2, 3)"><div><p id="p">Text</p></div></section><p id="bare">Bare</p>`;
    expect(lookOf(document.getElementById("p")!).background).toBe("rgb(1, 2, 3)");
    expect(lookOf(document.getElementById("bare")!).background).toBe("");
  });

  it("takes a box for a link or button with a background or border of its own, and none for a plain link", () => {
    document.body.innerHTML = `
      <div style="background-color: rgb(250, 250, 250)">
        <a id="cta" href="#x" style="background-color: rgb(0, 80, 160); color: rgb(255, 255, 255); border-radius: 8px; padding: 4px 12px">Get in touch</a>
        <a id="plain" href="#y">Plain</a>
        <button id="ghost" style="background-color: transparent; border: 2px solid rgb(9, 9, 9)">Menu</button>
        <p id="para" style="background-color: rgb(5, 5, 5)">Not a control</p>
      </div>`;
    const cta = lookOf(document.getElementById("cta")!);
    expect(cta.box?.["background-color"]).toBe("rgb(0, 80, 160)");
    expect(cta.box?.["padding-left"]).toBe("12px");
    for (const property of Object.keys(cta.box ?? {})) expect(BOX_PROPERTIES as readonly string[]).toContain(property);
    // The cell is drawn on what is behind the box, not on the box's own colour.
    expect(cta.background).toBe("rgb(250, 250, 250)");
    expect(lookOf(document.getElementById("plain")!).box).toBeUndefined();
    expect(lookOf(document.getElementById("ghost")!).box?.["border-top-width"]).toBe("2px");
    // A paragraph with a background is not a box: its colour is the cell's background.
    const para = lookOf(document.getElementById("para")!);
    expect(para.box).toBeUndefined();
    expect(para.background).toBe("rgb(5, 5, 5)");
  });

  it("knows a colour with no alpha from a real one", () => {
    for (const none of ["", "transparent", "rgba(0, 0, 0, 0)", "rgba(10, 20, 30, 0.0)", "rgb(0 0 0 / 0)", "rgb(0 0 0 / 0%)"]) expect(isTransparent(none), none).toBe(true);
    for (const some of ["rgb(0, 0, 0)", "rgba(0, 0, 0, 0.5)", "rgb(0 0 0 / 50%)", "red"]) expect(isTransparent(some), some).toBe(false);
  });
});

describe("linesLook (AC-1, AC-2)", () => {
  it("gives one look per line, from the thing the line reads and not from its container", () => {
    const { lines, look } = read(`
      <main style="font-size: 16px; color: rgb(30, 30, 30)">
        <h1 style="font-size: 48px; color: rgb(200, 0, 0)">James Lanzon</h1>
        <p style="font-size: 18px">Some <em>plain</em> text.</p>
      </main>`);
    expect(look.lines).toHaveLength(lines.length);
    const heading = lines.findIndex((line) => line.text.includes("heading level 1"));
    // The line also names the main landmark; the heading is what is styled.
    expect(lines[heading]!.text).toContain("main landmark");
    expect(look.lines[heading]!.text["font-size"]).toBe("48px");
    expect(look.lines[heading]!.text["color"]).toBe("rgb(200, 0, 0)");
    // A text run is styled from the element holding the text.
    const text = lines.findIndex((line) => line.text.startsWith("Some"));
    expect(look.lines[text]!.text["font-size"]).toBe("18px");
  });

  it("is plain data, and reports no page fonts when the page loaded none", () => {
    const { look } = read(`<p>Hello</p>`);
    expect(JSON.parse(JSON.stringify(look))).toEqual(look);
    expect(look.webFonts).toEqual([]);
  });

  it("names the fonts the page loaded itself", () => {
    document.body.innerHTML = `<p>Hello</p>`;
    const fake = Object.create(document) as Document;
    Object.defineProperty(fake, "fonts", {
      value: [
        { family: '"Inter"', status: "loaded" },
        { family: "Inter", status: "loaded" },
        { family: "Unused", status: "unloaded" },
      ],
    });
    expect(linesLook([], [], fake).webFonts).toEqual(["Inter"]);
  });
});
