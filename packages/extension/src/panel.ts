/**
 * The side panel's glue (SPEC-002 §3): reads the active tab when it opens, reads a tab when the
 * service worker asks, and reads the last tab again when the mode changes.
 */
import type { Mode, ReadMessage } from "./messages";
import { highlightTab, readTab, type ReadResult } from "./read";
import { actionFor, followingText, nextRequest, stepText, stepTo, NO_ABOUT_NOTE, subjectOf, SUBJECT_TAGS, tallyAfter, type Away, type Following, type Tally } from "./follow";
import { lineId, renderLines, renderMismatches, renderRows, renderUtterance, spokenSummaryText, summaryText, unrecordedText, utteranceText } from "./render";
import { listen, parsePairing } from "./live";
import { BAD_CODE, LIVE_ENDS, LIVE_IDLE, newerAddonText, QUIET } from "./liveText";
import { mirrorPieces } from "./mirror";
import { MirrorPage } from "./mirrorPage";
import { SitePage } from "./sitePage";

const MODE_KEY = "mode";
const REFUSED =
  "This tab cannot be read yet. Press the Screen Reader Mirror icon in the toolbar, or Alt+Shift+M, " +
  "while the tab is in front. Browser pages and the extension store cannot be read.";

const status = document.getElementById("status")!;
const list = document.getElementById("list")!;
const mismatches = document.getElementById("mismatches")!;
const mismatchSection = document.getElementById("mismatch-section")!;
const modeSelect = document.getElementById("mode") as HTMLSelectElement;
const listHeading = document.getElementById("list-heading")!;
const caveat = document.getElementById("caveat")!;
const unrecorded = document.getElementById("unrecorded")!;

const readingSection = document.getElementById("reading-section")!;
const liveSection = document.getElementById("live-section")!;
const transcript = document.getElementById("transcript")!;
const pairingInput = document.getElementById("pairing") as HTMLInputElement;
const connectButton = document.getElementById("connect") as HTMLButtonElement;
const clearButton = document.getElementById("clear") as HTMLButtonElement;
const pauseButton = document.getElementById("pause") as HTMLButtonElement;
const mirror = document.getElementById("mirror")!;
const mirrorHint = document.getElementById("mirror-hint")!;
const liveViewChoices = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="live-view"]'));
const followBox = document.getElementById("follow") as HTMLInputElement;
const popoutButton = document.getElementById("popout") as HTMLButtonElement;
const outlineBox = document.getElementById("outline") as HTMLInputElement;
const outlineState = document.getElementById("outline-state")!;
const site = document.getElementById("site")!;
const siteHint = document.getElementById("site-hint")!;
const siteFonts = document.getElementById("site-fonts")!;
const stepBar = document.getElementById("step")!;
const stepPrevious = document.getElementById("step-previous") as HTMLButtonElement;
const stepNext = document.getElementById("step-next") as HTMLButtonElement;
const stepPosition = document.getElementById("step-position")!;
const hearButton = document.getElementById("hear") as HTMLButtonElement;
const setup = document.getElementById("setup")!;
const setupFolded = document.getElementById("setup-folded")!;
/** While connected the set-up steps make way for what NVDA says (SPEC-014 AC-15). */
function foldSetup(folded: boolean): void {
  setup.hidden = folded;
  setupFolded.hidden = !folded;
}
const addonNewer = document.getElementById("addon-newer")!;
/** The offer of the carried add-on when an older one connected (SPEC-014 AC-19); nothing hides it. */
function offerNewer(text: string | undefined): void {
  document.getElementById("addon-newer-text")!.textContent = text ?? "";
  addonNewer.hidden = text === undefined;
}
/** This page opened in a tab of its own, for room: it shows the live view only. */
const WIDE = location.hash === "#live";
/** How extension pages hand the pairing code to each other. In memory only, never stored. */
const HANDOVER = "screen-reader-mirror-live";
/**
 * True while the reader is at the end of the list. Scrolling back to read sets it false, and
 * new lines then leave the view where it is; scrolling to the end again sets it true.
 */
let pinned = true;
const atEnd = (): boolean => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80;
window.addEventListener("scroll", () => {
  pinned = atEnd();
});
followBox.addEventListener("change", () => {
  pinned = followBox.checked;
});
/** The pairing code of the current connection, for a tab opened from this panel. */
let currentPairing = "";
/** The page re-built from what NVDA has said so far. */
const page = new MirrorPage(mirror);
/** The whole page in the site's look, one row per expected line (SPEC-013). */
const sitePage = new SitePage(site, () => !WIDE && window.innerWidth < 700);
// The column headings of the whole page stay in view under the controls, whatever their height.
const liveBar = document.getElementById("live-bar");
const noteBarHeight = (): void => document.documentElement.style.setProperty("--bar-height", `${liveBar?.offsetHeight ?? 0}px`);
if (liveBar && typeof ResizeObserver === "function") new ResizeObserver(noteBarHeight).observe(liveBar);
window.addEventListener("resize", noteBarHeight);
/** Which of the three live views is chosen. */
const liveView = (): string => liveViewChoices.find((choice) => choice.checked)?.value ?? "mirror";
/** The tab is read for the outline on the page, and for the whole page in the site's look. */
const wantsRead = (): boolean => outlineBox.checked || liveView() === "site";

/** What the panel shows: a reading of the tab in one of the modes, or NVDA's live speech. */
type View = Mode | "live";
const MODES: readonly Mode[] = ["w3c", "chrome", "nvda"];
const asMode = (value: string | null): Mode => MODES.find((mode) => mode === value) ?? "w3c";
const asView = (value: string | null): View => (value === "live" ? "live" : asMode(value));

/** The live view keeps the last items only, in memory (SPEC-010 AC-6). */
const MAX_TRANSCRIPT = 2000;
/** Connected and nothing heard for this long: NVDA's logging level may not be set (AC-7). */
const QUIET_MS = 20_000;
const LIVE_PAUSED = "Paused. What NVDA says now is not listed, and will not be listed later. Press Resume to carry on.";

let lastTab: number | undefined;
let latest = 0;

function storedView(): View {
  try {
    return asView(localStorage.getItem(MODE_KEY));
  } catch {
    return "w3c";
  }
}

function currentView(): View {
  return asView(modeSelect.value);
}

function currentMode(): Mode {
  return asMode(modeSelect.value);
}

// Stepping with no screen reader (SPEC-014 slice C): in the "NVDA (in Chrome)" reading, each
// expected line can be shown on the page. The words are worked out, not heard, and say so.
/** The tab whose expected lines are listed, and the line chosen in them. */
let stepping: { tabId: number; lines: ReadonlyArray<{ text: string; at: number; end: number }>; at: number } | undefined;

/** Start, or end, stepping: after a read in the "NVDA (in Chrome)" reading, and on leaving it. */
function setStepping(next: typeof stepping, clearPage = false): void {
  // On leaving for the live view, the outline of the chosen line goes from the page. Not after
  // a new read: that has already replaced the tab's highlight, and clearing now would make the
  // tab forget the nodes of the read that has just been shown.
  if (clearPage && stepping && stepping.at >= 0) void highlightTab(chrome.scripting, stepping.tabId, null);
  stepping = next;
  stepBar.hidden = !next;
  list.classList.toggle("steppable", next !== undefined);
  if (next) showStep();
}

function showStep(answer?: Awaited<ReturnType<typeof highlightTab>>): void {
  if (!stepping) return;
  const count = stepping.lines.length;
  stepPrevious.disabled = stepping.at <= 0;
  stepNext.disabled = count === 0 || stepping.at >= count - 1;
  // Shown, not announced: pressing a button already tells a screen reader user what they did.
  stepPosition.textContent = stepText(stepping.at, count, answer);
}

/** Choose a line: mark it in the list and outline its element on the page as expected words. */
async function step(move: "next" | "previous" | number): Promise<void> {
  const now = stepping;
  if (!now) return;
  const index = stepTo(now.lines.length, now.at, move);
  if (index < 0 || (index === now.at && typeof move !== "number")) return;
  now.at = index;
  for (const old of Array.from(list.querySelectorAll(".chosen"))) {
    old.classList.remove("chosen");
    old.removeAttribute("aria-current");
  }
  const item = document.getElementById(lineId(index));
  item?.classList.add("chosen");
  item?.setAttribute("aria-current", "true");
  item?.scrollIntoView({ block: "nearest" });
  showStep();
  const line = now.lines[index]!;
  const answer = await highlightTab(chrome.scripting, now.tabId, { at: line.at, end: line.end, words: line.text, kind: "expected" });
  if (stepping === now && now.at === index) showStep(answer);
}

function show(result: ReadResult, mode: Mode): void {
  // Cleared in every case, so a list from an earlier read is never left looking current (AC-7).
  list.replaceChildren();
  mismatches.replaceChildren();
  mismatchSection.hidden = true;
  unrecorded.textContent = "";
  unrecorded.hidden = true;
  caveat.hidden = mode !== "nvda";
  listHeading.textContent = mode === "nvda" ? "What NVDA is expected to say" : "Reading order";
  setStepping(undefined);
  if (result.status === "refused") {
    status.textContent = REFUSED;
    return;
  }
  if (result.status === "failed") {
    status.textContent = `The page could not be read. The engine reported: ${result.error}`;
    return;
  }
  const spoken = mode === "nvda" ? result.spoken : undefined;
  if (spoken) {
    list.append(...renderLines(document, result.interpretation, spoken));
    unrecorded.textContent = unrecordedText(spoken);
    unrecorded.hidden = unrecorded.textContent === "";
    if (lastTab !== undefined) setStepping({ tabId: lastTab, lines: spoken.lines, at: -1 });
  } else {
    list.append(...renderRows(document, result.interpretation));
  }
  mismatches.append(...renderMismatches(document, result.interpretation, spoken));
  mismatchSection.hidden = result.interpretation.mismatches.length === 0;
  status.textContent = spoken ? spokenSummaryText(result.interpretation, spoken) : summaryText(result.interpretation, mode);
}

// The highlight on the real page (SPEC-012): the tab is read once for the lines NVDA is expected
// to say, each thing NVDA says is matched to one, and the tab outlines that line's element.
const OUTLINE_IDLE = "No page read yet. Press the Screen Reader Mirror icon in the toolbar while your page is in front.";
const OUTLINE_REFUSED = "This page cannot be read yet. Press the Screen Reader Mirror icon in the toolbar while your page is in front.";
/** The tab that was read, its lines, and where NVDA is in them. */
let following: (Following & { tabId: number }) | undefined;
/** How much of what NVDA has said since the read belongs to the page. */
let tally: Tally = { matched: 0, unmatched: 0, missesInARow: 0 };
let lastReread = 0;
/**
 * What NVDA is reading when it is not the page (SPEC-014): this panel, or something else. Null
 * while it reads the page, and while the sender cannot tell.
 */
let away: Away | null = null;

/** NVDA went to something that is not the page, or came back to it: say so, and move nothing. */
function setAway(next: Away | null): void {
  if (next === away) return;
  const wasAway = away !== null;
  away = next;
  sitePage.away(next !== null);
  if (!following) return;
  // Shown, not announced: this element is not a live region.
  outlineState.textContent = followingText(following.lines.length, tally, away);
  // The outline stays on the page where NVDA was, faint. Nothing of what was said goes there.
  if (next !== null && !wasAway && outlineBox.checked) void highlightTab(chrome.scripting, following.tabId, "dim");
}
/** Counts requests, so an answer that arrives after a newer request is dropped. */
let outlineTurn = 0;

/** Read the tab for its expected lines, and say under the bar how that went. */
async function readForOutline(tabId: number): Promise<boolean> {
  // Another tab was being followed: its outline goes, so two pages never show one at once.
  if (following && following.tabId !== tabId) clearOutline();
  const result = await readTab(chrome.scripting, tabId, "nvda");
  if (!wantsRead() || currentView() !== "live") return false;
  if (result.status !== "ok" || !result.spoken) {
    following = undefined;
    sitePage.clear();
    siteFonts.hidden = true;
    outlineState.textContent = result.status === "failed" ? `The page could not be read. The engine reported: ${result.error}` : OUTLINE_REFUSED;
    return false;
  }
  const lines = result.spoken.lines;
  if (following?.tabId !== tabId) tally = { matched: 0, unmatched: 0, missesInARow: 0 };
  // The same page read again (after Pause or Clear the tab forgets its nodes): the rows keep
  // what was heard. A page whose lines changed is drawn afresh.
  const same =
    following?.tabId === tabId &&
    sitePage.count === lines.length &&
    following.lines.length === lines.length &&
    following.lines.every((line, index) => line.text === lines[index]!.text);
  following = { tabId, lines, position: -1 };
  outlineState.textContent = followingText(lines.length, tally, away);
  if (!same) sitePage.show(lines, result.look);
  const missing = sitePage.missingFonts;
  siteFonts.textContent =
    missing.length > 0
      ? `The page loads ${missing.length === 1 ? "this font" : "these fonts"} itself, so ${missing.length === 1 ? "it" : "they"} cannot be used here: ${missing.join(", ")}. ` +
        "Text set in them is shown in the next font of the page's own list. Sizes, weights, and colours are the page's."
      : "";
  siteFonts.hidden = liveView() !== "site" || missing.length === 0;
  return true;
}

/** Remove the highlight from the page. The tab forgets the page's nodes, and is read again when needed. */
function clearOutline(): void {
  outlineTurn++;
  if (!following) return;
  following.position = -1;
  lastReread = 0; // the tab forgets its nodes, so the next line may read it again at once
  void highlightTab(chrome.scripting, following.tabId, null);
}

/** Bring the row NVDA is on into view, under the same rule as the other lists. */
function showRow(row: HTMLElement | null): void {
  // Centred, so the lines before and after it are in view too.
  if (row && followBox.checked && liveView() === "site") row.scrollIntoView({ block: "center" });
}

/**
 * NVDA said something: find the line it belongs to, mark that line's row in the whole page, and
 * outline its element on the real page when that is asked for. Speech that belongs to no line
 * gets a row of its own and only dims the outline.
 */
async function outline(parts: readonly string[]): Promise<void> {
  const now = following;
  if (!now) return;
  const said = utteranceText(parts);
  const turn = ++outlineTurn;
  const step = nextRequest(now, said, parts);
  now.position = step.position;
  // The count is shown, not announced: this element is not a live region.
  tally = tallyAfter(tally, step.request !== "dim");
  outlineState.textContent = followingText(now.lines.length, tally, away);
  showRow(
    step.request === "dim" || step.request === null
      ? sitePage.unexpected(parts)
      : sitePage.heard(step.position, parts, step.request.expected, step.context),
  );
  if (!outlineBox.checked) return;
  const answer = await highlightTab(chrome.scripting, now.tabId, step.request);
  if (turn !== outlineTurn) return;
  const action = actionFor(answer, Date.now(), lastReread);
  if (action === "stop") {
    following = undefined;
    outlineState.textContent = OUTLINE_REFUSED;
  } else if (action === "reread") {
    // The page is not the one that was read: read it again and try these words once more.
    lastReread = Date.now();
    if (!(await readForOutline(now.tabId)) || turn !== outlineTurn || !following) return;
    const again = nextRequest(following, said, parts);
    following.position = again.position;
    if (again.request !== "dim" && again.request !== null) {
      // The rows may have been drawn afresh: mark this line in them too.
      showRow(sitePage.heard(again.position, parts, again.request.expected, again.context));
      void highlightTab(chrome.scripting, following.tabId, again.request);
    }
  }
}

async function read(tabId: number): Promise<void> {
  lastTab = tabId;
  if (currentView() === "live") {
    // The live view lists NVDA's words; the tab is read to outline them on the page and to
    // draw the whole page.
    if (wantsRead()) void readForOutline(tabId);
    return;
  }
  const mine = ++latest;
  const mode = currentMode();
  const result = await readTab(chrome.scripting, tabId, mode);
  if (mine === latest) show(result, mode); // a newer read has started: drop this one
}

// The live view (SPEC-010): NVDA's own words from the local helper. Nothing connects until the
// user presses Connect, and leaving the view disconnects.
let connection: AbortController | undefined;
let quietTimer: ReturnType<typeof setTimeout> | undefined;

let paused = false;
let connectedText = "";

function setPaused(next: boolean): void {
  paused = next;
  pauseButton.textContent = paused ? "Resume" : "Pause";
}

function disconnect(): void {
  setAway(null);
  clearOutline();
  connection?.abort();
  connection = undefined;
  clearTimeout(quietTimer);
  connectButton.textContent = "Connect";
  foldSetup(false);
  offerNewer(undefined);
  pauseButton.disabled = true;
  setPaused(false);
}

function watchQuiet(): void {
  clearTimeout(quietTimer);
  if (paused) return; // silence is expected while paused
  quietTimer = setTimeout(() => {
    status.textContent = QUIET;
    quietTimer = undefined;
  }, QUIET_MS);
  // Back from the hint: say so once. The status is not touched for each utterance, or NVDA
  // would read it and feed this view.
  if (status.textContent !== connectedText && status.textContent?.startsWith("Connected, but")) status.textContent = connectedText;
}

async function connect(): Promise<void> {
  const pairing = parsePairing(pairingInput.value);
  if (!pairing) {
    status.textContent = BAD_CODE;
    return;
  }
  disconnect();
  currentPairing = pairingInput.value;
  const mine = new AbortController();
  connection = mine;
  connectButton.textContent = "Disconnect";
  status.textContent = "Connecting.";
  connectedText = "";
  const end = await listen(
    pairing,
    {
      onOpen(nvda, sender) {
        connectedText =
          `Connected${nvda ? ` to NVDA ${nvda}` : ""}. Move through a page with NVDA; what it says is listed below.` +
          (sender.about ? "" : NO_ABOUT_NOTE);
        status.textContent = connectedText;
        foldSetup(true);
        offerNewer(newerAddonText(sender.addon));
        pauseButton.disabled = false;
        // Bring the controls to the top and start following from here.
        document.getElementById("live-bar")?.scrollIntoView({ block: "start" });
        pinned = true;
        if (wantsRead() && !following && lastTab !== undefined) void readForOutline(lastTab);
        watchQuiet();
      },
      onSpeech(parts, about) {
        // Paused: dropped, not held back. What NVDA says elsewhere never reaches the list.
        if (paused || utteranceText(parts) === "") return;
        // What the words were about. With no page followed, any web page's words are plain lines.
        const subject = subjectOf(about, !following || following.tabId === lastTab);
        const tag = subject === "panel" || subject === "elsewhere" ? SUBJECT_TAGS[subject] : undefined;
        // Both lists are kept, so switching between them loses nothing. No word is left out:
        // one that is not about the page stays in its place, marked.
        transcript.append(renderUtterance(document, parts, tag));
        // A very long session starts the page again, so it does not grow without end.
        if (page.count >= MAX_TRANSCRIPT) page.clear();
        while (transcript.childElementCount > MAX_TRANSCRIPT) transcript.firstElementChild?.remove();
        if (tag) {
          // Not the page's: never matched to a line, and the row NVDA was on stays where it is.
          // The view is not scrolled for it either.
          page.aside(parts, tag);
          sitePage.elsewhere(parts, tag);
          setAway(subject as Away);
        } else {
          page.add(mirrorPieces(parts));
          // Follow the newest line only when asked to, and only when the reader is already at
          // the end: scrolling back to read is never undone by the next line.
          if (followBox.checked && pinned) window.scrollTo(0, document.documentElement.scrollHeight);
          setAway(null);
          void outline(parts);
        }
        watchQuiet();
      },
      onRestart() {
        watchQuiet();
      },
    },
    mine.signal,
  );
  // Stopped by the user, by leaving the view, or by a newer connection: whoever stopped it
  // has already set the status.
  if (end === "stopped" || connection !== mine) return;
  disconnect();
  if (currentView() === "live") status.textContent = LIVE_ENDS[end];
}

function showView(view: View): void {
  const live = view === "live";
  liveSection.hidden = !live;
  readingSection.hidden = live;
  if (live) {
    setStepping(undefined, true);
    caveat.hidden = true;
    unrecorded.hidden = true;
    status.textContent = LIVE_IDLE;
    if (!following) outlineState.textContent = wantsRead() ? OUTLINE_IDLE : "";
  } else {
    disconnect();
  }
}

stepPrevious.addEventListener("click", () => void step("previous"));
stepNext.addEventListener("click", () => void step("next"));
list.addEventListener("click", (event) => {
  if (!stepping) return;
  const item = (event.target as Element | null)?.closest?.("li");
  const match = /^line-(\d+)$/.exec(item?.id ?? "");
  if (match) void step(Number(match[1]) - 1);
});
// The real words need NVDA: this leads to the live view (AC-24).
hearButton.addEventListener("click", () => {
  modeSelect.value = "live";
  modeSelect.dispatchEvent(new Event("change"));
});

connectButton.addEventListener("click", () => {
  if (connection) {
    disconnect();
    status.textContent = LIVE_ENDS.stopped;
  } else {
    void connect();
  }
});
pairingInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !connection) void connect();
});
clearButton.addEventListener("click", () => {
  transcript.replaceChildren();
  page.clear();
  sitePage.reset();
  clearOutline();
});
outlineBox.addEventListener("change", () => {
  if (outlineBox.checked) {
    if (!following) {
      outlineState.textContent = OUTLINE_IDLE;
      if (lastTab !== undefined) void readForOutline(lastTab);
    }
  } else {
    // The outline goes from the page. The read is kept while the whole page view needs it.
    clearOutline();
    if (!wantsRead()) {
      following = undefined;
      outlineState.textContent = "";
    }
  }
});
for (const choice of liveViewChoices) {
  choice.addEventListener("change", () => {
    const view = liveView();
    mirror.hidden = view !== "mirror";
    mirrorHint.hidden = view !== "mirror";
    transcript.hidden = view !== "words";
    site.hidden = view !== "site";
    siteHint.hidden = view !== "site";
    siteFonts.hidden = view !== "site" || sitePage.missingFonts.length === 0;
    // The whole page needs the tab read, whether or not the outline is on.
    if (view === "site" && (!following || following.tabId !== lastTab)) {
      outlineState.textContent = OUTLINE_IDLE;
      if (lastTab !== undefined) void readForOutline(lastTab);
    }
  });
}
pauseButton.addEventListener("click", () => {
  if (!connection) return;
  setPaused(!paused);
  if (paused) clearOutline();
  status.textContent = paused ? LIVE_PAUSED : connectedText;
  watchQuiet();
});

popoutButton.addEventListener("click", () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL("panel.html#live") });
});

// A tab opened from the panel asks for the pairing code; a connected panel answers. The code
// goes only between this extension's own pages.
const handover = typeof BroadcastChannel === "function" ? new BroadcastChannel(HANDOVER) : undefined;
handover?.addEventListener("message", (event: MessageEvent) => {
  const message = event.data as { type?: string; pairing?: string } | null;
  if (message?.type === "want" && connection && currentPairing) {
    handover.postMessage({ type: "pairing", pairing: currentPairing });
    // One list at a time: the tab takes over, so this panel stops adding lines.
    disconnect();
    status.textContent = "The live view is open in a full tab. Connect here again to bring it back.";
  } else if (message?.type === "pairing" && WIDE && !connection && typeof message.pairing === "string") {
    pairingInput.value = message.pairing;
    void connect();
  }
});

modeSelect.value = WIDE ? "live" : storedView();
if (WIDE) document.body.classList.add("wide");
showView(currentView());
if (WIDE) handover?.postMessage({ type: "want" });
modeSelect.addEventListener("change", () => {
  const view = currentView();
  try {
    if (!WIDE) localStorage.setItem(MODE_KEY, view);
  } catch {
    // The choice still applies for this session.
  }
  showView(view);
  if (view !== "live" && lastTab !== undefined) void read(lastTab);
});

chrome.runtime.onMessage.addListener((message) => {
  const m = message as Partial<ReadMessage> | null;
  if (m?.type === "read" && typeof m.tabId === "number") void read(m.tabId);
});

// Another tab came to the front: follow it, if the browser lets us read it. A tab is readable
// once the toolbar icon has been pressed on it; otherwise the line under the bar says to press it.
// The full tab view stays with the page it was given, since it may sit in a window of its own.
if (!WIDE) {
  chrome.tabs.onActivated?.addListener(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(
      ([tab]) => {
        if (tab?.id === undefined || tab.id === lastTab) return;
        lastTab = tab.id;
        if (currentView() === "live" && wantsRead()) void readForOutline(tab.id);
      },
      () => {},
    );
  });
}

void chrome.tabs.query({ active: true, currentWindow: true }).then(
  ([tab]) => {
    if (tab?.id !== undefined && lastTab === undefined) void read(tab.id);
  },
  () => {},
);
