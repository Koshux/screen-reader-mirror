import type { ActionApi, ChromeTab } from "./chrome";
import type { ReadMessage } from "./messages";

/**
 * The toolbar icon was pressed on a tab (SPEC-002 AC-1, AC-3). Pressing it is what grants access
 * to that tab. The panel is opened first, while the user gesture still counts; then an open
 * panel is asked to read the tab. A panel that is still loading misses the message and reads the
 * active tab itself when it starts, so a missing listener is not an error.
 */
export function onActionClicked(api: ActionApi, tab: ChromeTab): void {
  if (tab.id === undefined) return;
  api.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  const message: ReadMessage = { type: "read", tabId: tab.id };
  api.runtime.sendMessage(message).catch(() => {});
}
