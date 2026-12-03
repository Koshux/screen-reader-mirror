/**
 * The live view's words about its connection (SPEC-014 AC-18). Each way of not being connected
 * names the part that is missing and the one thing to do. They are written for the NVDA add-on,
 * which is what a developer has; the terminal helper is the tool's own development aid.
 */
import type { LiveEnd } from "./live";

/** The item in NVDA's Tools menu that starts and stops the add-on. */
export const MENU = "Tools, Screen Reader Mirror";

export const LIVE_IDLE = `Not connected. In NVDA's menu choose ${MENU}, paste the pairing code here, and press Connect.`;

export const BAD_CODE =
  "That is not a pairing code. It looks like 51712-K7QFM2XD9TRAB3CE. NVDA puts it on the clipboard when you choose " +
  `${MENU} in its menu.`;

export const LIVE_ENDS: Readonly<Record<LiveEnd, string>> = {
  stopped: "Disconnected.",
  unreachable:
    "Nothing answered on this computer. If NVDA is not running, start it. If it is running, choose " +
    `${MENU} in NVDA's menu: that starts it and gives a new pairing code.`,
  "wrong-code":
    `NVDA did not accept that code. Choose ${MENU} twice in NVDA's menu (off, then on) for a new code, and paste it here.`,
  locked: "Too many wrong codes. NVDA is refusing connections for one minute. Wait, then connect with the current code.",
  refused:
    "Something answered at that address, but it is not Screen Reader Mirror in NVDA. Check the pairing code: " +
    `choose ${MENU} in NVDA's menu for a new one.`,
  lost: `The connection ended. If you stopped it in NVDA, choose ${MENU} again and paste the new code.`,
};

/** Connected, and nothing heard for a while. */
export const QUIET =
  "Connected, but NVDA has said nothing for 20 seconds. Move through a page with NVDA. " +
  "If you use the terminal helper instead of the add-on, check NVDA's logging level (see the helper's README).";
