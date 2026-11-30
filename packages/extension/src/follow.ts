/**
 * Following NVDA's real speech through the page (SPEC-012). The page is read once and gives
 * the lines NVDA is expected to say; each thing NVDA really says is matched to one of them, so
 * the panel can show where NVDA is and whether it said what was expected. Pure: no DOM.
 */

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
 * The expected line that `said` belongs to, or null when it belongs to none.
 *
 * @param lines the expected lines, in reading order, as text
 * @param position the index of the line matched last, or -1 at the start
 * @param said what NVDA said, as text
 */
export function matchUtterance(lines: readonly string[], position: number, said: string): Match | null {
  const wanted = normalize(said);
  if (wanted === "") return null;
  const expected = lines.map(normalize);

  // The same words: the next such line after the position first, so that reading on is
  // preferred and a line that appears twice is taken in turn; then the nearest one before.
  for (let i = position + 1; i < expected.length; i++) if (expected[i] === wanted) return { index: i, exact: true };
  for (let i = Math.min(position, expected.length - 1); i >= 0; i--) if (expected[i] === wanted) return { index: i, exact: true };

  // The same line said differently: the most alike near the position, the nearer on a tie.
  if (wanted.split(" ").length < MIN_WORDS_FOR_LIKENESS) return null;
  const from = Math.max(0, position - WINDOW_BACK);
  const to = Math.min(expected.length - 1, position + WINDOW_FORWARD);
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

/** What has been heard so far, for the progress line. */
export interface Progress {
  heard: number;
  different: number;
  unexpected: number;
}

/** The progress line's words. Not announced: it is shown, never a live region. */
export function progressText(total: number, progress: Progress): string {
  const lines = `${progress.heard} of ${total} ${total === 1 ? "line" : "lines"} heard`;
  const different = progress.different > 0 ? `, ${progress.different} said differently` : "";
  const unexpected = progress.unexpected > 0 ? `, ${progress.unexpected} not in the page reading` : "";
  return `${lines}${different}${unexpected}.`;
}
