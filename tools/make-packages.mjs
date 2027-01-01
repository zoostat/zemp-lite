// Makes the replication packages kept in `tests/packages/` (release 0.5, step 30; open
// decision #117): one of each sample project of the released Zeff engine and one of each
// study of `examples/studies/`, made by the command line of the released engine, which is the
// only maker of a package. Each project is copied to a folder of its own outside the
// repository, each of its scripts is run there by `zeff run`, in the order of their names,
// and `zeff export replication` writes the package.
//
// The tests open these packages as a reader's own (`src/project/packages.node.test.ts`). A
// package holds the record of its author's run, with the day and time of the run, so one made
// again is not the same bytes: they are made again only when the engine changes, and the
// README of the folder says when they were made.
//
// Usage: node tools/make-packages.mjs [name ...]
//        With names (`study-working-from-home`), only those packages are made, and the others
//        are left as they are: a study added between two engines has its package made alone.
//        (needs the released command line at `worker/target/zeff-<version>/bin/zeff`, built
//        as the README of `tests/scripts/` says, and is run by hand: the routine does not)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filesOf, studies } from "./studies-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// The engine this release carries, whose released command line makes the packages.
const pinned = "0.11.0";
const zeff = path.join(root, "worker", "target", `zeff-${pinned}`, "bin", "zeff");
if (!fs.existsSync(zeff)) {
  console.error(`The released command line is not at ${zeff}.`);
  process.exit(1);
}

// Where cargo keeps the engine's source: beside the manifest of one of its crates.
const metadata = spawnSync("cargo", ["metadata", "--format-version", "1", "--locked"], {
  cwd: path.join(root, "worker"),
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (metadata.status !== 0) {
  console.error(metadata.stderr || "cargo metadata failed");
  process.exit(1);
}
const crate = JSON.parse(metadata.stdout).packages.find((one) => one.name === "zeff-web");
const samples = path.resolve(crate.manifest_path, "..", "..", "..", "samples");

/** The projects: each by the name of its package, its folder, and which of its files are its own. */
const projects = [
  ...fs
    .readdirSync(samples)
    .sort()
    .filter((name) => fs.existsSync(path.join(samples, name, "scripts", "main.zeff")))
    .map((name) => ({
      name: `sample-${name}`,
      folder: path.join(samples, name),
      // What was expected of a sample, and what made its data, are not the project's.
      own: (file) => !file.startsWith("expected/") && !/\.(py|R)$/.test(file),
    })),
  ...studies(root).map((name) => ({
    name: `study-${name}`,
    folder: path.join(root, "examples", "studies", name),
    // What travels to a reader of a study (`studies-lib.mjs`).
    own: (file) => !file.startsWith("expected/") && file !== "about.json",
  })),
];

const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !projects.some((project) => project.name === name));
if (unknown.length > 0) {
  console.error(`No project makes a package named ${unknown.join(", ")}.`);
  process.exit(1);
}
const wanted = projects.filter((project) => asked.length === 0 || asked.includes(project.name));

const out = path.join(root, "tests", "packages");
fs.mkdirSync(out, { recursive: true });
const work = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-packages-"));
let failed = 0;
for (const project of wanted) {
  const at = path.join(work, project.name);
  for (const file of filesOf(project.folder).filter(project.own)) {
    fs.mkdirSync(path.dirname(path.join(at, file)), { recursive: true });
    fs.copyFileSync(path.join(project.folder, file), path.join(at, file));
  }
  const scripts = filesOf(at, "scripts").filter((file) => file.endsWith(".zeff"));
  for (const script of scripts) {
    const ran = spawnSync(zeff, ["run", script], { cwd: at, encoding: "utf8" });
    if (ran.status !== 0) {
      failed += 1;
      console.error(`${project.name}: \`zeff run ${script}\` ended with ${ran.status}`);
    }
  }
  const made = spawnSync(
    zeff,
    ["export", "replication", "--out", path.join(out, `${project.name}.zip`)],
    { cwd: at, encoding: "utf8" },
  );
  if (made.status !== 0) {
    failed += 1;
    console.error(`${project.name}: ${made.stderr.trim()}`);
  } else {
    const size = fs.statSync(path.join(out, `${project.name}.zip`)).size;
    console.log(
      `${project.name}.zip  ${scripts.length} scripts, ${size.toLocaleString("en-GB")} bytes`,
    );
  }
}
fs.rmSync(work, { recursive: true, force: true });
console.log(`${wanted.length} packages by Zeff ${pinned}, in tests/packages/`);
process.exit(failed === 0 ? 0 : 1);
