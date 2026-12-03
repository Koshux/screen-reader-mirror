/**
 * The mirror as HTML (SPEC-011): what NVDA said, re-built as a page. A heading it announced
 * becomes a real heading element, a link a real link, a list a real list with its items, a
 * button a real button, a field a real field holding its value. With no style sheet of its
 * own, it looks like the page with its CSS removed, which is close to what a screen reader
 * user is given.
 *
 * Everything is built from NVDA's words (see mirror.ts). Text is set as text, never parsed as
 * HTML. The container must be `inert`, so that nothing in the re-built page can be focused,
 * clicked, or read by a screen reader: NVDA reading its own output back would feed this view
 * for ever. The plain list of words is the accessible form of the same content.
 */
import type { Piece } from "./mirror";

/** The elements that hold the containers NVDA announces on entry and leaves with "out of ...". */
const CONTAINER_TAGS: Readonly<Record<string, string>> = {
  list: "ul",
  region: "section",
  grouping: "fieldset",
  "block quote": "blockquote",
  figure: "figure",
  caption: "figcaption",
  table: "div",
  article: "article",
  "tool bar": "div",
  menu: "div",
  "tree view": "div",
};

/** A landmark's element, by the word NVDA uses for it. */
const LANDMARK_TAGS: Readonly<Record<string, string>> = {
  banner: "header",
  navigation: "nav",
  main: "main",
  complementary: "aside",
  search: "search",
  "content info": "footer",
  form: "form",
};

interface Open {
  el: HTMLElement;
  /** What NVDA called it: "list", "region", or "landmark". */
  label: string;
}

export class MirrorPage {
  private readonly doc: Document;
  private readonly root: HTMLElement;
  private stack: Open[] = [];
  /** How many utterances have been added. */
  count = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.doc = root.ownerDocument;
  }

  clear(): void {
    this.root.replaceChildren();
    this.stack = [];
    this.count = 0;
  }

  /**
   * Add one utterance that was not about the page (SPEC-014 AC-9): its words only, marked with
   * what it was about. Nothing is drawn for it, and it opens or closes nothing.
   */
  aside(parts: readonly string[], tag: string): HTMLElement {
    this.count++;
    const line = this.doc.createElement(this.inList() ? "li" : "p");
    line.className = "aside";
    const label = this.doc.createElement("span");
    label.className = "tag";
    label.textContent = tag;
    line.append(label, " ", parts.map((part) => part.trim()).filter(Boolean).join(" "));
    this.parent().append(line);
    return line;
  }

  /**
   * Add one utterance. Returns the elements it created, so a caller can mark or scroll to
   * them. An utterance usually makes one block: a paragraph, a heading, or a list item.
   */
  add(pieces: readonly Piece[]): HTMLElement[] {
    this.count++;
    const made: HTMLElement[] = [];
    /** The paragraph or list item the utterance's inline content goes into, made when needed. */
    let line: HTMLElement | null = null;
    const lineFor = (): HTMLElement => {
      if (!line) {
        line = this.doc.createElement(this.inList() ? "li" : "p");
        this.parent().append(line);
        made.push(line);
      }
      return line;
    };

    for (const piece of pieces) {
      switch (piece.kind) {
        case "landmark": {
          // NVDA says nothing on leaving a landmark, so a new one closes whatever is open.
          this.stack = [];
          const el = this.doc.createElement(LANDMARK_TAGS[piece.label] ?? "section");
          el.className = "landmark";
          el.append(this.said([piece.name, `${piece.label} landmark`].filter(Boolean).join(", "), "div"));
          this.root.append(el);
          this.stack.push({ el, label: "landmark" });
          made.push(el);
          line = null;
          break;
        }
        case "enter": {
          const el = this.doc.createElement(CONTAINER_TAGS[piece.label] ?? "div");
          const words = [piece.name, piece.label, piece.detail].filter(Boolean).join(", ");
          // Inside a list, what opens belongs to the item being read: a list in a list is
          // inside the outer list's item, as in the page.
          let holder = this.parent();
          if (this.inList()) {
            const item = line ?? (holder.lastElementChild?.tagName === "LI" ? (holder.lastElementChild as HTMLElement) : null);
            holder = item ?? holder.appendChild(this.doc.createElement("li"));
          }
          if (piece.label === "list") {
            // The size is said before the list; a list holds only its items.
            holder.append(this.said(words, "div"));
            holder.append(el);
          } else if (piece.label === "grouping") {
            const legend = this.doc.createElement("legend");
            legend.append(this.said(words, "span"));
            el.append(legend);
            holder.append(el);
          } else {
            el.append(this.said(words, "div"));
            holder.append(el);
          }
          this.stack.push({ el, label: piece.label });
          made.push(el);
          line = null;
          break;
        }
        case "exit": {
          // Close back to the nearest container NVDA says it left. If none is open (the
          // reading started inside it, or it is not a container we draw), nothing closes.
          const at = this.lastIndexOf(piece.label);
          if (at >= 0) this.stack.length = at;
          line = null;
          break;
        }
        case "heading": {
          const level = piece.level >= 1 && piece.level <= 6 ? piece.level : 0;
          const el = this.doc.createElement(level ? `h${level}` : "p");
          if (!level) el.className = "heading";
          for (const inner of piece.content) this.inline(el, inner);
          el.append(" ", this.said(level ? `heading ${level}` : "heading", "small"));
          // Inside a list the heading belongs to its item.
          if (this.inList()) lineFor().append(el);
          else {
            this.parent().append(el);
            made.push(el);
          }
          break;
        }
        case "separator": {
          const el = this.doc.createElement("hr");
          this.parent().append(el);
          made.push(el);
          line = null;
          break;
        }
        default:
          this.inline(lineFor(), piece);
      }
    }
    return made;
  }

  /** One inline piece, appended to a paragraph, list item, or heading. */
  private inline(into: HTMLElement, piece: Piece): void {
    const doc = this.doc;
    if (into.childNodes.length > 0) into.append(" ");
    switch (piece.kind) {
      case "text":
        into.append(piece.text);
        break;
      case "link": {
        const a = doc.createElement("a");
        a.href = "#";
        a.textContent = piece.text;
        into.append(a, " ", this.said(["link", ...piece.states].join(", "), "small"));
        if (piece.text === "") into.append(" ", this.flag("no text"));
        break;
      }
      case "button": {
        const button = doc.createElement("button");
        button.type = "button";
        button.textContent = piece.text;
        if (piece.states.includes("unavailable")) button.disabled = true;
        into.append(button, " ", this.said([piece.label, ...piece.states].join(", "), "small"));
        if (piece.text === "") into.append(" ", this.flag("no name"));
        break;
      }
      case "image": {
        const img = doc.createElement("span");
        img.className = piece.missing ? "image missing" : "image";
        img.textContent = piece.missing ? "image" : piece.text;
        into.append(img, " ", this.said("graphic", "small"));
        if (piece.missing) into.append(" ", this.flag("no alt"));
        else if (piece.text === "") into.append(" ", this.flag("no name"));
        break;
      }
      case "field": {
        const label = doc.createElement("label");
        if (piece.name) label.append(piece.name, " ");
        let control: HTMLElement;
        if (piece.label === "combo box") {
          const select = doc.createElement("select");
          const option = doc.createElement("option");
          option.textContent = piece.value;
          select.append(option);
          control = select;
        } else if (piece.states.includes("multi line")) {
          const area = doc.createElement("textarea");
          area.value = piece.value;
          area.rows = 2;
          control = area;
        } else {
          const input = doc.createElement("input");
          input.type = "text";
          input.value = piece.value;
          control = input;
        }
        label.append(control);
        into.append(label, " ", this.said([piece.label, ...piece.states].join(", "), "small"));
        if (piece.name === "") into.append(" ", this.flag("no name"));
        break;
      }
      case "toggle": {
        const label = doc.createElement("label");
        const input = doc.createElement("input");
        input.type = piece.label === "radio button" ? "radio" : "checkbox";
        input.checked = piece.checked === true;
        input.indeterminate = piece.checked === null;
        label.append(input, " ", piece.text);
        const state = piece.checked === null ? "half checked" : piece.checked ? "checked" : "not checked";
        into.append(label, " ", this.said([piece.label, state, ...piece.states].join(", "), "small"));
        if (piece.text === "") into.append(" ", this.flag("no name"));
        break;
      }
      case "note":
        into.append(this.said(piece.text, "small"));
        break;
      case "heading":
        // A heading inside a heading is not something NVDA says; keep its words.
        for (const inner of piece.content) this.inline(into, inner);
        break;
      default:
        break;
    }
  }

  /** NVDA's own words about a thing ("heading 2", "link, same page"), shown small beside it. */
  private said(words: string, tag: "small" | "div" | "span"): HTMLElement {
    const el = this.doc.createElement(tag);
    el.className = "said";
    el.textContent = words;
    return el;
  }

  private flag(text: string): HTMLElement {
    const el = this.doc.createElement("mark");
    el.textContent = text;
    return el;
  }

  private parent(): HTMLElement {
    return this.stack[this.stack.length - 1]?.el ?? this.root;
  }

  private inList(): boolean {
    return this.stack[this.stack.length - 1]?.label === "list";
  }

  private lastIndexOf(label: string): number {
    for (let i = this.stack.length - 1; i >= 0; i--) if (this.stack[i]!.label === label) return i;
    return -1;
  }
}
