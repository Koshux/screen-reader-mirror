/**
 * The side panel's glue (SPEC-002 §3): reads the active tab when it opens, reads a tab when the
 * service worker asks, and reads the last tab again when the mode changes.
 */
import type { Mode, ReadMessage } from "./messages";
import { readTab, type ReadResult } from "./read";
import { renderLines, renderMismatches, renderRows, spokenSummaryText, summaryText, unrecordedText } from "./render";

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

const MODES: readonly Mode[] = ["w3c", "chrome", "nvda"];
const asMode = (value: string | null): Mode => MODES.find((mode) => mode === value) ?? "w3c";

let lastTab: number | undefined;
let latest = 0;

function storedMode(): Mode {
  try {
    return asMode(localStorage.getItem(MODE_KEY));
  } catch {
    return "w3c";
  }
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
  const mine = ++latest;
  const mode = currentMode();
  const result = await readTab(chrome.scripting, tabId, mode);
  if (mine === latest) show(result, mode); // a newer read has started: drop this one
}

modeSelect.value = storedMode();
modeSelect.addEventListener("change", () => {
  try {
    localStorage.setItem(MODE_KEY, currentMode());
  } catch {
    // The choice still applies for this session.
  }
  if (lastTab !== undefined) void read(lastTab);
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
