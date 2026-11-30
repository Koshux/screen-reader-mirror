// @vitest-environment happy-dom
/**
 * SPEC-012 AC-1, AC-2: `onNode` hands a host the DOM nodes behind each node of the reading
 * order, and changes nothing about the reading itself.
 */
import { describe, it, expect, afterEach } from "vitest";
import { interpret, linearize, speak, type LinearizeOptions } from "../src/index";
import { loadCase } from "./probes";

type Sources = Array<readonly Node[]>;

/** Collects the sources by index, and fails on an index called twice or out of order. */
function collector(): { sources: Sources; onNode: NonNullable<LinearizeOptions["onNode"]> } {
  const sources: Sources = [];
  return {
    sources,
    onNode(index, nodes) {
      expect(index).toBe(sources.length);
      sources.push(nodes);
    },
  };
}

const fragment = (html: string): HTMLElement => {
  document.body.innerHTML = html;
  return document.body;
};

afterEach(() => {
  document.body.innerHTML = "";
});

describe("onNode (SPEC-012 AC-1)", () => {
  it("gives the element of an element node and the Text nodes of a text run", () => {
    const root = fragment(`<main><h1 id="h">Title</h1><p id="p">Loose <em id="em">text</em> here</p><button id="b">Go</button></main>`);
    const { sources, onNode } = collector();
    const nodes = linearize(root, { onNode });
    expect(nodes.map((n) => n.role)).toEqual(["main", "heading", "text", "button"]);
    expect(sources).toHaveLength(nodes.length);
    expect(sources[0]).toEqual([root.querySelector("main")]);
    expect(sources[1]).toEqual([document.getElementById("h")]);
    // One run, three pieces: two in the paragraph and one in the em.
    const p = document.getElementById("p")!;
    expect(sources[2]).toEqual([p.firstChild, document.getElementById("em")!.firstChild, p.lastChild]);
    expect(sources[2]!.every((n) => n.nodeType === 3)).toBe(true);
    expect(sources[3]).toEqual([document.getElementById("b")]);
  });

  it("leaves blank Text nodes out of a run's sources", () => {
    const root = fragment(`<div>  <span>one</span>  <span>two</span>  </div>`);
    const { sources, onNode } = collector();
    expect(linearize(root, { onNode })).toEqual([{ role: "text", name: "one two" }]);
    expect(sources[0]!.map((n) => n.textContent)).toEqual(["one", "two"]);
  });

  it("gives a live region with no role of its own its element", () => {
    const root = fragment(`<div id="live" aria-live="polite">Saved</div>`);
    const { sources, onNode } = collector();
    const nodes = linearize(root, { onNode });
    expect(nodes.map((n) => n.role)).toEqual(["generic", "text"]);
    expect(sources[0]).toEqual([document.getElementById("live")]);
    expect(sources[1]).toEqual([document.getElementById("live")!.firstChild]);
  });

  it("gives the iframe for a frame's document node, and the frame's own nodes inside it", () => {
    const { root } = loadCase("frames.html", "basic");
    const { sources, onNode } = collector();
    const nodes = linearize(root, { onNode });
    const frame = nodes.findIndex((n) => n.role === "document");
    const iframe = root.querySelector("iframe")!;
    expect(sources[frame]).toEqual([iframe]);
    const heading = nodes.findIndex((n) => n.role === "heading");
    expect((sources[heading]![0] as Element).ownerDocument).toBe(iframe.contentDocument);
  });

  it("gives nodes inside a shadow root and nodes shown through a slot", () => {
    for (const name of ["open-root", "slots", "closed-root"]) {
      const { root, getShadowRoot } = loadCase("web-components.html", name);
      const { sources, onNode } = collector();
      const nodes = linearize(root, { getShadowRoot, onNode });
      expect(sources).toHaveLength(nodes.length);
      nodes.forEach((node, index) => {
        expect(sources[index]!.length).toBeGreaterThan(0);
        const kind = node.role === "text" ? 3 : 1;
        expect(sources[index]!.every((n) => n.nodeType === kind)).toBe(true);
        // A text run's words are its sources' words.
        if (node.role === "text") {
          const words = sources[index]!.map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
          expect(words.replace(/ /g, "")).toBe(node.name.replace(/ /g, ""));
        }
      });
    }
  });
});

describe("onNode changes nothing (SPEC-012 AC-2)", () => {
  const cases: Array<[string, string]> = [
    ["nvda-reading.html", "landmarks"],
    ["nvda-reading.html", "headings"],
    ["mismatches.html", "heading-size"],
    ["browser-modes.html", "term"],
    ["web-components.html", "nested"],
    ["frames.html", "nested"],
  ];
  for (const [page, name] of cases) {
    it(`reads ${page} ${name} the same with and without it`, () => {
      const first = name;
      for (const browser of [undefined, "chrome"] as const) {
        const options: LinearizeOptions = browser ? { browser } : {};
        const plain = loadCase(page, first);
        const expected = {
          nodes: linearize(plain.root, { ...options, getShadowRoot: plain.getShadowRoot }),
          interpretation: interpret(plain.root, { ...options, getShadowRoot: plain.getShadowRoot }),
          spoken: speak(plain.root, { screenReader: "nvda", getShadowRoot: plain.getShadowRoot }),
        };
        const again = loadCase(page, first);
        const count = (run: (onNode: NonNullable<LinearizeOptions["onNode"]>) => { nodes: unknown[] } | unknown[]) => {
          const { sources, onNode } = collector();
          const result = run(onNode);
          expect(sources).toHaveLength((Array.isArray(result) ? result : result.nodes).length);
          return result;
        };
        const shadow = { getShadowRoot: again.getShadowRoot };
        expect(count((onNode) => linearize(again.root, { ...options, ...shadow, onNode }))).toEqual(expected.nodes);
        expect(count((onNode) => interpret(again.root, { ...options, ...shadow, onNode }))).toEqual(expected.interpretation);
        expect(count((onNode) => speak(again.root, { screenReader: "nvda", ...shadow, onNode }))).toEqual(expected.spoken);
      }
    });
  }

  it("does not call back for the inner walk that names a link from its content", () => {
    // Chrome reads an `a` with a click handler and no href as a link named from what is read
    // inside it; that name comes from a second walk whose nodes are thrown away.
    const root = fragment(`<p>Before</p><a id="a" onclick="go()">Open <b>the</b> file</a><p>After</p>`);
    const { sources, onNode } = collector();
    const nodes = linearize(root, { browser: "chrome", onNode });
    expect(nodes).toEqual(linearize(root, { browser: "chrome" }));
    expect(nodes.find((n) => n.role === "link")?.name).toBe("Open the file");
    expect(sources).toHaveLength(nodes.length);
    expect(sources[nodes.findIndex((n) => n.role === "link")]).toEqual([document.getElementById("a")]);
  });
});
