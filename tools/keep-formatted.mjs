// Writes `tests/scripts/formatted.json` with the released command line: a project is made of a
// copy of every script (`formatted-lib.mjs`), `zeff fmt` is run on it, and the digest of each
// script as it then stands is kept. Made again when the engine is, or when a script changes.
//
// Usage: node tools/keep-formatted.mjs <the released zeff>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { KEPT, digest, scripts } from "./formatted-lib.mjs";

const zeff = process.argv[2];
if (zeff === undefined) {
  console.error("name the released zeff: node tools/keep-formatted.mjs <zeff>");
  process.exit(1);
}
const version = spawnSync(zeff, ["--version"], { encoding: "utf8" }).stdout.trim().split(" ")[1];
const project = fs.mkdtempSync(path.join(os.tmpdir(), "formatted-"));
try {
  fs.writeFileSync(
    path.join(project, "zeff.toml"),
    `[project]\nname = "formatted"\nzeff = "${version}"\nedition = "preview"\n`,
  );
  const all = scripts();
  // A folder of its own for each: a name that begins with a dot, or is a project of its own,
  // would be passed over.
  const placed = [...all].map(([name, text], at) => {
    const file = path.join(project, "scripts", `s${at}`, "main.zeff");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return [name, text, file];
  });
  const done = spawnSync(path.resolve(zeff), ["fmt"], { cwd: project, encoding: "utf8" });
  if (done.status !== 0) throw new Error(done.stderr || done.stdout);
  let changed = 0;
  const kept = {};
  for (const [name, text, file] of placed) {
    const written = fs.readFileSync(file, "utf8");
    if (written !== text) changed += 1;
    kept[name] = digest(written);
  }
  fs.writeFileSync(KEPT, `${JSON.stringify({ zeff: version, scripts: kept }, null, 2)}\n`);
  console.log(`${placed.length} scripts kept, ${changed} of them laid out anew, by ${version}`);
} finally {
  fs.rmSync(project, { recursive: true });
}
