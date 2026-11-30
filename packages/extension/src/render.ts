/**
 * Turns the engine's output into the panel's rows and wording (SPEC-002 AC-2, AC-4, AC-5). Pure:
 * it computes no role, name, or mismatch of its own. Every string from the page is set as text,
 * never parsed as HTML (AC-8).
 */
import type { Interpretation, InterpretationNode, Mismatch } from "screen-reader-mirror";
import type { Mode, SpokenLines } from "./messages";
import type { Piece } from "./mirror";

export const MODE_LABELS: Readonly<Record<Mode, string>> = { w3c: "W3C specifications", chrome: "Chrome", nvda: "NVDA (in Chrome)" };

// Core may add kinds and signals in a minor release; an unknown one is shown as its identifier.
const KIND_LABELS: Readonly<Record<string, string>> = {
  "looks-like-heading": "Looks like a heading",
  "looks-like-table": "Looks like a table",
  "clickable-not-button": "Looks clickable, but is not a button or link",
  "field-without-label": "Field without a label",
};

const SIGNAL_LABELS: Readonly<Record<string, string>> = {
  "font-size": "larger text",
  "font-weight": "bold text",
  "grid-layout": "grid layout",
  "row-layout": "rows of aligned cells",
  "table-layout": "table display",
  rows: "several rows",
  "cell-borders": "cell borders",
  "cell-backgrounds": "tinted cells",
  "header-row": "a header row",
  "click-attribute": "a click handler",
  tabindex: "in the tab order",
  "cursor-pointer": "pointer cursor",
  "no-name": "no name",
  title: "named only by its title",
  placeholder: "named only by its placeholder",
  "nearby-text": "text beside it that is not its label",
};

/** The id of the row for the node at `index`; rows are numbered from 1, as the list shows them. */
export function rowId(index: number): string {
  return `row-${index + 1}`;
}

/** The status line after a successful read (AC-6, AC-9). */
export function summaryText(interpretation: Interpretation, mode: Mode): string {
  const items = count(interpretation.nodes.length, "item");
  const mismatches = count(interpretation.mismatches.length, "possible mismatch", "possible mismatches");
  return `Read ${items}, ${mismatches}. Reading follows ${MODE_LABELS[mode]}. Showing the last tab read.`;
}

function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** What is shown in a row's role column: the role, and the level of a heading. */
export function roleText(node: InterpretationNode): string {
  return node.level === undefined ? node.role : `${node.role} level ${node.level}`;
}

/** A node's flags and live-region set-up in words (AC-4). */
export function notesFor(node: InterpretationNode): string[] {
  const notes: string[] = [];
  if (node.flags?.unnamed) notes.push("no accessible name");
  if (node.flags?.missingAlt) notes.push("image with no alt attribute");
  if (node.flags?.unreachable) notes.push("frame cannot be read from this page");
  if (node.live) {
    const parts = [`live region: ${node.live.politeness}`, node.live.atomic ? "read in full on a change" : "only the change is read"];
    if (node.live.busy) parts.push("busy");
    notes.push(parts.join(", "));
  }
  return notes;
}

/** One list item per node, in order; rows a mismatch covers are marked (AC-2, AC-5). */
export function renderRows(doc: Document, interpretation: Interpretation): HTMLLIElement[] {
  const marked = new Set<number>();
  for (const m of interpretation.mismatches) for (let i = m.at; i < m.end; i++) marked.add(i);
  return interpretation.nodes.map((node, index) => {
    const li = doc.createElement("li");
    li.id = rowId(index);
    if (marked.has(index)) li.className = "marked";
    li.append(span(doc, "role", roleText(node)));
    if (node.name !== "") li.append(" ", span(doc, "name", node.name));
    for (const note of notesFor(node)) li.append(span(doc, "note", note));
    return li;
  });
}

/** A mismatch in words: its kind, its signals, and the rows it covers (AC-5). */
export function mismatchText(mismatch: Mismatch): string {
  const kind = KIND_LABELS[mismatch.kind] ?? mismatch.kind;
  const signals = mismatch.signals.map((s) => SIGNAL_LABELS[s] ?? s).join(", ");
  return signals ? `${kind}: ${signals}.` : `${kind}.`;
}

/**
 * One list item per mismatch, with a link to the first row it covers. When the list shows spoken
 * lines, the link goes to the lines that speak those nodes instead.
 */
export function renderMismatches(doc: Document, interpretation: Interpretation, spoken?: SpokenLines): HTMLLIElement[] {
  return interpretation.mismatches.map((mismatch) => {
    const li = doc.createElement("li");
    li.append(`${mismatchText(mismatch)} `);
    if (spoken) {
      const covered = linesFor(spoken, mismatch.at, mismatch.end);
      if (covered.length > 0) {
        const [first, last] = [covered[0]!, covered[covered.length - 1]!];
        const link = doc.createElement("a");
        link.href = `#${lineId(first)}`;
        link.textContent = last > first ? `Lines ${first + 1} to ${last + 1}` : `Line ${first + 1}`;
        li.append(link);
      } else {
        li.append(`In a <${mismatch.ref.tag}> that no line speaks.`);
      }
    } else if (mismatch.end > mismatch.at) {
      const link = doc.createElement("a");
      link.href = `#${rowId(mismatch.at)}`;
      const several = mismatch.end - mismatch.at > 1;
      link.textContent = several ? `Rows ${mismatch.at + 1} to ${mismatch.end}` : `Row ${mismatch.at + 1}`;
      li.append(link);
    } else {
      li.append(`An empty <${mismatch.ref.tag}>, before row ${mismatch.at + 1}.`);
    }
    return li;
  });
}

/** The id of the list item for the spoken line at `index`; lines are numbered from 1. */
export function lineId(index: number): string {
  return `line-${index + 1}`;
}

/** The lines whose nodes overlap [at, end); none for an empty range. */
function linesFor(spoken: SpokenLines, at: number, end: number): number[] {
  const found: number[] = [];
  if (end <= at) return found;
  spoken.lines.forEach((line, index) => {
    if (line.at < end && line.end > at) found.push(index);
  });
  return found;
}

/**
 * One list item per spoken line, in order: what the screen reader says on one press of the Down
 * Arrow (SPEC-009 AC-6). The words are the engine's; nothing is rephrased here. Lines that speak
 * a node a mismatch covers are marked.
 */
export function renderLines(doc: Document, interpretation: Interpretation, spoken: SpokenLines): HTMLLIElement[] {
  const marked = new Set<number>();
  for (const m of interpretation.mismatches) for (const index of linesFor(spoken, m.at, m.end)) marked.add(index);
  return spoken.lines.map((line, index) => {
    const li = doc.createElement("li");
    li.id = lineId(index);
    if (marked.has(index)) li.className = "marked";
    li.append(span(doc, "spoken", line.text));
    return li;
  });
}

/**
 * One list item for one thing the screen reader said, from the live view (SPEC-010 AC-6). The
 * words are set as text, never parsed as HTML.
 */
export function renderUtterance(doc: Document, parts: readonly string[]): HTMLLIElement {
  const li = doc.createElement("li");
  li.append(span(doc, "spoken", utteranceText(parts)));
  return li;
}

/**
 * One row of the mirror drawing (SPEC-011): what the screen reader said, drawn as the thing it
 * described. A heading is drawn as a heading, a button as a button, a link as a link. Nothing
 * here is a real control: the row holds text only, set as text, and cannot be focused, so a
 * screen reader reading the panel is not handed a second, fake page.
 */
export function renderMirrorRow(doc: Document, pieces: readonly Piece[], depth: number): HTMLLIElement {
  const li = doc.createElement("li");
  li.className = "m-row";
  if (depth > 0) li.style.setProperty("--depth", String(Math.min(depth, 8)));
  for (const piece of pieces) li.append(drawPiece(doc, piece));
  return li;
}

function drawPiece(doc: Document, piece: Piece): HTMLElement {
  switch (piece.kind) {
    case "landmark":
      return box(doc, "m-landmark", [piece.name, `${piece.label} landmark`].filter(Boolean).join(", "));
    case "enter":
      return box(doc, "m-enter", [piece.name, piece.label, piece.detail].filter(Boolean).join(", "));
    case "exit":
      return box(doc, "m-exit", `end of ${piece.label}`);
    case "heading": {
      const el = box(doc, "m-heading", "");
      el.dataset.level = String(piece.level);
      for (const inner of piece.content) el.append(drawPiece(doc, inner));
      el.append(tag(doc, piece.level > 0 ? `heading ${piece.level}` : "heading"));
      return el;
    }
    case "link": {
      const el = box(doc, "m-link", "");
      el.append(span(doc, "m-link-text", piece.text || "(no text)"), tag(doc, ["link", ...piece.states].join(", ")));
      return el;
    }
    case "button": {
      const el = box(doc, "m-control", "");
      el.append(span(doc, "m-chip", piece.text || "(no name)"), tag(doc, [piece.label, ...piece.states].join(", ")));
      if (piece.text === "") el.append(span(doc, "m-flag", "no name"));
      return el;
    }
    case "image": {
      const el = box(doc, "m-control", "");
      el.append(span(doc, piece.missing ? "m-chip m-dashed" : "m-chip m-image", piece.missing ? "image, no alt" : piece.text || "(no name)"), tag(doc, "graphic"));
      if (piece.missing) el.append(span(doc, "m-flag", "no alt"));
      return el;
    }
    case "field": {
      const el = box(doc, "m-control", "");
      if (piece.name) el.append(span(doc, "m-label", piece.name));
      el.append(span(doc, "m-input", piece.value), tag(doc, [piece.label, ...piece.states].join(", ")));
      return el;
    }
    case "toggle": {
      const el = box(doc, "m-control", "");
      const mark = piece.checked === null ? "[-]" : piece.checked ? "[x]" : "[ ]";
      const state = piece.checked === null ? "half checked" : piece.checked ? "checked" : "not checked";
      el.append(span(doc, "m-check", mark), span(doc, "m-label", piece.text || "(no name)"), tag(doc, [piece.label, state, ...piece.states].join(", ")));
      return el;
    }
    case "separator":
      return box(doc, "m-separator", "separator");
    case "note":
      return tag(doc, piece.text);
    case "text":
      return span(doc, "m-text", piece.text);
  }
}

function box(doc: Document, className: string, text: string): HTMLSpanElement {
  return span(doc, className, text);
}

/** The small grey word that says what a drawn thing is. */
function tag(doc: Document, text: string): HTMLSpanElement {
  return span(doc, "m-tag", text);
}

/** The parts as one string: blank parts dropped, each trimmed, joined by a single space. */
export function utteranceText(parts: readonly string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).join(" ");
}

/** The status line after a successful read of spoken lines: whose words, and how far to trust them. */
export function spokenSummaryText(interpretation: Interpretation, spoken: SpokenLines): string {
  const lines = count(spoken.lines.length, "line");
  const mismatches = count(interpretation.mismatches.length, "possible mismatch", "possible mismatches");
  const { screenReader, version, browser } = spoken.checkedAgainst;
  return `Read ${lines}, ${mismatches}. Words as ${screenReader} ${version} says them in ${browser}, one line for each press of the Down Arrow. Showing the last tab read.`;
}

/**
 * What to say when the page uses roles the recording has no words for, or "" when it uses none.
 * Those parts are read as content with no role word, so the list is incomplete there.
 */
export function unrecordedText(spoken: SpokenLines): string {
  if (spoken.unrecorded.length === 0) return "";
  return `Incomplete on this page. There is no recording yet of how ${spoken.checkedAgainst.screenReader} reads: ${spoken.unrecorded.join(", ")}. Those parts are shown as their content, without the words it adds.`;
}

function span(doc: Document, className: string, text: string): HTMLSpanElement {
  const el = doc.createElement("span");
  el.className = className;
  el.textContent = text;
  return el;
}
