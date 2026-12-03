/**
 * The highlight on the real page (SPEC-012). Runs in the tab, in the extension's isolated world,
 * bundled into extract.js. Given the DOM nodes behind each node of the reading order, it outlines
 * the ones a spoken line covers and shows NVDA's words in a label beside them.
 *
 * The overlay must change neither the reading nor the page (AC-8): one element on `html`, outside
 * `body`, hidden from assistive technology, never a pointer target, its content in a closed
 * shadow root that the page's scripts cannot open. The page is never scrolled.
 */
import type { HighlightAnswer, HighlightRequest, ShowRequest } from "./messages";

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_NODE = 9;
const DOCUMENT_FRAGMENT_NODE = 11;

/** A rectangle in the top window's coordinates. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Size {
  width: number;
  height: number;
}

/** The parent in the composed tree: out of a shadow root to its host, out of a frame to its element. */
function composedParent(node: Node): Node | null {
  const parent = node.parentNode;
  if (!parent) return null;
  if (parent.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in parent) return (parent as ShadowRoot).host;
  if (parent.nodeType === DOCUMENT_NODE) return frameElementOf(parent as Document);
  return parent;
}

/** The frame element a document is shown in, or null at the top or when it cannot be reached. */
function frameElementOf(doc: Document): Element | null {
  try {
    return doc.defaultView?.frameElement ?? null;
  } catch {
    return null;
  }
}

/**
 * Splits a line's sources into the containers and what is read inside them (AC-5). A source
 * that holds another source of the same line is a container ("main landmark" before the
 * heading inside it); everything else is a target. A line always has at least one target.
 */
export function pickTargets(sources: ReadonlyArray<readonly Node[]>): { containers: Element[]; targets: Node[] } {
  const all = sources.flat();
  const elements = new Set<Node>(all.filter((node) => node.nodeType === ELEMENT_NODE));
  const holding = new Set<Node>();
  for (const node of all) {
    for (let up = composedParent(node); up; up = composedParent(up)) {
      if (elements.has(up)) holding.add(up);
    }
  }
  return {
    containers: all.filter((node): node is Element => holding.has(node)),
    targets: all.filter((node) => !holding.has(node)),
  };
}

/** True when any of the nodes has left its document: the page changed since it was read. */
export function isStale(nodes: readonly Node[]): boolean {
  return nodes.some((node) => !node.isConnected);
}

function rectOf(node: Node): { left: number; top: number; right: number; bottom: number } | null {
  if (node.nodeType === ELEMENT_NODE) return (node as Element).getBoundingClientRect();
  if (node.nodeType !== TEXT_NODE) return null;
  const range = node.ownerDocument?.createRange();
  if (!range || typeof range.getBoundingClientRect !== "function") return null;
  range.selectNodeContents(node);
  return range.getBoundingClientRect();
}

/** Where a node's own frame sits in the top window: the offsets of its frame elements, added up. */
function frameOffset(node: Node): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (let frame = node.ownerDocument ? frameElementOf(node.ownerDocument) : null; frame; frame = frameElementOf(frame.ownerDocument)) {
    const rect = frame.getBoundingClientRect();
    x += rect.left + frame.clientLeft;
    y += rect.top + frame.clientTop;
  }
  return { x, y };
}

/**
 * One box around all the nodes, or null when none of them has a box (not rendered, or the test
 * DOM cannot measure). A node with an empty rectangle adds nothing.
 */
export function boxOf(nodes: readonly Node[]): Box | null {
  let box: Box | null = null;
  for (const node of nodes) {
    const rect = rectOf(node);
    if (!rect || (rect.right - rect.left <= 0 && rect.bottom - rect.top <= 0)) continue;
    const { x, y } = frameOffset(node);
    const next = { left: rect.left + x, top: rect.top + y, right: rect.right + x, bottom: rect.bottom + y };
    box = box
      ? { left: Math.min(box.left, next.left), top: Math.min(box.top, next.top), right: Math.max(box.right, next.right), bottom: Math.max(box.bottom, next.bottom) }
      : next;
  }
  return box;
}

/** Where the box is, as the reader of the page sees it. */
export type Seen = "visible" | "not-visible" | "above" | "below" | "beside";

/**
 * Whether a box can be seen (AC-7). "Not visible" is a rule of thumb for visually hidden text:
 * no box, a box at most 1 pixel wide or high (the clip pattern), or a box wholly left of or
 * above the document's start (the large negative offset pattern). Text hidden in other ways,
 * such as zero opacity, counts as visible and is outlined where it is laid out.
 */
export function seen(box: Box | null, viewport: Size, scroll: { x: number; y: number }): Seen {
  if (!box) return "not-visible";
  if (box.right - box.left <= 1 || box.bottom - box.top <= 1) return "not-visible";
  if (box.right + scroll.x <= 0 || box.bottom + scroll.y <= 0) return "not-visible";
  if (box.bottom <= 0) return "above";
  if (box.top >= viewport.height) return "below";
  if (box.right <= 0 || box.left >= viewport.width) return "beside";
  return "visible";
}

/** The label's first line when the content is not simply in view. */
export const NOTES: Readonly<Record<Exclude<Seen, "visible">, string>> = {
  "not-visible": "Not visible on screen",
  above: "Above the view",
  below: "Below the view",
  beside: "Outside the view",
};

const GAP = 6;
const EDGE = 4;

/**
 * Where the label's top left corner goes (AC-6, AC-7): under the box, else above it, else
 * inside the window's bottom edge when the box is taller than the window. Content that is not
 * visible puts the label in the top right corner; content above or below the view puts it at
 * that edge. Always inside the window.
 */
export function placeLabel(box: Box | null, where: Seen, viewport: Size, label: Size): { left: number; top: number } {
  const clampLeft = (left: number) => Math.max(EDGE, Math.min(left, viewport.width - label.width - EDGE));
  const bottomEdge = Math.max(EDGE, viewport.height - label.height - EDGE);
  if (!box || where === "not-visible") return { left: clampLeft(viewport.width), top: EDGE };
  if (where === "above") return { left: clampLeft(box.left), top: EDGE };
  if (where === "below") return { left: clampLeft(box.left), top: bottomEdge };
  const left = clampLeft(box.left);
  if (box.bottom + GAP + label.height <= viewport.height - EDGE) return { left, top: box.bottom + GAP };
  if (box.top - GAP - label.height >= EDGE) return { left, top: box.top - GAP - label.height };
  return { left, top: bottomEdge };
}

const HOST_STYLE = [
  "all: initial",
  "position: fixed",
  "inset: 0",
  "width: auto",
  "height: auto",
  "margin: 0",
  "padding: 0",
  "border: 0",
  "background: transparent",
  "overflow: visible",
  "display: block",
  "pointer-events: none",
  "z-index: 2147483647",
]
  .map((rule) => `${rule} !important`)
  .join("; ");

// The panel's own colours: its blue for the outline, its dark surface for the label. The white
// edge keeps both readable on any page background.
const SHEET = `
  .solid, .dashed, .label { position: fixed; box-sizing: border-box; pointer-events: none; }
  .solid { border: 3px solid #0b4f9e; border-radius: 3px; box-shadow: 0 0 0 2px #ffffff, inset 0 0 0 1px #ffffff; }
  .dashed { border: 2px dashed #0b4f9e; border-radius: 3px; box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.9); }
  .dim { opacity: 0.35; }
  /* A line that is expected, not heard: dashed where a heard line is solid, in another colour. */
  .solid.stepped { border: 3px dashed #7a4b00; box-shadow: 0 0 0 2px #ffffff; }
  .label.stepped { border-style: dashed; }
  .label.stepped .who { color: #f0c36a; }
  .label {
    max-width: min(420px, calc(100vw - 8px)); padding: 6px 10px; border: 1px solid #ffffff; border-radius: 4px;
    background: #1e1e1e; color: #ececec; font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
    text-align: left; white-space: normal; overflow-wrap: anywhere; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  }
  .note, .expected { display: block; color: #b0b0b0; }
  .who { color: #8ab8f5; font-weight: 600; margin-right: 6px; }
`;

/** What the label says in place of "NVDA" for a line that was not heard. */
export const EXPECTED_LABEL = "Expected, not heard:";

type TopLayer = HTMLElement & { showPopover?: () => void; hidePopover?: () => void };

/** Holds the sources of the last read and draws the highlight for one line at a time. */
export class Highlighter {
  private sources: Array<readonly Node[]> = [];
  private host: TopLayer | undefined;
  private root: ShadowRoot | undefined;
  private current: ShowRequest | undefined;
  private dimmed = false;
  private frame = 0;
  private readonly onMove = (): void => {
    if (this.frame !== 0) return;
    const view = this.doc.defaultView;
    const later = view?.requestAnimationFrame?.bind(view) ?? ((run: () => void) => setTimeout(run, 16) as unknown as number);
    this.frame = later(() => {
      this.frame = 0;
      if (this.current) this.draw();
    });
  };

  constructor(private readonly doc: Document) {}

  /** A new read: the indexes mean something else now, so what is shown is cleared. */
  setSources(sources: Array<readonly Node[]>): void {
    this.clear();
    this.sources = sources;
  }

  handle(request: HighlightRequest): HighlightAnswer {
    if (request === null) {
      this.clear();
      this.sources = [];
      return "cleared";
    }
    if (request === "dim") {
      // Speech that is not this page's: its words never come here (AC-9).
      if (this.sources.length === 0) return "stale";
      this.dimmed = true;
      if (this.current) this.draw();
      return "cleared";
    }
    const nodes = this.sources.slice(request.at, request.end).flat();
    if (nodes.length === 0 || isStale(nodes)) {
      this.clear();
      return "stale";
    }
    this.current = request;
    this.dimmed = false;
    this.listen(true);
    return this.draw();
  }

  private clear(): void {
    this.current = undefined;
    this.dimmed = false;
    this.listen(false);
    try {
      this.host?.hidePopover?.();
    } catch {
      // Not shown as a popover.
    }
    this.host?.remove();
    this.host = undefined;
    this.root = undefined;
  }

  private listen(on: boolean): void {
    const view = this.doc.defaultView;
    if (!view) return;
    if (on) {
      view.addEventListener("scroll", this.onMove, { capture: true, passive: true });
      view.addEventListener("resize", this.onMove, { passive: true });
    } else {
      view.removeEventListener("scroll", this.onMove, { capture: true });
      view.removeEventListener("resize", this.onMove);
    }
  }

  private overlay(): ShadowRoot {
    if (this.root && this.host?.isConnected) return this.root;
    const host = this.doc.createElement("div") as TopLayer;
    host.setAttribute("aria-hidden", "true");
    host.setAttribute("inert", "");
    host.setAttribute("style", HOST_STYLE);
    const root = host.attachShadow({ mode: "closed" });
    const sheet = this.doc.createElement("style");
    sheet.textContent = SHEET;
    root.append(sheet);
    // On `html`, after `body`: the engine reads `body`, so it never meets the overlay.
    this.doc.documentElement.append(host);
    // The top layer, where there is one, so a modal dialog on the page does not cover it.
    if (typeof host.showPopover === "function") {
      try {
        host.setAttribute("popover", "manual");
        host.showPopover();
      } catch {
        host.removeAttribute("popover");
      }
    }
    this.host = host;
    this.root = root;
    return root;
  }

  private draw(): HighlightAnswer {
    const request = this.current;
    if (!request) return "cleared";
    const { containers, targets } = pickTargets(this.sources.slice(request.at, request.end));
    const view = this.doc.defaultView;
    const viewport: Size = { width: view?.innerWidth ?? 0, height: view?.innerHeight ?? 0 };
    const scroll = { x: view?.scrollX ?? 0, y: view?.scrollY ?? 0 };
    const box = boxOf(targets);
    const where = seen(box, viewport, scroll);

    const root = this.overlay();
    for (const old of Array.from(root.children)) if (old.tagName !== "STYLE") old.remove();
    const add = (kind: string, at: Box): void => {
      const el = this.doc.createElement("div");
      el.className = this.dimmed ? `${kind} dim` : kind;
      // A little room, so the outline does not sit on the letters.
      el.style.left = `${at.left - 4}px`;
      el.style.top = `${at.top - 4}px`;
      el.style.width = `${at.right - at.left + 8}px`;
      el.style.height = `${at.bottom - at.top + 8}px`;
      root.append(el);
    };
    for (const container of containers) {
      const around = boxOf([container]);
      if (around && seen(around, viewport, scroll) === "visible") add("dashed", around);
    }
    // Stepping with no screen reader: the words are expected, and look it (SPEC-014 AC-23).
    const stepped = request.kind === "expected";
    if (box && where === "visible") add(stepped ? "solid stepped" : "solid", box);

    // Dimmed: the last thing said was not this page's line, so no words are shown.
    if (!this.dimmed) {
      const label = this.doc.createElement("div");
      label.className = stepped ? "label stepped" : "label";
      if (where !== "visible") label.append(this.line("note", NOTES[where]));
      const who = this.doc.createElement("span");
      who.className = "who";
      who.textContent = stepped ? EXPECTED_LABEL : "NVDA";
      // Text only (AC-10): markup in speech stays words.
      label.append(who, this.doc.createTextNode(request.words));
      if (request.expected !== undefined) label.append(this.line("expected", `expected: ${request.expected}`));
      root.append(label);
      const place = placeLabel(box, where, viewport, { width: label.offsetWidth, height: label.offsetHeight });
      label.style.left = `${place.left}px`;
      label.style.top = `${place.top}px`;
    }
    if (where === "visible") return "shown";
    return where === "not-visible" ? "not-visible" : "outside";
  }

  private line(kind: string, text: string): HTMLElement {
    const el = this.doc.createElement("span");
    el.className = kind;
    el.textContent = text;
    return el;
  }
}
