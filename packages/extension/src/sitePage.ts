/**
 * The whole page re-built in the site's own look (SPEC-013). Every line NVDA is expected to say
 * is a row of three parts, under headings that say what each is:
 *
 *  - Status: "Expected, not heard yet", "Heard", "Heard differently", or "Not on the page".
 *  - NVDA said: its words. The role and state words NVDA adds are small chips; the rest is the
 *    text it read.
 *  - On your page: the line re-built as HTML, once, styled like the element it comes from.
 *
 * A line not heard yet is one faint line of text with no drawing, so the screen stays calm and
 * the row NVDA is on stands out. The drawing is made by the same code as the first re-built
 * page (mirrorPage.ts).
 *
 * Under the words of a row NVDA has said is the same thing re-built as HTML in the panel's plain
 * look, and beside it the expected line when the two differ, so a difference can be seen as
 * structure and not only read as words. It is always shown. A button to open it was tried and
 * taken out: moving the mouse to it makes NVDA read what is under the pointer, and those words
 * arrive here as speech and move the very row being looked at.
 *
 * The style values come from the page, which is not trusted: only a fixed list of properties is
 * set, one at a time, and none of them can name a file to load. No font or image is fetched.
 *
 * The container must be `inert`, as for the other re-built page: nothing in it can be focused,
 * clicked, or read by a screen reader, under the keyboard or under the mouse.
 */
import type { ContainerDifference } from "./follow";
import { mirrorPieces, type Piece } from "./mirror";
import { MirrorPage } from "./mirrorPage";
import { BOX_PROPERTIES, TEXT_PROPERTIES, type Look, type PageLook } from "./messages";

/** The largest type drawn in the narrow side panel; the full tab draws the page's own sizes. */
export const NARROW_FONT_CAP = 36;
/** Under this contrast the text cannot be read on its background, and the background is replaced. */
export const MIN_CONTRAST = 2;
/** The most rows kept for speech that matched no line. */
const MAX_UNEXPECTED = 2000;

/** A style value is used only when it cannot make the panel load or run anything. */
export function safe(value: string | undefined): string {
  if (value === undefined) return "";
  return /url\s*\(|expression\s*\(|[;{}<>\\]|@import/i.test(value) ? "" : value.trim();
}

/** The red, green, and blue of an `rgb()` or `rgba()` value, or null for any other notation. */
export function parseColor(value: string): [number, number, number] | null {
  const match = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(value.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** The WCAG contrast ratio of two colours, from 1 to 21. */
export function contrast(a: [number, number, number], b: [number, number, number]): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/**
 * The background to draw text on (AC-6). The page's own, unless the text cannot be read on it,
 * which happens when the page had an image or a gradient there: then black or white, whichever
 * the text shows better on. A colour this cannot parse is left as it is.
 */
export function readableBackground(text: string, background: string, fallback: string): string {
  const fg = parseColor(text);
  const bg = parseColor(background || fallback);
  if (!fg || !bg) return background;
  if (contrast(fg, bg) >= MIN_CONTRAST) return background;
  return contrast(fg, [0, 0, 0]) >= contrast(fg, [255, 255, 255]) ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)";
}

/** The names in a font-family list, without their quotes. */
export function families(list: string): string[] {
  return list.split(",").map((name) => name.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
}

const quoted = (name: string): string => (/^[a-z-]+$/i.test(name) ? name : `"${name.replace(/"/g, "")}"`);

export interface LookOptions {
  /** Fonts the page loaded itself: they are not in this page, so they are left out of the list. */
  webFonts: readonly string[];
  /** True in the side panel, where very large type is capped. */
  narrow: boolean;
  /** The panel's own background, for the contrast check when the page gave none. */
  panelBackground: string;
}

/** Give a cell the look of its line's element. @return the page's own fonts it could not use. */
export function applyLook(cell: HTMLElement, look: Look, options: LookOptions): string[] {
  const missing: string[] = [];
  for (const property of TEXT_PROPERTIES) {
    let value = safe(look.text[property]);
    if (value === "") continue;
    if (property === "font-family") {
      const own = new Set(options.webFonts.map((name) => name.toLowerCase()));
      const names = families(value);
      if (names[0] && own.has(names[0].toLowerCase())) missing.push(names[0]);
      // The panel's own font is last, so there is always one to draw with.
      value = [...names.filter((name) => !own.has(name.toLowerCase())).map(quoted), "system-ui", "sans-serif"].join(", ");
    }
    if (property === "font-size" && options.narrow) {
      const size = parseFloat(value);
      if (Number.isFinite(size) && size > NARROW_FONT_CAP) value = `${NARROW_FONT_CAP}px`;
    }
    cell.style.setProperty(property, value);
  }
  // Text in a box with a fill of its own sits on that fill, so the colour behind the box is
  // not what it has to be read on.
  const filled = look.box !== undefined && parseColor(look.box["background-color"] ?? "") !== null && !/,\s*0(?:\.0+)?\s*\)$/.test(look.box["background-color"] ?? "");
  const background = safe(filled ? look.background : readableBackground(look.text["color"] ?? "", look.background, options.panelBackground));
  if (background !== "") cell.style.setProperty("background-color", background);

  // A link or control drawn as a box on the page is a box here too.
  const control = look.box ? cell.querySelector<HTMLElement>("a, button, input, select, textarea") : null;
  if (control && look.box) {
    for (const property of BOX_PROPERTIES) {
      const value = safe(look.box[property]);
      if (value === "") continue;
      // One border on the page stands for all four here.
      if (property.startsWith("border-top-")) control.style.setProperty(property.replace("border-top-", "border-"), value);
      else control.style.setProperty(property, value);
    }
    control.classList.add("boxed");
  }
  return missing;
}

/** The words of the status column. */
export const STATUS = {
  predicted: "Expected, not heard yet",
  heard: "Heard",
  differs: "Heard differently",
  unexpected: "Not on the page",
  here: "NVDA is here",
  /** The current row's mark while NVDA is reading something that is not the page. */
  was: "NVDA was here",
} as const;

/** The band's words: how many utterances were not about the page, and the last of them. */
export function bandText(count: number, tag: string, words: string): string {
  return `Not about your page: ${count}. Last: ${tag}, "${words}". All of them are in "Words only".`;
}

/** The column headings. */
export const HEADINGS = ["Status", "NVDA said", "On your page"] as const;

/**
 * The labels inside a heard row's middle column. Three things are kept apart and each says what
 * it is: NVDA's own words, the words that were expected, and a drawing. The drawing is made
 * from words; it is not a third set of words, and it is not the expectation.
 */
export const PARTS = {
  said: "NVDA said",
  expected: "Expected",
  /** Beside "Expected": NVDA's words and the expected ones are the same. */
  same: "same words",
  /** Beside "Expected": they are not. */
  differs: "differs",
  /** Words NVDA said that have nothing to draw, such as leaving a list. */
  notDrawn: "Not drawn",
  /** Beside "Expected": the same, apart from a landmark or list announced on another line. */
  sameApart: "same words, apart from where a container is announced",
  missing: "Expected here and not said",
  added: "Said here and not expected",
  why: "NVDA announces a landmark, list, or table on the line where you enter it. Moving up the page, that is another line than moving down. The expected words are for moving down.",
  visited: '"visited" is not compared: NVDA says it for a link you have opened before, which the page cannot show.',
} as const;

/** True when NVDA said "visited" in an utterance. */
export function saidVisited(parts: readonly string[]): boolean {
  return parts.some((part) => part.trim().toLowerCase().split(/\s+/).includes("visited"));
}

/** The labels of the drawings. The second is shown only when the words differ. */
export const DRAWN = {
  said: "NVDA's words drawn as HTML",
  expected: "Expected words drawn as HTML",
} as const;

/** The words of an utterance that the drawing has no shape for. */
export function notDrawn(pieces: readonly Piece[]): string[] {
  return pieces.flatMap((piece) => (piece.kind === "exit" ? [`out of ${piece.label}`] : []));
}

interface Row {
  el: HTMLElement;
  status: HTMLElement;
  /** The middle column: NVDA's words. */
  words: HTMLElement;
  expected: string;
  expectedParts: readonly string[];
}

export class SitePage {
  private readonly doc: Document;
  private rows: Row[] = [];
  private current: HTMLElement | null = null;
  private unexpectedCount = 0;
  /** Under the headings: what NVDA said that was not about the page (SPEC-014 AC-10). */
  private band: HTMLElement | null = null;
  private asides = 0;
  private isAway = false;
  /** The page's own fonts that could not be used, for the note under the controls. */
  missingFonts: string[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly narrow: () => boolean = () => false,
  ) {
    this.doc = root.ownerDocument;
  }

  get count(): number {
    return this.rows.length;
  }

  clear(): void {
    this.root.replaceChildren();
    this.rows = [];
    this.current = null;
    this.unexpectedCount = 0;
    this.missingFonts = [];
    this.band = null;
    this.asides = 0;
    this.isAway = false;
  }

  /** Draw every expected line as a faint, one-line row under the headings. Replaces what was shown. */
  show(lines: ReadonlyArray<{ text: string; parts: readonly string[] }>, look: PageLook | undefined): void {
    this.clear();
    const head = this.doc.createElement("div");
    head.className = "head";
    for (const heading of HEADINGS) head.append(this.piece("div", "", heading));
    this.band = this.piece("p", "band", "");
    this.band.hidden = true;
    head.append(this.band);
    this.root.append(head);

    const view = this.doc.defaultView;
    const options: LookOptions = {
      webFonts: look?.webFonts ?? [],
      narrow: this.narrow(),
      panelBackground: (view && view.getComputedStyle(this.doc.body).backgroundColor) || "rgb(255, 255, 255)",
    };
    const missing = new Set<string>();
    lines.forEach((line, index) => {
      const row = this.row(line.parts);
      this.predicted(row, line.text);
      const lineLook = look?.lines[index];
      if (lineLook) for (const name of applyLook(row.el.lastElementChild as HTMLElement, lineLook, options)) missing.add(name);
      this.root.append(row.el);
      this.rows.push({ ...row, expected: line.text, expectedParts: line.parts });
    });
    this.missingFonts = [...missing];
  }

  /** Every row back to not heard, and the rows added for unmatched speech removed. */
  reset(): void {
    for (const el of Array.from(this.root.querySelectorAll(".row.unexpected"))) el.remove();
    this.unexpectedCount = 0;
    this.current = null;
    this.isAway = false;
    for (const row of this.rows) this.predicted(row, row.expected);
    this.asides = 0;
    if (this.band) {
      this.band.textContent = "";
      this.band.hidden = true;
    }
  }

  /**
   * NVDA said something that was not about the page. It gets no row and moves nothing: the
   * band under the headings counts it and shows the last one. The words are text, never markup.
   */
  elsewhere(parts: readonly string[], tag: string): void {
    if (!this.band) return;
    this.asides++;
    const words = parts.map((part) => part.trim()).filter(Boolean).join(" ");
    this.band.textContent = bandText(this.asides, tag, words);
    this.band.hidden = false;
  }

  /**
   * NVDA is reading something that is not the page (true), or the page again (false). The
   * current row stays where it is; only its mark changes (AC-11).
   */
  away(on: boolean): void {
    this.isAway = on;
    if (!this.current) return;
    this.current.classList.toggle("away", on);
    const mark = this.current.querySelector(".here");
    if (mark) mark.textContent = on ? STATUS.was : STATUS.here;
  }

  /**
   * NVDA said the line at `index`. Its row opens: the status says so, the words are NVDA's own,
   * and the drawing is shown. `expected` is given when NVDA's words differ from the predicted
   * ones, and is then kept under them.
   * @return the row, for bringing into view
   */
  heard(index: number, parts: readonly string[], expected?: string, context?: ContainerDifference): HTMLElement | null {
    const row = this.rows[index];
    if (!row) return null;
    row.el.className = expected === undefined ? "row heard" : "row heard differs";
    this.state(row, expected === undefined ? STATUS.heard : STATUS.differs);
    row.words.replaceChildren();
    this.say(row.words, parts);
    // The expected words are always written out, with a plain verdict, so a row never leaves
    // the reader to guess whether the two were the same.
    const differs = expected !== undefined;
    const label = this.piece("div", "part", PARTS.expected);
    const verdict = differs ? PARTS.differs : context ? PARTS.sameApart : PARTS.same;
    label.append(" ", this.piece("span", differs ? "verdict differs" : "verdict same", verdict));
    row.words.append(label, this.piece("div", "expected-words", row.expected));
    if (context && !differs) {
      // Heard: the words matched. Only a container was announced on another line, and why.
      const note = this.piece("div", "context", "");
      if (context.missing.length > 0) note.append(this.piece("div", "", `${PARTS.missing}: ${context.missing.join(", ")}.`));
      if (context.added.length > 0) note.append(this.piece("div", "", `${PARTS.added}: ${context.added.join(", ")}.`));
      note.append(this.piece("div", "why", PARTS.why));
      row.words.append(note);
    }
    // "visited" shows among NVDA's words and is left out of the comparison: say so.
    if (saidVisited(parts)) row.words.append(this.piece("div", "context visited", PARTS.visited));
    this.html(row.words, parts, differs ? row.expectedParts : undefined);
    this.setCurrent(row);
    return row.el;
  }

  /** NVDA said something that is no line of the page: a row of its own after the current one. */
  unexpected(parts: readonly string[]): HTMLElement {
    // No drawing: there is no element on the page to take a look from.
    const row = this.row([]);
    row.el.className = "row unexpected";
    this.state(row, STATUS.unexpected);
    row.words.replaceChildren();
    this.say(row.words, parts);
    // No line of the page was expected to say this, so there is no "Expected" part.
    this.html(row.words, parts, undefined);
    const head = this.root.querySelector(".head");
    if (this.current) this.current.after(row.el);
    else if (head) head.after(row.el);
    else this.root.prepend(row.el);
    this.setCurrent(row);
    if (++this.unexpectedCount > MAX_UNEXPECTED) {
      this.root.querySelector(".row.unexpected:not(.current)")?.remove();
      this.unexpectedCount--;
    }
    return row.el;
  }

  /** One row NVDA is on at a time: it carries the mark and the words that say so. */
  private setCurrent(row: { el: HTMLElement; status: HTMLElement }): void {
    if (this.current) {
      this.current.classList.remove("current", "away");
      this.current.querySelector(".here")?.remove();
    }
    // A row is marked because NVDA read the page: it is here again.
    this.isAway = false;
    this.current = row.el;
    row.el.classList.add("current");
    row.status.prepend(this.piece("span", "here", STATUS.here));
  }

  /** The row's status word. "NVDA is here" is added before it for the current row. */
  private state(row: { status: HTMLElement }, text: string): void {
    row.status.replaceChildren(this.piece("span", "state", text));
  }

  /** A line not heard yet: the status, and its expected words as one line of plain text. */
  private predicted(row: { el: HTMLElement; status: HTMLElement; words: HTMLElement }, expected: string): void {
    row.el.className = "row predicted";
    this.state(row, STATUS.predicted);
    row.words.replaceChildren(expected);
  }

  /** NVDA's words in the middle column: what it adds as chips, what it read as text. */
  private say(into: HTMLElement, parts: readonly string[]): void {
    const words = this.piece("div", "said-words", "");
    for (const piece of mirrorPieces(parts)) this.said(words, piece);
    into.append(this.piece("div", "part", PARTS.said), words);
  }

  /**
   * NVDA's words re-built as HTML under them, by the same code as the first re-built page, and
   * the expected line beside it when the two differ.
   */
  private html(into: HTMLElement, parts: readonly string[], expectedParts: readonly string[] | undefined): void {
    const drawn = this.piece("div", "drawn", "");
    const draw = (label: string, from: readonly string[]): void => {
      const pieces = mirrorPieces(from);
      const part = this.piece("div", "page-html", "");
      // Always labelled: a drawing with no label was taken for the expectation.
      part.append(this.piece("div", "label", label));
      new MirrorPage(part).add(pieces);
      const left = notDrawn(pieces);
      if (left.length > 0) part.append(this.piece("div", "not-drawn", `${PARTS.notDrawn}: ${left.join(", ")}`));
      drawn.append(part);
    };
    draw(DRAWN.said, parts);
    if (expectedParts) draw(DRAWN.expected, expectedParts);
    into.append(drawn);
  }

  private said(into: HTMLElement, piece: Piece): void {
    const chip = (text: string): void => {
      if (text !== "") into.append(this.piece("span", "chip", text), " ");
    };
    const text = (value: string, missing?: string): void => {
      if (value !== "") into.append(this.piece("span", "name", value), " ");
      else if (missing) into.append(this.piece("mark", "", missing), " ");
    };
    switch (piece.kind) {
      case "landmark":
        text(piece.name);
        chip(`${piece.label} landmark`);
        break;
      case "enter":
        text(piece.name);
        chip(piece.label);
        chip(piece.detail);
        break;
      case "exit":
        chip(`out of ${piece.label}`);
        break;
      case "heading":
        chip(piece.level > 0 ? `heading level ${piece.level}` : "heading");
        for (const inner of piece.content) this.said(into, inner);
        break;
      case "link":
        chip("link");
        piece.states.forEach(chip);
        if (piece.graphic) chip("graphic");
        text(piece.text, "no text");
        break;
      case "button":
        chip(piece.label);
        piece.states.forEach(chip);
        text(piece.text, "no name");
        break;
      case "image":
        // An image with no alt is announced in NVDA's own words for it.
        chip(piece.missing ? "Unlabelled graphic" : "graphic");
        text(piece.text, piece.missing ? "no alt" : "no name");
        if (piece.hint) text(piece.hint);
        break;
      case "field":
        text(piece.name, "no name");
        chip(piece.label);
        piece.states.forEach(chip);
        text(piece.value);
        break;
      case "toggle":
        chip(piece.label);
        chip(piece.checked === null ? "half checked" : piece.checked ? "checked" : "not checked");
        piece.states.forEach(chip);
        text(piece.text, "no name");
        break;
      case "separator":
        chip("separator");
        break;
      case "note":
        chip(piece.text);
        break;
      default:
        text(piece.text);
    }
  }

  private row(parts: readonly string[]): { el: HTMLElement; status: HTMLElement; words: HTMLElement } {
    const el = this.doc.createElement("div");
    const status = this.piece("div", "status", "");
    const words = this.piece("div", "words", "");
    const cell = this.piece("div", "cell", "");
    new MirrorPage(cell).add(mirrorPieces(parts));
    // NVDA's word tags are in the middle column. A row with nothing else (a landmark on its
    // own) keeps them, so the cell is not empty.
    const rest = cell.cloneNode(true) as HTMLElement;
    for (const tag of Array.from(rest.querySelectorAll(".said"))) tag.remove();
    const empty = (rest.textContent ?? "").trim() === "" && !rest.querySelector("a, button, input, select, textarea, hr, mark, .image");
    if (empty) cell.classList.add("only-said");
    el.append(status, words, cell);
    return { el, status, words };
  }

  private piece(tag: string, className: string, text: string): HTMLElement {
    const el = this.doc.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    return el;
  }
}
