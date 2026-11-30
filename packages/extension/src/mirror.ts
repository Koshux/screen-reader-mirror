/**
 * The mirror drawing of live speech (SPEC-011): turns what NVDA said into the pieces of a
 * re-built page, a heading drawn as a heading, a button as a button, so the panel can show
 * what the screen reader presents and not only its words.
 *
 * Everything here comes from the words alone. Nothing is read from the page. The role and
 * state words are NVDA's English ones, as recorded for SPEC-009 and seen in the operator's logs;
 * an announcement that is not one of them is drawn as plain text, never guessed at.
 */

export type Piece =
  /** A landmark starts: "main landmark", with its name when NVDA gave one. */
  | { kind: "landmark"; label: string; name: string }
  /** A named container starts: region, grouping, list, block quote, figure, caption, table. */
  | { kind: "enter"; label: string; name: string; detail: string }
  /** A container ends: "out of list". */
  | { kind: "exit"; label: string }
  | { kind: "heading"; level: number; content: Piece[] }
  | { kind: "link"; text: string; states: string[] }
  | { kind: "button"; text: string; label: string; states: string[] }
  | { kind: "image"; text: string; missing: boolean }
  | { kind: "field"; label: string; name: string; value: string; states: string[] }
  | { kind: "toggle"; label: string; text: string; checked: boolean | null; states: string[] }
  | { kind: "separator" }
  /** A word NVDA adds that stands alone: "clickable". */
  | { kind: "note"; text: string }
  | { kind: "text"; text: string };

const LANDMARK = /^(.+) landmark$/;
const EXIT = /^out of (.+)$/;
const LEVEL = /^level (\d+)$/;
const ITEMS = /^with (\d+) items?$/;
const TABLE_SIZE = /^with (\d+) rows? and (\d+) columns?$/;

/** Containers that say their role on entry and "out of ..." on exit. */
const CONTAINERS = new Set(["region", "grouping", "list", "block quote", "figure", "caption", "table", "article", "tool bar", "menu", "tree view"]);
/** These take the announcement before them as their name ("Foxtrot named", "region"). */
const NAMED_BEFORE = new Set(["region", "grouping", "tool bar", "table"]);
const BUTTONS = new Set(["button", "toggle button", "menu button", "split button"]);
const FIELDS = new Set(["edit", "combo box", "spin button", "slider"]);
const TOGGLES = new Set(["check box", "radio button", "switch"]);

/** Words that come before "link" and describe it. */
const LINK_BEFORE = new Set(["visited", "same page"]);
/** States NVDA says after a role word. */
const STATES = new Set([
  "collapsed", "expanded", "pressed", "not pressed", "unavailable", "subMenu", "required", "invalid entry", "read only", "multi line",
  "has auto complete", "editable", "current page", "selected", "not selected", "focused", "has details", "has popup",
]);
const CHECKED = new Map<string, boolean | null>([["checked", true], ["not checked", false], ["half checked", null]]);

const MISSING_ALT = "Unlabelled graphic";
/** Chrome's hint after an image with no alt; a sentence, so it is matched by its start. */
const MISSING_ALT_HINT = /^To get missing image descriptions/;

const clean = (part: string): string => part.replace(/\s+/g, " ").trim();

/**
 * The pieces one utterance draws, in order. `parts` are NVDA's separate announcements for one
 * thing it said (one press of the Down Arrow, one Tab, one message).
 */
export function mirrorPieces(parts: readonly string[]): Piece[] {
  // A blank announcement is kept: NVDA says one for a control with nothing in it (a button
  // with no name, an empty field), and that tells the control from the text after it.
  const words = parts.map(clean);
  return parseFrom(words, 0, words.length);
}

function parseFrom(words: string[], from: number, to: number): Piece[] {
  const out: Piece[] = [];
  let i = from;
  /** The last piece when it is plain text nothing has claimed yet. */
  const takeText = (): string => {
    const last = out[out.length - 1];
    if (last?.kind !== "text") return "";
    out.pop();
    return last.text;
  };
  const isWord = (word: string | undefined): boolean =>
    word !== undefined &&
    (LANDMARK.test(word) || EXIT.test(word) || CONTAINERS.has(word) || BUTTONS.has(word) || FIELDS.has(word) || TOGGLES.has(word) ||
      STATES.has(word) || LINK_BEFORE.has(word) || CHECKED.has(word) || LEVEL.test(word) || ITEMS.test(word) ||
      word === "heading" || word === "link" || word === "graphic" || word === "separator" || word === "clickable" || word === MISSING_ALT);
  /** The states that follow position `i`, consumed. */
  const states = (): string[] => {
    const found: string[] = [];
    while (i < to && STATES.has(words[i]!)) found.push(words[i++]!);
    return found;
  };
  /**
   * The control's own content: the next announcement when it is not one of NVDA's words. When
   * there is none, the text said just before it is its name (the order NVDA uses on Tab). A
   * blank announcement means the control is empty, and nothing is borrowed.
   */
  const content = (): string => {
    if (i < to && words[i] === "") {
      i++;
      return "";
    }
    if (i < to && !isWord(words[i])) return words[i++]!;
    return takeText();
  };
  /** A value after a field: the next announcement only, never the text before. */
  const value = (): string => (i < to && !isWord(words[i]) ? words[i++]! : "");

  while (i < to) {
    const word = words[i++]!;
    if (word === "") continue;
    const landmark = LANDMARK.exec(word);
    const exit = EXIT.exec(word);
    if (landmark) {
      out.push({ kind: "landmark", label: landmark[1]!, name: takeText() });
    } else if (exit) {
      out.push({ kind: "exit", label: exit[1]! });
    } else if (word === "heading") {
      const level = LEVEL.exec(words[i] ?? "");
      if (level) i++;
      // The rest of what was said is the heading's own line: text, a link, a graphic.
      out.push({ kind: "heading", level: level ? Number(level[1]) : 0, content: parseFrom(words, i, to) });
      i = to;
    } else if (word === "link" || LINK_BEFORE.has(word)) {
      const before: string[] = [];
      let at = i - 1;
      while (at < to && LINK_BEFORE.has(words[at]!)) before.push(words[at++]!);
      if (words[at] !== "link") {
        out.push({ kind: "text", text: word }); // "visited" or "same page" said on its own
        continue;
      }
      i = at + 1;
      const after = states();
      // A link around an image says "link", "graphic", then the image's name.
      if (words[i] === "graphic") i++;
      const text = content();
      out.push({ kind: "link", text, states: [...before, ...after, ...states()] });
    } else if (BUTTONS.has(word)) {
      const found = states();
      const text = content();
      out.push({ kind: "button", label: word, text, states: [...found, ...states()] });
    } else if (word === "graphic") {
      out.push({ kind: "image", text: content(), missing: false });
    } else if (word === MISSING_ALT) {
      if (i < to && MISSING_ALT_HINT.test(words[i]!)) i++;
      out.push({ kind: "image", text: "", missing: true });
    } else if (FIELDS.has(word)) {
      const name = takeText();
      const found = states();
      out.push({ kind: "field", label: word, name, value: value(), states: [...found, ...states()] });
    } else if (TOGGLES.has(word)) {
      const found = states();
      let checked: boolean | null = false;
      let said = false;
      if (i < to && CHECKED.has(words[i]!)) {
        checked = CHECKED.get(words[i++]!) ?? null;
        said = true;
      }
      const text = content();
      out.push({ kind: "toggle", label: word, text, checked: said ? checked : false, states: [...found, ...states()] });
    } else if (CONTAINERS.has(word)) {
      const name = NAMED_BEFORE.has(word) ? takeText() : "";
      const size = ITEMS.exec(words[i] ?? "") ?? TABLE_SIZE.exec(words[i] ?? "");
      out.push({ kind: "enter", label: word, name, detail: size ? words[i++]! : "" });
    } else if (word === "separator") {
      out.push({ kind: "separator" });
    } else if (word === "clickable") {
      out.push({ kind: "note", text: word });
    } else {
      // Plain text, and any announcement that is not a word this file knows. Adjacent pieces
      // of text in one utterance are one line.
      const last = out[out.length - 1];
      if (last?.kind === "text") last.text += ` ${word}`;
      else out.push({ kind: "text", text: word });
    }
  }
  return out;
}

/**
 * How deep in containers the drawing is after these pieces, given the depth before them. Lists,
 * regions, groups, quotes, and figures indent what is inside them; "out of ..." ends that.
 * Landmarks do not nest in speech (NVDA says nothing on leaving one), so they do not indent.
 */
export function depthAfter(depth: number, pieces: readonly Piece[]): number {
  for (const piece of pieces) {
    if (piece.kind === "enter") depth++;
    else if (piece.kind === "exit" && CONTAINERS.has(piece.label)) depth = Math.max(0, depth - 1);
    else if (piece.kind === "landmark") depth = 0;
  }
  return depth;
}

/** The depth at which a row of these pieces is drawn: exits at its start come first. */
export function depthFor(depth: number, pieces: readonly Piece[]): number {
  for (const piece of pieces) {
    if (piece.kind === "exit") depth = CONTAINERS.has(piece.label) ? Math.max(0, depth - 1) : depth;
    else if (piece.kind === "landmark") return 0;
    else break;
  }
  return depth;
}
