/**
 * What NVDA says, line by line, as the Down Arrow moves through a page in browse mode
 * (SPEC-009). Written from a recording of NVDA 2026.3.1 in Chrome 158 on the reference page
 * (`test/fixtures/nvda/nvda-reading.json`); each rule cites its number in SPEC-009 §3. Nothing
 * here is taken from NVDA's code. A role the recording has no words for is read as its content
 * with no role word and reported in `unrecorded`, so the result does not look exact where it
 * is not.
 */
import type { InterpretationNode } from "../types";
import type { ElementEvent, StreamEvent, TextEvent } from "../stream";
import { hasAuthorLabel, hasLabelWithText } from "../roles";

export const NVDA_CHECKED_AGAINST = {
  screenReader: "NVDA",
  version: "2026.3.1",
  browser: "Chrome 158",
  date: "2026-11-30",
} as const;

export interface ProfileLine {
  parts: string[];
  at: number;
  end: number;
}

export interface ProfileInput {
  nodes: InterpretationNode[];
  events: StreamEvent[];
  styleOf: (el: Element) => CSSStyleDeclaration | null;
}

/** NVDA's default `maxLineLength` in browse mode (R20). */
const MAX_LINE = 100;

const LANDMARKS: Record<string, string> = {
  banner: "banner landmark",
  navigation: "navigation landmark",
  main: "main landmark",
  complementary: "complementary landmark",
  search: "search landmark",
  contentinfo: "content info landmark",
};

/** Roles NVDA says nothing for on the recording, or that are plain content. */
const SILENT = new Set([
  "generic", "paragraph", "presentation", "none", "article", "status", "alert", "term", "definition",
  "listitem", "emphasis", "strong", "text",
]);

/** Controls Chrome lays out as one box: white space beside one is not given to NVDA (R22). */
const ATOMIC = new Set(["button", "img", "textbox", "searchbox", "checkbox", "radio", "combobox"]);

/** Displays that make a CSS block box. White space between two of them is not rendered. */
const CSS_BLOCK = new Set([
  "block", "flow-root", "list-item", "flex", "grid", "table", "table-caption", "table-row", "table-cell",
  "table-row-group", "table-header-group", "table-footer-group",
]);
const FLEX = new Set(["flex", "inline-flex"]);
const GRID = new Set(["grid", "inline-grid"]);

/** Inline elements that split a line's text into separate parts without adding words (R21). */
const SPLITTING_TAGS = new Set(["em", "strong"]);

const MISSING_ALT = ["Unlabelled graphic", "To get missing image descriptions, open the context menu."];

/** What is said for one element. */
interface Words {
  /** Announcements on entering. */
  entry?: string[];
  /** Said at the start of the next line read after the element ends (R17). */
  exit?: string;
  /** The element is one object: these parts are its content and its descendants are not read. */
  content?: string[];
  /** The entry words are said again on each line the element spans (a heading, R3). */
  repeat?: boolean;
  /** The element's content goes on lines of its own (a `<textarea>`, R11). */
  ownLines?: boolean;
}

interface Part {
  text: string;
  /** True for page text that the next piece of text may join. */
  joins: boolean;
}

interface OpenList {
  ordered: boolean;
  next: number;
  depth: number;
}

export function nvdaLines(input: ProfileInput): { lines: ProfileLine[]; unrecorded: string[] } {
  const { nodes, events, styleOf } = input;
  const lines: ProfileLine[] = [];
  const unrecorded = new Set<string>();

  // The line being built.
  let parts: Part[] = [];
  let hasContent = false; // words alone do not make a line; they wait for content
  let length = 0; // characters of page text on the line, for the wrap
  let low = Infinity;
  let high = -1;
  // White space handling.
  let pendingSpace = false;
  let afterAtomic = false;
  let afterBlock = true;
  let atBoxStart = true; // nothing has been read yet in the block box just entered
  let endsInSpace = false; // the last page text on the line ended in a space
  // Elements now open.
  const repeating: string[][] = []; // entry words of open headings
  let repeatDue = false;
  const lists: OpenList[] = [];
  const exits = new Map<Element, Words>();
  let skipping = 0; // depth inside an element read as one object

  const touch = (node: number): void => {
    if (node < 0) return;
    if (node < low) low = node;
    if (node > high) high = node;
  };

  const closeLine = (reason: "block" | "break" | "wrap" | "end"): void => {
    pendingSpace = false;
    if (!hasContent) return;
    const last = lastText();
    if (last && reason !== "wrap") last.text = last.text.replace(/ +$/, "");
    if (last && reason === "break") last.text += "\n";
    const at = low === Infinity ? (lines[lines.length - 1]?.end ?? 0) : low;
    const floor = lines[lines.length - 1]?.at ?? 0;
    lines.push({ parts: parts.filter((p) => p.text !== "").map((p) => p.text), at: Math.max(at, floor), end: Math.max(high + 1, at, floor) });
    parts = [];
    hasContent = false;
    endsInSpace = false;
    length = 0;
    low = Infinity;
    high = -1;
    afterAtomic = false;
    afterBlock = true;
    repeatDue = repeating.length > 0;
  };

  /** The line's last piece of page text, when nothing spoken comes after it. */
  const lastText = (): Part | undefined => {
    for (let i = parts.length - 1; i >= 0; i--) {
      const part = parts[i]!;
      if (part.text === "") continue; // a split marker
      return part.joins ? part : undefined;
    }
    return undefined;
  };

  /** A heading's words come first on each further line it spans (R3). */
  const beforeAnything = (): void => {
    if (!repeatDue) return;
    repeatDue = false;
    for (const words of repeating) for (const w of words) parts.push({ text: w, joins: false });
  };

  const say = (words: string[]): void => {
    if (words.length === 0) return;
    beforeAnything();
    for (const w of words) parts.push({ text: w, joins: false });
  };

  /** An object's own content: a name, a value, or one space for an empty control. */
  const object = (content: string[]): void => {
    beforeAnything();
    for (const c of content) parts.push({ text: c, joins: false });
    hasContent = true;
    afterAtomic = true;
    afterBlock = false;
    atBoxStart = false;
    endsInSpace = false;
    pendingSpace = false;
  };

  const addText = (piece: string): void => {
    beforeAnything();
    const last = parts[parts.length - 1];
    if (last?.joins) last.text += piece;
    else parts.push({ text: piece, joins: true });
    length += piece.length;
    hasContent = true;
    afterAtomic = false;
    afterBlock = false;
    atBoxStart = false;
    endsInSpace = piece.endsWith(" ");
  };

  const text = (event: TextEvent): void => {
    let piece = event.text.replace(/\s+/g, " ");
    if (piece === "") return;
    if (piece === " ") {
      // White space on its own counts only between inline content (R22): not at the start of a
      // line, beside a control, between blocks, or between the items of a flex or grid box.
      const holder = styleOf(event.holder)?.display ?? "";
      if (hasContent && !afterAtomic && !afterBlock && !FLEX.has(holder) && !GRID.has(holder)) pendingSpace = true;
      return;
    }
    touch(event.node);
    let space = pendingSpace;
    pendingSpace = false;
    if (piece.startsWith(" ")) {
      piece = piece.slice(1);
      space = true;
    }
    // White space collapses as the page shows it: none at the start of a line or of a block
    // box (a flex item), and none where the text before already ended in a space (R25).
    if (!hasContent || atBoxStart || endsInSpace) space = false;
    piece = (space ? " " : "") + piece;
    // Wrap at a word so no line passes the limit; the space stays on the line it ends (R20).
    while (length + piece.length > MAX_LINE) {
      const cut = piece.lastIndexOf(" ", MAX_LINE - length - 1);
      if (cut < 0) {
        if (!hasContent) break; // one word longer than a line: not recorded, left whole
        closeLine("wrap");
        piece = piece.replace(/^ /, "");
        continue;
      }
      addText(piece.slice(0, cut + 1));
      touch(event.node);
      closeLine("wrap");
      piece = piece.slice(cut + 1);
    }
    if (piece !== "") {
      touch(event.node);
      addText(piece);
    }
  };

  const enter = (event: ElementEvent, index: number): void => {
    if (skipping > 0) {
      skipping++;
      return;
    }
    const { el, tag } = event;
    const role = event.node >= 0 ? nodes[event.node]!.role : event.role;
    const words = wordsFor(event, role, index);
    const atomic = role !== null && ATOMIC.has(role);
    const block = startsLine(event, role) || words.ownLines === true;

    if (block) closeLine("block");
    if (cssBlock(event) || atomic) pendingSpace = false;
    if (cssBlock(event)) atBoxStart = true;
    if (SPLITTING_TAGS.has(tag)) splitText();
    touch(event.node);

    if (role === "list" || tag === "dl") {
      lists.push({ ordered: tag === "ol", next: startOf(el), depth: lists.length + 1 });
    }

    if (words.entry?.length) {
      // White space between two inline elements that are both spoken is a part of its own (R22).
      if (pendingSpace && !atomic) {
        beforeAnything();
        parts.push({ text: " ", joins: false });
      }
      pendingSpace = false;
      say(words.entry);
      afterBlock = false;
    }
    if (words.repeat && words.entry) repeating.push(words.entry);
    if (words.content) {
      object(words.content);
      skipping = 1;
    }
    if (tag === "li" && role === "listitem") marker(el);
    if (words.entry?.length || words.ownLines) exits.set(el, words);
  };

  const exit = (event: ElementEvent): void => {
    if (skipping > 0 && --skipping > 0) return;
    const { el, tag } = event;
    const role = event.node >= 0 ? nodes[event.node]!.role : event.role;
    const words = exits.get(el);
    // Text after a spoken element, or after <em> or <strong>, is a part of its own (R21).
    if (SPLITTING_TAGS.has(tag) || words) splitText();
    if (startsLine(event, role) || words?.ownLines) closeLine("block");
    if (cssBlock(event)) {
      // Trailing white space in a block box is not shown (R25).
      const last = lastText();
      if (last) {
        last.text = last.text.replace(/ +$/, "");
        endsInSpace = false;
      }
      pendingSpace = false;
      afterBlock = true;
    }
    if (role === "list" || tag === "dl") lists.pop();
    if (words?.repeat) {
      repeating.pop();
      if (repeating.length === 0) repeatDue = false;
    }
    // "out of ..." waits for the next line with content, which it then starts (R17).
    if (words?.exit) parts.push({ text: words.exit, joins: false });
  };

  /** The next piece of text starts a part of its own. */
  const splitText = (): void => {
    const last = parts[parts.length - 1];
    if (last?.joins) parts.push({ text: "", joins: false });
  };

  /** A list item's marker is part of its text, as Chrome gives it (R8). */
  const marker = (li: Element): void => {
    const list = lists[lists.length - 1];
    if (!list) return;
    const style = (styleOf(li)?.getPropertyValue("list-style-type") ?? "").trim();
    if (style === "none") return;
    let mark: string;
    if (style === "decimal" || (style === "" && list.ordered)) {
      const value = Number.parseInt(li.getAttribute("value") ?? "", 10);
      if (Number.isFinite(value)) list.next = value;
      mark = `${list.next++}. `;
    } else if (style === "disc" || style === "circle" || style === "square") {
      mark = { disc: "• ", circle: "◦ ", square: "▪ " }[style];
    } else if (style === "") {
      const depth = lists.filter((l) => !l.ordered).length;
      mark = depth <= 1 ? "• " : depth === 2 ? "◦ " : "▪ ";
    } else {
      return; // a marker style the recording does not cover
    }
    addText(mark);
  };

  const wordsFor = (event: ElementEvent, role: string | null, index: number): Words => {
    const { el, tag } = event;
    const name = event.node >= 0 ? nodes[event.node]!.name : "";
    const named = name !== "" ? [name] : [];

    if (role !== null && LANDMARKS[role]) return { entry: [...named, LANDMARKS[role]] }; // R1
    if (tag === "figcaption") return { entry: ["caption"], exit: "out of caption" }; // R9
    if (tag === "dl") return { entry: ["list", `with ${countItems(events, index)} items`], exit: "out of list" }; // R8

    switch (role) {
      case "region": // R2
        if (!name) return {};
        // R26: a region named by a heading inside it. The heading is read as content, so the
        // name is not said twice.
        return { entry: labelledFromInside(el) ? ["region"] : [name, "region"], exit: "out of region" };
      case "group": {
        // R13: a fieldset's legend is read as text, so the name is not said twice.
        if (tag === "fieldset" && hasLegend(el)) return { entry: ["grouping"], exit: "out of grouping" };
        return name ? { entry: [name, "grouping"], exit: "out of grouping" } : {}; // R2
      }
      case "heading": // R3
        return { entry: ["heading", `level ${nodes[event.node]?.level ?? 2}`], repeat: true };
      case "link": {
        // R4
        const entry = [...(isSamePage(el) ? ["same page"] : []), "link", ...(el.getAttribute("aria-current") === "page" ? ["current page"] : [])];
        // A link named by aria-label: its name in place of its content. Not recorded.
        return hasAuthorLabel(el) ? { entry, content: named } : { entry };
      }
      case "button":
        return { entry: buttonWords(el, tag), content: name ? [name] : [" "] }; // R5
      case "img": // R6, R7
        return name ? { entry: ["graphic"], content: [name] } : { entry: [MISSING_ALT[0]!], content: [MISSING_ALT[1]!] };
      case "separator":
        return { entry: ["separator"], content: [], ownLines: true }; // R9
      case "blockquote":
        return { entry: ["block quote"], exit: "out of block quote" };
      case "figure":
        return { entry: ["figure"], exit: "out of figure" };
      case "list":
        return { entry: ["list", `with ${countItems(events, index)} items`], exit: "out of list" }; // R8
      case "textbox":
      case "searchbox":
        return fieldWords(el, tag, name);
      case "checkbox":
      case "radio": {
        // R12
        const checked = (el as HTMLInputElement).checked === true || el.getAttribute("aria-checked") === "true";
        if (el.getAttribute("aria-checked") === "mixed") unrecorded.add(`${role} (mixed)`);
        return { entry: [role === "checkbox" ? "check box" : "radio button", checked ? "checked" : "not checked"], content: named };
      }
      case "combobox": {
        if (tag !== "select") break;
        // R14
        const select = el as HTMLSelectElement;
        const chosen = (select.selectedOptions?.[0] ?? select.options?.[0])?.textContent?.replace(/\s+/g, " ").trim() ?? "";
        return { entry: [...labelOf(el, name), "combo box", "collapsed"], content: chosen ? [chosen] : [] };
      }
    }

    if (role === null || SILENT.has(role)) {
      // R15: an element with a click handler in the markup and no role.
      if ((role === null || role === "generic") && tag !== "label" && el.hasAttribute("onclick")) return { entry: ["clickable"] };
      return {};
    }
    unrecorded.add(role);
    return {};
  };

  const fieldWords = (el: Element, tag: string, name: string): Words => {
    const input = el as HTMLInputElement;
    const states = [
      ...(input.required === true || el.getAttribute("aria-required") === "true" ? ["required"] : []),
      ...(el.getAttribute("aria-invalid") === "true" ? ["invalid entry"] : []),
      ...(el.hasAttribute("readonly") || el.getAttribute("aria-readonly") === "true" ? ["read only"] : []),
    ];
    if (tag !== "input" && tag !== "textarea") {
      unrecorded.add("textbox (not an input)");
      return {};
    }
    const type = (el.getAttribute("type") ?? "text").toLowerCase();
    if (type === "password") {
      // Never put a password in the output; its wording is not recorded either.
      unrecorded.add("password field");
      return { entry: [...labelOf(el, name), "edit", ...states], content: [] };
    }
    const value = typeof input.value === "string" ? input.value : "";
    if (tag === "textarea") {
      // R11. A textarea with text in it is not recorded; its text is given as one part.
      return { entry: ["edit", ...states, "multi line"], content: value ? [value] : [], ownLines: true, exit: "out of edit" };
    }
    // R10: an empty field is one space, unless its placeholder is showing.
    const content = value ? [value] : el.hasAttribute("placeholder") ? [] : [" "];
    return { entry: [...labelOf(el, name), "edit", ...states], content };
  };

  /** A field's name is said unless a `<label>` beside it already reads as text (R10). */
  const labelOf = (el: Element, name: string): string[] => (name !== "" && !hasLabelWithText(el) ? [name] : []);

  events.forEach((event, index) => {
    if (event.type === "break") {
      if (skipping === 0) closeLine("break");
    } else if (event.type === "text") {
      if (skipping === 0) text(event);
    } else if (event.type === "enter") {
      enter(event, index);
    } else {
      exit(event);
    }
  });
  closeLine("end"); // exit words still waiting are dropped (R18)

  return { lines, unrecorded: [...unrecorded] };
}

/**
 * True when NVDA starts a new line at the element (R19, R23). A block box does. A flex container
 * does not, and neither does a flex item that Chrome gives no object of its own (a bare inline
 * element such as a `<span>`), so such items are read on one line with nothing between them.
 */
function startsLine(event: ElementEvent, role: string | null): boolean {
  const { display, parentDisplay } = event;
  if (display === "contents") return false;
  if (FLEX.has(parentDisplay)) return event.blockTag || (role !== null && !SILENT.has(role));
  if (GRID.has(parentDisplay)) return true;
  return CSS_BLOCK.has(display) && !FLEX.has(display);
}

function cssBlock(event: ElementEvent): boolean {
  return CSS_BLOCK.has(event.display) || FLEX.has(event.parentDisplay) || GRID.has(event.parentDisplay);
}

/** R5: the role word, then the states, in the order recorded. */
function buttonWords(el: Element, tag: string): string[] {
  const pressed = el.getAttribute("aria-pressed");
  const popup = el.getAttribute("aria-haspopup");
  const menu = popup === "menu" || popup === "true";
  const disabled = (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true";
  let expanded = el.getAttribute("aria-expanded");
  if (expanded === null && tag === "summary" && el.parentElement?.tagName.toLowerCase() === "details") {
    expanded = el.parentElement.hasAttribute("open") ? "true" : "false";
  }
  const toggle = pressed === "true" || pressed === "false";
  return [
    toggle ? "toggle button" : menu ? "menu button" : "button",
    ...(toggle ? [pressed === "true" ? "pressed" : "not pressed"] : []),
    ...(disabled ? ["unavailable"] : []),
    ...(expanded === "true" ? ["expanded"] : expanded === "false" ? ["collapsed"] : []),
    ...(menu ? ["subMenu"] : []),
  ];
}

function hasLegend(fieldset: Element): boolean {
  return Array.from(fieldset.children).some((child) => child.tagName.toLowerCase() === "legend");
}

/** R4: the link's address, without its fragment, is the document's own. Nothing is fetched. */
function isSamePage(link: Element): boolean {
  const href = link.getAttribute("href");
  if (href === null) return false;
  if (href.startsWith("#")) return true;
  try {
    const doc = link.ownerDocument;
    const target = new URL(href, doc.baseURI);
    const here = new URL(doc.URL);
    // R27: a link to the page itself with no fragment is "same page" too.
    return target.origin === here.origin && target.pathname === here.pathname && target.search === here.search;
  } catch {
    return false;
  }
}

/** True when every element `aria-labelledby` names is inside the element itself. */
function labelledFromInside(el: Element): boolean {
  const ids = (el.getAttribute("aria-labelledby") ?? "").trim().split(/\s+/).filter(Boolean);
  if (ids.length === 0) return false;
  const root = el.getRootNode() as Partial<Pick<Document, "getElementById">>;
  if (typeof root.getElementById !== "function") return false;
  const targets = ids.map((id) => root.getElementById!(id));
  return targets.every((target) => target !== null && el.contains(target));
}

function startOf(list: Element): number {
  const start = Number.parseInt(list.getAttribute("start") ?? "", 10);
  return Number.isFinite(start) ? start : 1;
}

/** R8: the items of the list entered at `index`, not counting those of lists inside it. */
function countItems(events: StreamEvent[], index: number): number {
  let depth = 0;
  let inner = 0;
  let count = 0;
  for (let i = index + 1; i < events.length; i++) {
    const event = events[i]!;
    if (event.type !== "enter" && event.type !== "exit") continue;
    const isList = event.role === "list" || event.tag === "dl";
    if (event.type === "enter") {
      const item = event.role === "listitem" || event.tag === "dt" || event.tag === "dd";
      if (item && inner === 0) count++;
      if (isList) inner++;
      depth++;
    } else {
      if (depth === 0) break; // the list's own exit
      depth--;
      if (isList) inner--;
    }
  }
  return count;
}
