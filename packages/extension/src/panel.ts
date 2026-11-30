/**
 * The side panel's glue (SPEC-002 §3): reads the active tab when it opens, reads a tab when the
 * service worker asks, and reads the last tab again when the mode changes.
 */
import type { Mode, ReadMessage } from "./messages";
import { readTab, type ReadResult } from "./read";
import { renderLines, renderMirrorRow, renderMismatches, renderRows, renderUtterance, spokenSummaryText, summaryText, unrecordedText, utteranceText } from "./render";
import { listen, parsePairing, type LiveEnd } from "./live";
import { depthAfter, depthFor, mirrorPieces } from "./mirror";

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
/** How deep in lists and regions the mirror drawing is, from what NVDA has said so far. */
let mirrorDepth = 0;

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
const LIVE_IDLE = "Not connected. Start the helper, paste its pairing code, and press Connect.";
const LIVE_ENDS: Readonly<Record<LiveEnd, string>> = {
  stopped: "Disconnected.",
  unreachable: "No helper found. Run pnpm nvda:listen in the screen-reader-mirror folder and use the pairing code it prints.",
  "wrong-code": "The helper did not accept that pairing code. Copy the code from its terminal window again.",
  locked: "Too many wrong codes. The helper is refusing connections for one minute.",
  refused: "Something answered at that address, but it is not the helper. Check the pairing code.",
  lost: "The connection to the helper ended. If you stopped it, start it again and connect with its new code.",
};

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

function show(result: ReadResult, mode: Mode): void {
  // Cleared in every case, so a list from an earlier read is never left looking current (AC-7).
  list.replaceChildren();
  mismatches.replaceChildren();
  mismatchSection.hidden = true;
  unrecorded.textContent = "";
  unrecorded.hidden = true;
  caveat.hidden = mode !== "nvda";
  listHeading.textContent = mode === "nvda" ? "What NVDA says" : "Reading order";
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
  } else {
    list.append(...renderRows(document, result.interpretation));
  }
  mismatches.append(...renderMismatches(document, result.interpretation, spoken));
  mismatchSection.hidden = result.interpretation.mismatches.length === 0;
  status.textContent = spoken ? spokenSummaryText(result.interpretation, spoken) : summaryText(result.interpretation, mode);
}

async function read(tabId: number): Promise<void> {
  lastTab = tabId;
  if (currentView() === "live") return; // the live view does not read the tab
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
  connection?.abort();
  connection = undefined;
  clearTimeout(quietTimer);
  connectButton.textContent = "Connect";
  pauseButton.disabled = true;
  setPaused(false);
}

function watchQuiet(): void {
  clearTimeout(quietTimer);
  if (paused) return; // silence is expected while paused
  quietTimer = setTimeout(() => {
    status.textContent =
      "Connected, but NVDA has said nothing for 20 seconds. If you are using it, check that its logging " +
      "level is Input/output (NVDA Settings, Privacy and security).";
    quietTimer = undefined;
  }, QUIET_MS);
  // Back from the hint: say so once. The status is not touched for each utterance, or NVDA
  // would read it and feed this view.
  if (status.textContent !== connectedText && status.textContent?.startsWith("Connected, but")) status.textContent = connectedText;
}

async function connect(): Promise<void> {
  const pairing = parsePairing(pairingInput.value);
  if (!pairing) {
    status.textContent = "That is not a pairing code. It looks like 51712-K7QFM2XD9TRAB3CE and is printed by pnpm nvda:listen.";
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
      onOpen(nvda) {
        connectedText = `Connected${nvda ? ` to NVDA ${nvda}` : ""}. Move through a page with NVDA; what it says is listed below.`;
        status.textContent = connectedText;
        pauseButton.disabled = false;
        // Bring the controls to the top and start following from here.
        document.getElementById("live-bar")?.scrollIntoView({ block: "start" });
        pinned = true;
        watchQuiet();
      },
      onSpeech(parts) {
        // Paused: dropped, not held back. What NVDA says elsewhere never reaches the list.
        if (paused || utteranceText(parts) === "") return;
        // Both lists are kept, so switching between them loses nothing.
        const item = renderUtterance(document, parts);
        transcript.append(item);
        const pieces = mirrorPieces(parts);
        const drawn = renderMirrorRow(document, pieces, depthFor(mirrorDepth, pieces));
        mirrorDepth = depthAfter(mirrorDepth, pieces);
        mirror.append(drawn);
        while (transcript.childElementCount > MAX_TRANSCRIPT) transcript.firstElementChild?.remove();
        while (mirror.childElementCount > MAX_TRANSCRIPT) mirror.firstElementChild?.remove();
        // Follow the newest line only when asked to, and only when the reader is already at
        // the end: scrolling back to read is never undone by the next line.
        if (followBox.checked && pinned) window.scrollTo(0, document.documentElement.scrollHeight);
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
    caveat.hidden = true;
    unrecorded.hidden = true;
    status.textContent = LIVE_IDLE;
  } else {
    disconnect();
  }
}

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
  mirror.replaceChildren();
  mirrorDepth = 0;
});
for (const choice of liveViewChoices) {
  choice.addEventListener("change", () => {
    const words = liveViewChoices.find((c) => c.checked)?.value === "words";
    mirror.hidden = words;
    mirrorHint.hidden = words;
    transcript.hidden = !words;
  });
}
pauseButton.addEventListener("click", () => {
  if (!connection) return;
  setPaused(!paused);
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

void chrome.tabs.query({ active: true, currentWindow: true }).then(
  ([tab]) => {
    if (tab?.id !== undefined && lastTab === undefined) void read(tab.id);
  },
  () => {},
);
