/** SPEC-002 AC-1, AC-3: a press of the toolbar icon opens the panel and asks it to read the tab. */
import { describe, it, expect } from "vitest";
import type { ActionApi } from "../src/chrome";
import { onActionClicked } from "../src/action";

function fake(noListener = false) {
  const log: unknown[] = [];
  const api: ActionApi = {
    action: { onClicked: { addListener: () => {} } },
    sidePanel: {
      open: async (options) => {
        log.push(["open", options]);
      },
    },
    runtime: {
      sendMessage: async (message) => {
        log.push(["send", message]);
        if (noListener) throw new Error("Receiving end does not exist");
      },
    },
  };
  return { api, log };
}

describe("onActionClicked", () => {
  it("opens the panel for the tab's window first, then asks for a read of that tab", () => {
    const { api, log } = fake();
    onActionClicked(api, { id: 12, windowId: 3 });
    expect(log).toEqual([
      ["open", { windowId: 3 }],
      ["send", { type: "read", tabId: 12 }],
    ]);
  });

  it("does not fail when no panel is listening yet, and ignores a tab with no id", async () => {
    const { api, log } = fake(true);
    onActionClicked(api, { id: 1, windowId: 1 });
    await new Promise((resolve) => setTimeout(resolve, 0)); // an unhandled rejection would fail the run
    onActionClicked(api, { windowId: 1 });
    expect(log).toHaveLength(2);
  });
});
