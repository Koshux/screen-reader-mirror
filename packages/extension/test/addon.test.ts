// @vitest-environment happy-dom
/**
 * SPEC-014 AC-16, AC-17, AC-19 and ADR-0007: the NVDA add-on carried in the extension is one
 * unchanged built file, with its licence text, a notice, and a recorded sum; the panel offers
 * it and names its version, licence and source.
 */
import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { CARRIED, isOlder, newerAddonText } from "../src/liveText";

const root = join(__dirname, "..");
const folder = join(root, "addon");
const record = JSON.parse(readFileSync(join(folder, "addon.json"), "utf8")) as {
  file: string; version: string; sha256: string; licence: string; source: string; release: string;
};
const file = readFileSync(join(folder, record.file));

/** One named entry of a zip file, read from its central directory. An add-on file is a zip. */
function entry(zip: Buffer, name: string): string {
  let at = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(at + 10);
  at = zip.readUInt32LE(at + 16);
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const skip = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    if (zip.toString("utf8", at + 46, at + 46 + nameLength) === name) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return (method === 0 ? data : inflateRawSync(data)).toString("utf8");
    }
    at += 46 + nameLength + skip;
  }
  throw new Error(`${name} is not in the file`);
}

const unix = (text: string) => text.replace(/\r\n/g, "\n");

describe("the carried add-on file (AC-17, ADR-0007)", () => {
  it("matches its recorded SHA-256", () => {
    expect(createHash("sha256").update(file).digest("hex")).toBe(record.sha256);
  });

  it("is the version it is said to be, in its own manifest, its name, and the panel's words", () => {
    const manifest = entry(file, "manifest.ini");
    expect(manifest).toMatch(new RegExp(`^version = ${record.version.replace(/\./g, "\\.")}$`, "m"));
    expect(record.file).toBe(`screenReaderMirror-${record.version}.nvda-addon`);
    expect(CARRIED).toBe(record.version);
    expect(record.release.endsWith(`/v${record.version}`)).toBe(true);
  });

  it("comes with its licence text, the same text that is inside the file", () => {
    const beside = unix(readFileSync(join(folder, "COPYING"), "utf8"));
    expect(beside).toContain("GNU GENERAL PUBLIC LICENSE");
    expect(beside).toContain("Version 2, June 1991");
    expect(beside).toBe(unix(entry(file, "COPYING.txt")));
  });

  it("has a notice naming the work, its version, its licence and its source", () => {
    const notice = readFileSync(join(folder, "NOTICE.md"), "utf8");
    expect(notice).toContain(record.file);
    expect(notice).toContain(`version ${record.version}`);
    expect(notice).toContain("GNU General Public License, version 2 or later");
    expect(notice).toContain(record.source);
    expect(record.licence).toBe("GPL-2.0-or-later");
    expect(record.source).toBe("https://github.com/Koshux/screen-reader-mirror-nvda");
  });

  it("is the only thing of the add-on in this repository: no source file is copied in", () => {
    expect(readdirSync(folder).sort()).toEqual(["COPYING", "NOTICE.md", "addon.json", record.file].sort());
  });

  it("is copied into the built extension by the build", () => {
    const build = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts.build as string;
    expect(build).toContain("cpSync('addon','dist/addon',{recursive:true})");
  });
});

describe("the panel hands the file over (AC-16)", () => {
  document.body.innerHTML = readFileSync(join(root, "public", "panel.html"), "utf8");
  const step = document.querySelector("#setup ol.steps li")!;

  it("offers the file as a download in the first step, naming its version", () => {
    const link = step.querySelector<HTMLAnchorElement>("a#addon-download")!;
    expect(link.getAttribute("href")).toBe(`addon/${record.file}`);
    expect(link.hasAttribute("download")).toBe(true);
    expect(link.textContent).toBe(`Download Screen Reader Mirror for NVDA ${record.version}`);
    expect(step.textContent).toContain("Open the file; NVDA asks once whether to install it.");
  });

  it("says there that the add-on has its own licence, where its source is, and gives the licence text", () => {
    const notice = step.querySelector("#addon-notice")!;
    expect(notice.textContent).toContain("its own work, under its own licence");
    expect(notice.textContent).toContain("GPL-2 or later");
    // Written without a scheme: the panel page holds no address it could load (SPEC-002 AC-8).
    expect(notice.textContent).toContain(record.source.replace("https://", ""));
    const licence = notice.querySelector("a")!;
    expect(licence.getAttribute("href")).toBe("addon/COPYING");
    expect(licence.textContent).toBe("Licence text");
  });

  it("has a place for the newer file, hidden until an older add-on connects (AC-19)", () => {
    const offer = document.getElementById("addon-newer")!;
    expect(offer.hasAttribute("hidden")).toBe(true);
    expect(offer.closest("#setup")).toBeNull(); // the steps are folded away while connected
    expect(offer.hasAttribute("aria-live")).toBe(false);
    const link = offer.querySelector("a")!;
    expect(link.getAttribute("href")).toBe(`addon/${record.file}`);
    expect(link.textContent).toBe(`Download version ${record.version}`);
  });
});

describe("an older add-on than the one carried (AC-19)", () => {
  it("tells older from the same and from newer, by numbers and not by letters", () => {
    expect(isOlder("0.1.3", "0.2.0")).toBe(true);
    expect(isOlder("0.2.0", "0.2.0")).toBe(false);
    expect(isOlder("0.3.0", "0.2.0")).toBe(false);
    expect(isOlder("0.9.0", "0.10.0")).toBe(true);
    expect(isOlder("0.2", "0.2.0")).toBe(false);
    expect(isOlder("0.2", "0.2.1")).toBe(true);
  });

  it("does not call a version it cannot read older", () => {
    expect(isOlder("next", "0.2.0")).toBe(false);
    expect(isOlder("0.2.0-dev", "0.2.0")).toBe(false);
  });

  it("says which version connected, that it still works, and that a newer one is here", () => {
    const text = newerAddonText("0.1.3", "0.2.0")!;
    expect(text).toContain("Your NVDA add-on is 0.1.3.");
    expect(text).toContain("It still works.");
    expect(text).toContain("A newer one is here.");
  });

  it("says nothing for the same or a newer add-on", () => {
    expect(newerAddonText("0.2.0", "0.2.0")).toBeUndefined();
    expect(newerAddonText("0.3.0", "0.2.0")).toBeUndefined();
    expect(newerAddonText(CARRIED)).toBeUndefined();
  });

  it("does not claim to know what connected when no version was given", () => {
    // Add-ons before 0.2.0 and the terminal helper both give none.
    const text = newerAddonText(null, "0.2.0")!;
    expect(text).toContain("did not give a version");
    expect(text).toContain("If it is the NVDA add-on, it is older than 0.2.0.");
    expect(text).toContain("It still works.");
  });
});
