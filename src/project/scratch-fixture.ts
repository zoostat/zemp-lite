// The Scratch project as a browser holds it from Zemp Lite 0.4, for the tests of release
// 0.4.1, step 20c (open decision #433, as amended, point 4): "A Scratch project that a browser
// already holds stays as an ordinary project of the user's, with its name and its files."
// Zemp Lite 0.4 made it in the folder `scratch`, under the name "Scratch", with the manifest
// of a new project, its three scripts and an empty `data` folder, and kept notes of it in the
// browser. Nothing of the app reads this file.
import instruments from "../../tests/sandbox/scripts/instruments.zeff?raw";
import main from "../../tests/sandbox/scripts/main.zeff?raw";
import plots from "../../tests/sandbox/scripts/plots.zeff?raw";
import type { Kept } from "../theme/theme";
import type { Folder } from "./folder";
import { manifest } from "./projects";

/** The folder Zemp Lite 0.4 kept the Scratch project in. */
export const SCRATCH = "scratch";

/** Its files as 0.4 wrote them, each by its path in the project. */
export const SCRATCH_FILES: Record<string, string> = {
  "zeff.toml": manifest("Scratch"),
  "scripts/main.zeff": main,
  "scripts/instruments.zeff": instruments,
  "scripts/plots.zeff": plots,
};

/** The notes 0.4 kept of it in the browser, with the time it was made and last opened. */
export function scratchNotes(at: number): Record<string, string> {
  return {
    "zemp-opened": JSON.stringify({ [SCRATCH]: at }),
    "zemp-made": JSON.stringify({ [SCRATCH]: at }),
    "zemp-scratch-examples": JSON.stringify(["instruments.zeff", "plots.zeff"]),
    "zemp-scratch-paper": "given",
  };
}

/**
 * Put the Scratch project of 0.4 into a browser's storage, with what its reader added to it
 * (`more`, by path), and its notes into the browser's record.
 */
export async function keepScratch(
  root: Folder,
  kept: Kept,
  more: Record<string, string> = {},
  at = 500,
): Promise<void> {
  const encoder = new TextEncoder();
  for (const [path, text] of Object.entries({ ...SCRATCH_FILES, ...more })) {
    await root.write(`projects/${SCRATCH}/${path}`, encoder.encode(text));
  }
  await root.make(`projects/${SCRATCH}/data`);
  for (const [key, value] of Object.entries(scratchNotes(at))) kept.setItem(key, value);
}

/** Every file and empty folder under a folder of the storage, by its path, with its text. */
export async function wholeOf(root: Folder, folder: string): Promise<Record<string, string>> {
  const decoder = new TextDecoder();
  const found: Record<string, string> = {};
  const walk = async (path: string): Promise<void> => {
    const entries = await root.list(path);
    if (entries.length === 0) found[`${path}/`] = "";
    for (const entry of entries) {
      const at = `${path}/${entry.name}`;
      if (entry.kind === "folder") await walk(at);
      else found[at] = decoder.decode((await root.read(at)) ?? new Uint8Array());
    }
  };
  await walk(folder);
  return found;
}
