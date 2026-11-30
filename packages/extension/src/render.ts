/**
 * Turns the engine's output into the panel's rows and wording (SPEC-002 AC-2, AC-4, AC-5). Pure:
 * it computes no role, name, or mismatch of its own. Every string from the page is set as text,
 * never parsed as HTML (AC-8).
 */
import type { Interpretation, InterpretationNode, Mismatch } from "screen-reader-mirror";
import type { Mode } from "./messages";

export const MODE_LABELS: Readonly<Record<Mode, string>> = { w3c: "W3C specifications", chrome: "Chrome" };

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

/** One list item per mismatch, with a link to the first row it covers. */
export function renderMismatches(doc: Document, interpretation: Interpretation): HTMLLIElement[] {
  return interpretation.mismatches.map((mismatch) => {
    const li = doc.createElement("li");
    li.append(`${mismatchText(mismatch)} `);
    if (mismatch.end > mismatch.at) {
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

function span(doc: Document, className: string, text: string): HTMLSpanElement {
  const el = doc.createElement("span");
  el.className = className;
  el.textContent = text;
  return el;
}
