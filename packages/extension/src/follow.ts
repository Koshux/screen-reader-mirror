/**
 * Following NVDA's real speech through the page (SPEC-012). The page is read once and gives
 * the lines NVDA is expected to say; each thing NVDA really says is matched to one of them, so
 * the element it is reading can be outlined on the page. Pure: no DOM.
 */
import type { About, HighlightAnswer, HighlightRequest, ShowRequest } from "./messages";
import { mirrorPieces } from "./mirror";

export interface Match {
  /** The index of the expected line. */
  index: number;
  /** False when NVDA's words differ from the expected ones and the line was found by likeness. */
  exact: boolean;
}

/** How far back from the reading position a similar line may be. People re-read a little. */
const WINDOW_BACK = 6;
/** How far forward. Further than back: quick keys and skipped lines move on, not back. */
const WINDOW_FORWARD = 12;
/**
 * How alike two lines must be to count as the same line said differently: shared words over
 * all words. At 0.6 a line with one or two changed words in six still matches, and unrelated
 * speech from another program does not.
 */
const ALIKE = 0.6;
/** Lines this short are matched only exactly: one changed word is the whole line. */
const MIN_WORDS_FOR_LIKENESS = 3;

/**
 * The words of a line for comparing: lower case, white space collapsed. "visited" is left out,
 * since whether a link was visited cannot be known from the page.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((word) => word !== "" && word !== "visited")
    .join(" ");
}

/** How alike two normalized lines are, from 0 to 1: shared words over all words, order aside. */
export function similarity(a: string, b: string): number {
  const first = new Set(a.split(" ").filter(Boolean));
  const second = new Set(b.split(" ").filter(Boolean));
  if (first.size === 0 || second.size === 0) return 0;
  let shared = 0;
  for (const word of first) if (second.has(word)) shared++;
  return shared / (first.size + second.size - shared);
}

/**
 * The container announcements in an utterance: entering a landmark, a list, a table, a group,
 * and leaving one. NVDA says these on the line where the container's edge is crossed, so which
 * line carries them depends on the direction of travel: moving down, a landmark is announced on
 * its first line; moving up, on its last. The expected lines are worked out for moving down.
 */
export function containerPhrases(parts: readonly string[]): string[] {
  const phrases: string[] = [];
  for (const piece of mirrorPieces(parts)) {
    if (piece.kind === "landmark") phrases.push([piece.name, `${piece.label} landmark`].filter(Boolean).join(" "));
    else if (piece.kind === "enter") phrases.push([piece.name, piece.label, piece.detail].filter(Boolean).join(" "));
    else if (piece.kind === "exit") phrases.push(`out of ${piece.label}`);
  }
  return phrases;
}

/** The words of an utterance with its container announcements taken out, for comparing. */
export function coreText(parts: readonly string[]): string {
  const words = normalize(parts.map((part) => part.trim()).filter(Boolean).join(" ")).split(" ").filter(Boolean);
  for (const phrase of containerPhrases(parts)) {
    for (const word of normalize(phrase).split(" ").filter(Boolean)) {
      const at = words.indexOf(word);
      if (at >= 0) words.splice(at, 1);
    }
  }
  return words.join(" ");
}

/** Container announcements that are on one side only. */
export interface ContainerDifference {
  /** Expected on this line, and not said. */
  missing: string[];
  /** Said on this line, and not expected. */
  added: string[];
}

/**
 * When NVDA's words and the expected ones are the same apart from container announcements:
 * which announcements differ. Null when the rest of the words differ too, or nothing differs.
 */
export function containerDifference(said: readonly string[], expected: readonly string[]): ContainerDifference | null {
  const core = coreText(said);
  if (core === "" || core !== coreText(expected)) return null;
  const saidPhrases = containerPhrases(said);
  const expectedPhrases = containerPhrases(expected);
  const key = (phrase: string): string => normalize(phrase);
  const missing = expectedPhrases.filter((phrase) => !saidPhrases.some((other) => key(other) === key(phrase)));
  const added = saidPhrases.filter((phrase) => !expectedPhrases.some((other) => key(other) === key(phrase)));
  return missing.length + added.length > 0 ? { missing, added } : null;
}

/** The words with the container announcements taken out, for the said utterance and each line. */
export interface Cores {
  said: string;
  lines: readonly string[];
}

/**
 * The expected line that `said` belongs to, or null when it belongs to none.
 *
 * @param lines the expected lines, in reading order, as text
 * @param position the index of the line matched last, or -1 at the start
 * @param said what NVDA said, as text
 * @param cores when given, a line whose words are the same apart from container announcements
 *   is found too, however short it is
 */
export function matchUtterance(lines: readonly string[], position: number, said: string, cores?: Cores): Match | null {
  const wanted = normalize(said);
  if (wanted === "") return null;
  const expected = lines.map(normalize);

  // The same words: the next such line after the position first, so that reading on is
  // preferred and a line that appears twice is taken in turn; then the nearest one before.
  for (let i = position + 1; i < expected.length; i++) if (expected[i] === wanted) return { index: i, exact: true };
  for (let i = Math.min(position, expected.length - 1); i >= 0; i--) if (expected[i] === wanted) return { index: i, exact: true };

  const from = Math.max(0, position - WINDOW_BACK);
  const to = Math.min(expected.length - 1, position + WINDOW_FORWARD);

  // The same words apart from a container announced on another line, as when moving up the
  // page: the nearest such line. Looked for near the position only, since short lines repeat.
  if (cores && cores.said !== "") {
    let near = -1;
    for (let i = Math.max(0, position - WINDOW_FORWARD); i <= to; i++) {
      if (cores.lines[i] !== cores.said) continue;
      if (near < 0 || Math.abs(i - position) < Math.abs(near - position)) near = i;
    }
    if (near >= 0) return { index: near, exact: false };
  }

  // The same line said differently: the most alike near the position, the nearer on a tie.
  if (wanted.split(" ").length < MIN_WORDS_FOR_LIKENESS) return null;
  let best = -1;
  let bestScore = 0;
  for (let i = from; i <= to; i++) {
    const score = similarity(expected[i]!, wanted);
    const nearer = best >= 0 && Math.abs(i - (position + 1)) < Math.abs(best - (position + 1));
    if (score > bestScore || (score === bestScore && score > 0 && nearer)) {
      best = i;
      bestScore = score;
    }
  }
  return best >= 0 && bestScore >= ALIKE ? { index: best, exact: false } : null;
}

/** What an utterance was about, as the panel treats it (SPEC-014 AC-7). */
export type Subject = "page" | "panel" | "elsewhere" | "unknown";

/**
 * Whether NVDA's words were about the page being followed. The add-on gives one word; the panel
 * knows whether the followed tab is the one in front. With no word (an older add-on, or the
 * terminal helper) nothing is known and the words are handled as they always were.
 */
export function subjectOf(about: About | undefined, followedTabInFront: boolean): Subject {
  if (about === undefined) return "unknown";
  if (about === "tool") return "panel";
  return about === "web" && followedTabInFront ? "page" : "elsewhere";
}

/** The tag on a line that is not about the page. */
export const SUBJECT_TAGS = { panel: "this panel", elsewhere: "elsewhere" } as const;
export type Away = keyof typeof SUBJECT_TAGS;

/** Said once on connecting to a sender that cannot tell what its words are about (AC-13). */
export const NO_ABOUT_NOTE =
  " This sender cannot tell words about this panel from words about your page, so both are listed together. " +
  "The NVDA add-on from version 0.2.0 can.";

/**
 * Stepping through the expected lines with no screen reader (SPEC-014 AC-22): the line after a
 * move. It stops at the first and last lines, and Previous from nowhere stays nowhere.
 * @return the new index, or -1 when no line is chosen
 */
export function stepTo(count: number, at: number, move: "next" | "previous" | number): number {
  if (count <= 0) return -1;
  if (typeof move === "number") return Number.isInteger(move) && move >= 0 && move < count ? move : at;
  if (move === "next") return Math.min(count - 1, at + 1);
  return at <= 0 ? at : at - 1;
}

/** Beside the Previous and Next buttons: where the reader is, and what the page answered. */
export function stepText(at: number, count: number, answer?: HighlightAnswer | "refused"): string {
  if (count === 0) return "This page has no lines.";
  if (at < 0) return `${count} ${count === 1 ? "line" : "lines"}. Press Next, or choose a line, to see it on your page.`;
  const where = `Line ${at + 1} of ${count}.`;
  if (answer === "stale" || answer === "refused") {
    return `${where} The page has changed since it was read, or can no longer be reached: press the toolbar icon while it is in front.`;
  }
  if (answer === "not-visible") return `${where} Its element is not visible on the page.`;
  if (answer === "outside") return `${where} Its element is outside the part of the page in view.`;
  return where;
}

/** A page that has been read, and how far NVDA has got in it. */
export interface Following {
  /** The expected lines, in reading order, each over the nodes [at, end) of the read. */
  lines: ReadonlyArray<{ text: string; at: number; end: number; parts?: readonly string[] }>;
  /** The index of the line matched last, or -1. */
  position: number;
}

/**
 * What to ask the tab for when NVDA says something, and the position after it. A matched line
 * is shown with NVDA's own words, and with the expected words too when they differ. Speech that
 * matches no line only dims what is shown: its words may come from another program or tab, so
 * they are never sent to the page (AC-9).
 */
export function nextRequest(
  following: Following,
  said: string,
  saidParts?: readonly string[],
): { request: HighlightRequest; position: number; context?: ContainerDifference } {
  const cores = saidParts ? { said: coreText(saidParts), lines: coresOf(following.lines) } : undefined;
  const match = matchUtterance(following.lines.map((line) => line.text), following.position, said, cores);
  if (!match) return { request: "dim", position: following.position };
  const line = following.lines[match.index]!;
  const request: ShowRequest = { at: line.at, end: line.end, words: said };
  if (match.exact) return { request, position: match.index };
  // The same words apart from where a container was announced: heard, not a difference.
  const context = saidParts && line.parts ? containerDifference(saidParts, line.parts) : null;
  if (context) return { request, position: match.index, context };
  request.expected = line.text;
  return { request, position: match.index };
}

/** Each line's words without its container announcements, worked out once for a read. */
const CORES = new WeakMap<object, string[]>();
function coresOf(lines: Following["lines"]): string[] {
  let cores = CORES.get(lines);
  if (!cores) {
    cores = lines.map((line) => (line.parts ? coreText(line.parts) : ""));
    CORES.set(lines, cores);
  }
  return cores;
}

/** The shortest time between two reads of the tab that the panel starts by itself. */
export const REREAD_MS = 3000;

/**
 * What the panel does with the tab's answer (AC-13). "stale": the page is not the one that was
 * read, so read it again, unless that was done a moment ago. "refused": the grant from the icon
 * press has ended, so stop until it is pressed again.
 */
export function actionFor(answer: HighlightAnswer | "refused", now: number, lastReread: number): "none" | "reread" | "stop" {
  if (answer === "refused") return "stop";
  if (answer === "stale") return now - lastReread >= REREAD_MS ? "reread" : "none";
  return "none";
}

/** What has happened since the page was read, for the line under the bar. */
export interface Tally {
  matched: number;
  unmatched: number;
  /** Utterances in a row, up to now, that matched no line. */
  missesInARow: number;
}

/** This many misses in a row, and the page that was read is probably not the one NVDA is on. */
export const MISSES_FOR_HINT = 4;

export function tallyAfter(tally: Tally, matched: boolean): Tally {
  return matched
    ? { matched: tally.matched + 1, unmatched: tally.unmatched, missesInARow: 0 }
    : { matched: tally.matched, unmatched: tally.unmatched + 1, missesInARow: tally.missesInARow + 1 };
}

/**
 * The line under the bar while a page is followed: how many lines were read from it, and how
 * much of what NVDA has said since belongs to it. When nothing matches for a while it says
 * what to do. Shown only; the element is not a live region, so NVDA does not announce it.
 */
export function followingText(lines: number, tally: Tally, away?: Away | null): string {
  const count = `${lines} ${lines === 1 ? "line" : "lines"} read from it.`;
  const read = away
    ? `Not following: NVDA is reading ${away === "panel" ? "this panel" : "something else"}. Your page: ${count}`
    : `Following the page: ${count}`;
  const said = tally.matched + tally.unmatched;
  if (said === 0) return away ? read : `${read} Move through that page with NVDA.`;
  const heard = ` Of ${said} ${said === 1 ? "thing" : "things"} NVDA has said since, ${tally.matched} matched a line and ${tally.unmatched} did not.`;
  const hint =
    !away && tally.missesInARow >= MISSES_FOR_HINT
      ? " The last few matched nothing: if NVDA is on another page, or the page has changed a lot, press the toolbar icon while that page is in front."
      : "";
  return read + heard + hint;
}
