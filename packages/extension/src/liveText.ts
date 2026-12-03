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

/** The version of the NVDA add-on file carried in `addon/` (ADR-0007). A test holds the two together. */
export const CARRIED = "0.2.0";

/** The numbers of a version such as "0.2.0", or undefined when it is not one. */
function numbers(version: string): number[] | undefined {
  return /^\d+(\.\d+)*$/.test(version) ? version.split(".").map(Number) : undefined;
}

/** True when `version` comes before `than`. A version that cannot be read is not called older. */
export function isOlder(version: string, than: string): boolean {
  const a = numbers(version);
  const b = numbers(than);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference !== 0) return difference < 0;
  }
  return false;
}

/**
 * What to say on connecting when a newer add-on is carried here than the one that connected
 * (SPEC-014 AC-19). Add-ons before 0.2.0 and the terminal helper give no version, and cannot be
 * told apart, so the words for them do not claim to know. Nothing when there is nothing newer.
 */
export function newerAddonText(addon: string | null, carried: string = CARRIED): string | undefined {
  if (addon === null) {
    return `What connected did not give a version. If it is the NVDA add-on, it is older than ${carried}. It still works.`;
  }
  return isOlder(addon, carried) ? `Your NVDA add-on is ${addon}. It still works. A newer one is here.` : undefined;
}

/** Connected, and nothing heard for a while. */
export const QUIET =
  "Connected, but NVDA has said nothing for 20 seconds. Move through a page with NVDA. " +
  "If you use the terminal helper instead of the add-on, check NVDA's logging level (see the helper's README).";
