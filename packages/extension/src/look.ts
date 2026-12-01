/**
 * The look of each spoken line's element (SPEC-013). Runs in the tab, bundled into extract.js.
 * It reads a fixed list of computed style properties, none of which can name a file to load, so
 * the panel can draw the line in the site's own colours and type. It reads no text and changes
 * nothing on the page.
 */
import { pickTargets } from "./highlight";
import { BOX_PROPERTIES, TEXT_PROPERTIES, type Look, type PageLook } from "./messages";

const ELEMENT_NODE = 1;
const DOCUMENT_FRAGMENT_NODE = 11;

/** Elements that are often drawn as a box of their own: a button, a link styled as one, a field. */
const BOX_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const BOX_ROLES = new Set(["button", "link"]);

const styleOf = (el: Element): CSSStyleDeclaration | null => el.ownerDocument.defaultView?.getComputedStyle(el) ?? null;

/** No colour at all: the keyword, or any colour with an alpha of zero. */
export function isTransparent(color: string): boolean {
  const value = color.trim().toLowerCase();
  return value === "" || value === "transparent" || /^rgba\((?:[^,]+,){3}\s*0(?:\.0+)?\s*\)$/.test(value) || /\/\s*0(?:\.0+)?%?\s*\)$/.test(value);
}

/** The parent in the composed tree, out of a shadow root to its host. Stops at a frame's edge. */
function parentOf(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  const parent = el.parentNode;
  if (!parent) return null;
  if (parent.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in parent) return (parent as ShadowRoot).host;
  return parent.nodeType === ELEMENT_NODE ? (parent as Element) : null;
}

/** The first background colour that is not transparent, from the element upward, or "". */
function backgroundBehind(from: Element | null): string {
  for (let el = from; el; el = parentOf(el)) {
    const color = styleOf(el)?.getPropertyValue("background-color") ?? "";
    if (!isTransparent(color)) return color;
  }
  return "";
}

function pick(style: CSSStyleDeclaration, properties: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const property of properties) {
    const value = style.getPropertyValue(property).trim();
    if (value !== "") out[property] = value;
  }
  return out;
}

/** True for a link, button, or field that has a background or a border of its own. */
function isBox(el: Element, style: CSSStyleDeclaration): boolean {
  const role = (el.getAttribute("role") ?? "").trim().toLowerCase();
  if (!BOX_TAGS.has(el.tagName.toLowerCase()) && !BOX_ROLES.has(role)) return false;
  const bordered = parseFloat(style.getPropertyValue("border-top-width")) > 0 && !["", "none", "hidden"].includes(style.getPropertyValue("border-top-style"));
  return bordered || !isTransparent(style.getPropertyValue("background-color"));
}

/** How one element looks: its text style, the colour behind it, and its box when it has one. */
export function lookOf(el: Element): Look {
  const style = styleOf(el);
  if (!style) return { text: {}, background: "" };
  const look: Look = { text: pick(style, TEXT_PROPERTIES), background: "" };
  if (isBox(el, style)) {
    look.box = pick(style, BOX_PROPERTIES);
    look.background = backgroundBehind(parentOf(el));
  } else {
    look.background = backgroundBehind(el);
  }
  return look;
}

/** The element a node is styled from: itself, or for text the element holding it. */
function elementOf(node: Node | undefined): Element | null {
  if (!node) return null;
  return node.nodeType === ELEMENT_NODE ? (node as Element) : node.parentElement;
}

/**
 * One look per line, and the fonts the page loaded itself. A line is styled from the first
 * thing it reads that is not a container, as the outline picks it (SPEC-012 AC-5).
 */
export function linesLook(lines: ReadonlyArray<{ at: number; end: number }>, sources: ReadonlyArray<readonly Node[]>, doc: Document): PageLook {
  const looks = lines.map((line) => {
    const el = elementOf(pickTargets(sources.slice(line.at, line.end).map((nodes) => nodes ?? [])).targets[0]);
    return el ? lookOf(el) : { text: {}, background: "" };
  });
  return { lines: looks, webFonts: webFontsOf(doc) };
}

/** The families of the fonts the page declared and loaded: these exist in the page only. */
function webFontsOf(doc: Document): string[] {
  const names = new Set<string>();
  try {
    const fonts = (doc as Document & { fonts?: Iterable<{ family: string; status: string }> }).fonts;
    for (const face of fonts ?? []) {
      if (face.status === "loaded" || face.status === "loading") names.add(face.family.replace(/^["']|["']$/g, ""));
    }
  } catch {
    // No font set to read: nothing is reported as the page's own.
  }
  return [...names];
}
