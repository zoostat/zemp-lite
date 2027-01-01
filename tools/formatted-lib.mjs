// The scripts whose layout is held to the released `zeff fmt` (release 0.5, step 37; open
// decision #376): every script of this repository, the studies' and the samples' among them,
// and every script of the sample projects in the engine's own source.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { engineSource } from "./engine-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Where what `zeff fmt` writes is kept: for each script, the SHA-256 of the text. */
export const KEPT = path.join(root, "tests", "scripts", "formatted.json");

export const digest = (text) => createHash("sha256").update(text).digest("hex");

/** Each script by the name it is kept under, in order, with its text. */
export function scripts() {
  const listed = spawnSync("git", ["ls-files", "-z", "*.zeff"], { cwd: root, encoding: "utf8" });
  if (listed.status !== 0) throw new Error(listed.stderr || "git ls-files failed");
  const found = new Map();
  for (const file of listed.stdout.split("\0").filter(Boolean)) {
    found.set(file, fs.readFileSync(path.join(root, file), "utf8"));
  }
  const samples = path.join(engineSource(), "samples");
  const walk = (folder, name) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const at = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(at, `${name}/${entry.name}`);
      else if (entry.name.endsWith(".zeff"))
        found.set(`${name}/${entry.name}`, fs.readFileSync(at, "utf8"));
    }
  };
  walk(samples, "zeff/samples");
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1)));
}
