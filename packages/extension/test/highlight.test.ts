// @vitest-environment happy-dom
/**
 * SPEC-012 AC-5 to AC-8, AC-10: the highlight on the real page. The test DOM does no layout, so
 * each element is given its rectangle by hand; the closed shadow root is caught as it is made.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { linearize } from "../../core/src/index";
import { EXPECTED_LABEL, boxOf, Highlighter, isStale, NOTES, pickTargets, placeLabel, seen, type Box } from "../src/highlight";

const rect = (left: number, top: number, width: number, height: number): Box => ({ left, top, right: left + width, bottom: top + height });

/** Give an element a rectangle, as layout would. */
function at(el: Element, box: Box): void {
  (el as Element & { getBoundingClientRect: () => unknown }).getBoundingClientRect = () => ({
    ...box,
    width: box.right - box.left,
    height: box.bottom - box.top,
    x: box.left,
    y: box.top,
  });
}

/** Read a fragment and keep each node's sources, as extract.ts does. */
function read(html: string): Array<readonly Node[]> {
  document.body.innerHTML = html;
  const sources: Array<readonly Node[]> = [];
  linearize(document.body, { browser: "chrome", onNode: (index, nodes) => (sources[index] = nodes) });
  return sources;
}

let roots: ShadowRoot[] = [];
/** Every highlighter a test makes, so its listeners are removed when the test ends. */
const made: Highlighter[] = [];
const make = (): Highlighter => {
  const highlighter = new Highlighter(document);
  made.push(highlighter);
  return highlighter;
};
const attach = Element.prototype.attachShadow;
beforeEach(() => {
  roots = [];
  Element.prototype.attachShadow = function (this: Element, init: ShadowRootInit) {
    const root = attach.call(this, init);
    roots.push(root);
    return root;
  };
});
afterEach(() => {
  for (const highlighter of made.splice(0)) highlighter.handle(null);
  Element.prototype.attachShadow = attach;
  document.body.innerHTML = "";
  for (const el of Array.from(document.documentElement.children)) if (el !== document.head && el !== document.body) el.remove();
  vi.restoreAllMocks();
});

const overlays = (): Element[] => Array.from(document.documentElement.children).filter((el) => el !== document.head && el !== document.body);
const parts = (kind: string): HTMLElement[] => Array.from(roots[roots.length - 1]?.querySelectorAll<HTMLElement>(`.${kind}`) ?? []);
const VIEW = { width: 1000, height: 600 };

describe("pickTargets (AC-5)", () => {
  it("makes a source that holds another source of the line a container", () => {
    const sources = read(`<main id="m"><h1 id="h">James Lanzon</h1></main>`);
    const { containers, targets } = pickTargets(sources);
    expect(containers).toEqual([document.getElementById("m")]);
    expect(targets).toEqual([document.getElementById("h")]);
  });

  it("keeps a line that is only a container as a target", () => {
    const sources = read(`<main id="m"><h1>James Lanzon</h1></main>`);
    expect(pickTargets(sources.slice(0, 1))).toEqual({ containers: [], targets: [document.getElementById("m")] });
  });

  it("treats the Text nodes of a run as targets, and nested containers as containers", () => {
    const sources = read(`<ul id="u"><li id="i">Plain <em>text</em></li></ul>`);
    const { containers, targets } = pickTargets(sources);
    expect(containers).toEqual([document.getElementById("u"), document.getElementById("i")]);
    expect(targets.map((n) => [n.nodeType, n.textContent])).toEqual([[3, "Plain "], [3, "text"]]);
  });

  it("sees through a shadow root to its host", () => {
    document.body.innerHTML = `<nav id="n"><div id="host"></div></nav>`;
    const shadow = document.getElementById("host")!.attachShadow({ mode: "open" });
    shadow.innerHTML = `<a id="inner" href="#x">Inside</a>`;
    const sources: Array<readonly Node[]> = [];
    linearize(document.body, { onNode: (index, nodes) => (sources[index] = nodes) });
    const { containers, targets } = pickTargets(sources);
    expect(containers).toEqual([document.getElementById("n")]);
    expect(targets).toEqual([shadow.getElementById("inner")]);
  });
});

describe("boxOf and seen (AC-5, AC-7)", () => {
  it("makes one box around all the nodes, and leaves out nodes with no rectangle", () => {
    document.body.innerHTML = `<a id="a">A</a><a id="b">B</a><a id="c">C</a>`;
    at(document.getElementById("a")!, rect(10, 20, 100, 30));
    at(document.getElementById("b")!, rect(200, 40, 50, 30));
    at(document.getElementById("c")!, rect(0, 0, 0, 0));
    expect(boxOf([document.getElementById("a")!, document.getElementById("b")!, document.getElementById("c")!])).toEqual({ left: 10, top: 20, right: 250, bottom: 70 });
    expect(boxOf([document.getElementById("c")!])).toBeNull();
  });

  it("notices nodes that have left the document", () => {
    document.body.innerHTML = `<p id="p">x</p>`;
    const p = document.getElementById("p")!;
    expect(isStale([p])).toBe(false);
    p.remove();
    expect(isStale([p])).toBe(true);
  });

  it("tells what is in view from what is hidden or outside", () => {
    const scroll = { x: 0, y: 0 };
    expect(seen(rect(10, 10, 200, 40), VIEW, scroll)).toBe("visible");
    expect(seen(null, VIEW, scroll)).toBe("not-visible");
    expect(seen(rect(10, 10, 1, 1), VIEW, scroll)).toBe("not-visible"); // the 1 pixel clip
    expect(seen(rect(-9999, 10, 200, 40), VIEW, scroll)).toBe("not-visible"); // the negative offset
    expect(seen(rect(10, -300, 200, 40), VIEW, { x: 0, y: 500 })).toBe("above"); // scrolled past
    expect(seen(rect(10, 900, 200, 40), VIEW, scroll)).toBe("below");
    expect(seen(rect(1200, 10, 200, 40), VIEW, scroll)).toBe("beside");
  });
});

describe("placeLabel (AC-6, AC-7)", () => {
  const label = { width: 300, height: 50 };

  it("puts the label under the box", () => {
    expect(placeLabel(rect(100, 100, 200, 40), "visible", VIEW, label)).toEqual({ left: 100, top: 146 });
  });

  it("puts it above when there is no room below", () => {
    expect(placeLabel(rect(100, 520, 200, 60), "visible", VIEW, label)).toEqual({ left: 100, top: 464 });
  });

  it("keeps it inside the window", () => {
    expect(placeLabel(rect(900, 100, 80, 40), "visible", VIEW, label).left).toBe(696);
    expect(placeLabel(rect(-50, 100, 80, 40), "visible", VIEW, label).left).toBe(4);
    // A box taller than the window: the label sits at the bottom edge.
    expect(placeLabel(rect(0, 10, 900, 585), "visible", VIEW, label)).toEqual({ left: 4, top: 546 });
  });

  it("uses the top right corner for content with no box, and the edges for content outside the view", () => {
    expect(placeLabel(null, "not-visible", VIEW, label)).toEqual({ left: 696, top: 4 });
    expect(placeLabel(rect(100, -300, 200, 40), "above", VIEW, label)).toEqual({ left: 100, top: 4 });
    expect(placeLabel(rect(100, 900, 200, 40), "below", VIEW, label)).toEqual({ left: 100, top: 546 });
  });
});

describe("Highlighter (AC-5 to AC-10)", () => {
  function page(): { highlighter: Highlighter; sources: Array<readonly Node[]> } {
    const sources = read(`<main id="m"><h1 id="h">James Lanzon</h1><p id="p">Hello there</p><span id="sr">Skip</span></main>`);
    at(document.getElementById("m")!, rect(0, 0, 800, 500));
    at(document.getElementById("h")!, rect(20, 20, 300, 40));
    const highlighter = make();
    highlighter.setSources(sources);
    return { highlighter, sources };
  }

  it("outlines the line's element, dashes its container, and shows NVDA's words", () => {
    const { highlighter } = page();
    expect(highlighter.handle({ at: 0, end: 2, words: "main landmark heading level 1 James Lanzon" })).toBe("shown");
    expect(parts("solid")).toHaveLength(1);
    expect(parts("solid")[0]!.style.left).toBe("16px");
    expect(parts("solid")[0]!.style.width).toBe("308px");
    expect(parts("dashed")).toHaveLength(1);
    expect(parts("label")[0]!.textContent).toBe("NVDAmain landmark heading level 1 James Lanzon");
  });

  it("draws a line that is expected, not heard, so it cannot be taken for a heard one (SPEC-014 AC-23)", () => {
    const { highlighter } = page();
    expect(highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon", kind: "expected" })).toBe("shown");
    expect(parts("solid")[0]!.className).toBe("solid stepped");
    const label = parts("label")[0]!;
    expect(label.className).toBe("label stepped");
    expect(label.querySelector(".who")?.textContent).toBe(EXPECTED_LABEL);
    expect(EXPECTED_LABEL).toBe("Expected, not heard:");
    expect(label.textContent).toBe("Expected, not heard:heading level 1 James Lanzon");
    expect(label.textContent).not.toContain("NVDA");
    // A heard line after it is drawn as heard again.
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    expect(parts("solid")[0]!.className).toBe("solid");
    expect(parts("label")[0]!.querySelector(".who")?.textContent).toBe("NVDA");
  });

  it("adds the expected words for a line NVDA said differently", () => {
    const { highlighter } = page();
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James", expected: "heading level 1 James Lanzon" });
    expect(parts("expected")[0]!.textContent).toBe("expected: heading level 1 James Lanzon");
  });

  it("is one element on html, outside body, hidden from assistive technology and from the pointer (AC-8)", () => {
    const { highlighter } = page();
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    expect(overlays()).toHaveLength(1);
    const host = overlays()[0]!;
    expect(host.parentElement).toBe(document.documentElement);
    expect(document.body.contains(host)).toBe(false);
    expect(host.getAttribute("aria-hidden")).toBe("true");
    expect(host.hasAttribute("inert")).toBe(true);
    expect(host.getAttribute("style")).toContain("pointer-events: none !important");
    expect(host.getAttribute("style")).toContain("position: fixed !important");
    // Closed: the page's scripts cannot reach NVDA's words through the element.
    expect(host.shadowRoot).toBeNull();
    expect(host.textContent).toBe("");
    // A second line reuses the overlay.
    highlighter.handle({ at: 2, end: 3, words: "Hello there" });
    expect(overlays()).toHaveLength(1);
  });

  it("does not change what the engine reads (AC-8)", () => {
    const { highlighter } = page();
    const before = linearize(document.body, { browser: "chrome" });
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    expect(linearize(document.body, { browser: "chrome" })).toEqual(before);
    // Even read from the top of the document, the overlay adds nothing.
    expect(linearize(document.documentElement, { browser: "chrome" }).some((node) => node.name.includes("NVDA"))).toBe(false);
  });

  it("gives content with no box a corner label that says so, and no outline (AC-7)", () => {
    const { highlighter, sources } = page();
    const skip = sources.findIndex((nodes) => nodes[0]?.textContent === "Skip");
    expect(highlighter.handle({ at: skip, end: skip + 1, words: "Skip" })).toBe("not-visible");
    expect(parts("solid")).toHaveLength(0);
    expect(parts("note")[0]!.textContent).toBe(NOTES["not-visible"]);
    expect(parts("label")[0]!.textContent).toContain("Skip");
  });

  it("says when the element is below the view, and never scrolls the page (AC-7)", () => {
    const { highlighter } = page();
    const scrolled = vi.spyOn(window, "scrollTo");
    const intoView = vi.spyOn(Element.prototype, "scrollIntoView");
    at(document.getElementById("h")!, rect(20, window.innerHeight + 400, 300, 40));
    expect(highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" })).toBe("outside");
    expect(parts("note")[0]!.textContent).toBe(NOTES.below);
    expect(parts("solid")).toHaveLength(0);
    expect(scrolled).not.toHaveBeenCalled();
    expect(intoView).not.toHaveBeenCalled();
  });

  it("shows markup in speech as text (AC-10)", () => {
    const { highlighter } = page();
    highlighter.handle({ at: 1, end: 2, words: `<img src=x onerror="alert(1)"> heading`, expected: "<b>bold</b>" });
    const label = parts("label")[0]!;
    expect(label.querySelector("img, b")).toBeNull();
    expect(label.textContent).toContain(`<img src=x onerror="alert(1)"> heading`);
  });

  it("dims the outline and removes the words for speech that is not the page's (AC-9)", () => {
    const { highlighter } = page();
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    expect(highlighter.handle("dim")).toBe("cleared");
    expect(parts("label")).toHaveLength(0);
    expect(parts("solid")[0]!.className).toContain("dim");
    // The next matched line is shown in full again.
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    expect(parts("label")).toHaveLength(1);
    expect(parts("solid")[0]!.className).not.toContain("dim");
  });

  it("answers stale when a node has left the page, or when no read is kept", () => {
    const { highlighter } = page();
    document.getElementById("h")!.remove();
    expect(highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" })).toBe("stale");
    expect(overlays()).toHaveLength(0);
    expect(make().handle({ at: 0, end: 1, words: "x" })).toBe("stale");
    expect(make().handle("dim")).toBe("stale");
  });

  it("removes the overlay and its listeners when cleared, and forgets the page's nodes", async () => {
    const { highlighter } = page();
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    expect(highlighter.handle(null)).toBe("cleared");
    expect(overlays()).toHaveLength(0);
    // No listener is left: a scroll or a resize measures nothing.
    let measured = 0;
    (document.getElementById("h") as Element & { getBoundingClientRect: () => unknown }).getBoundingClientRect = () => {
      measured++;
      return rect(0, 0, 10, 10);
    };
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
    await new Promise((done) => setTimeout(done, 50));
    expect(measured).toBe(0);
    expect(overlays()).toHaveLength(0);
    expect(highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" })).toBe("stale");
  });

  it("follows the element when the page scrolls", async () => {
    const { highlighter } = page();
    highlighter.handle({ at: 1, end: 2, words: "heading level 1 James Lanzon" });
    at(document.getElementById("h")!, rect(20, 120, 300, 40));
    window.dispatchEvent(new Event("scroll"));
    await new Promise((done) => setTimeout(done, 50));
    expect(parts("solid")[0]!.style.top).toBe("116px");
  });
});
