// The studies of the example projects as the repository keeps them (release 0.4.1, step 18a;
// open decision #433, as amended): one folder a study under `examples/studies/`, each a whole
// project as its reader is given it, with, beside it, what the repository alone needs.
//
// What travels to a reader is the project: `zeff.toml`, `README.md`, `refs.bib`, and all of
// `data/`, `scripts/`, `output/` and `paper/`. What stays here is `expected/`, the prints of
// each script as the released engine made them, which the routine holds the worker to
// (`tools/check-studies.mjs`).
import fs from "node:fs";
import path from "node:path";

/** Every file under a folder, by its path from it, with `/` between the parts, in order. */
export function filesOf(folder, under = "") {
  return fs
    .readdirSync(path.join(folder, under), { withFileTypes: true })
    .filter((entry) => entry.name !== ".DS_Store")
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((entry) => {
      const at = under === "" ? entry.name : `${under}/${entry.name}`;
      return entry.isDirectory() ? filesOf(folder, at) : [at];
    });
}

/** The studies kept, by their folders' names, in order. */
export function studies(root) {
  const folder = path.join(root, "examples", "studies");
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && fs.existsSync(path.join(folder, entry.name, "zeff.toml")),
    )
    .map((entry) => entry.name)
    .sort();
}

/** Whether a file of a study's folder is part of the project its reader is given. */
export const travels = (file) => !file.startsWith("expected/");

/** The scripts of a study, in the order their numbers give. */
export const scriptsOf = (folder) =>
  filesOf(folder).filter((file) => /^scripts\/[^/]+\.zeff$/.test(file));

/**
 * A study run through the engine (the worker's build for Node, `worker/pkg/node`) and held to
 * what is kept of it: `said` is every way it differs, and is empty where it is the study kept.
 * Its scripts are run in their order in one project, as a reader runs them. The project is
 * given every file a reader is given but those of `output/`, so that each of them is written
 * again here: a kept file no script writes is said, as is a file written that is not kept.
 */
export function held(engine, folder, name) {
  const read = (file) => fs.readFileSync(path.join(folder, file));
  const said = [];
  const version = engine.engineVersion();
  const pinned = /^zeff = "([^"]*)"/m.exec(read("zeff.toml").toString("utf8"))?.[1];
  if (pinned !== version) said.push(`zeff.toml names Zeff ${pinned}, and the engine is ${version}`);
  const project = new engine.Project(name);
  const all = filesOf(folder);
  for (const file of all.filter(travels)) {
    if (!file.startsWith("output/")) project.add_file(file, read(file));
  }
  const kept = all.filter((file) => file.startsWith("output/"));
  const written = new Set();
  let printed = 0;
  const scripts = scriptsOf(folder);
  for (const script of scripts) {
    const text = read(script).toString("utf8");
    const done = JSON.parse(project.run(script, text, 0));
    printed += done.stdout.split("\n").length - 1;
    if (done.exit_code !== 0) said.push(`${script} ended with exit code ${done.exit_code}`);
    const stem = path.basename(script, ".zeff");
    for (const [which, now] of [
      ["stdout", done.stdout],
      ["stderr", done.stderr],
    ]) {
      const file = `expected/${stem}.${which}`;
      if (!all.includes(file)) said.push(`${file} is not kept`);
      else if (read(file).toString("utf8") !== now) said.push(`${file} differs`);
    }
    for (const file of done.written) {
      written.add(file);
      const now = project.file(file);
      if (!kept.includes(file)) said.push(`${script} writes ${file}, which is not kept`);
      else if (now === undefined || !Buffer.from(now).equals(read(file))) {
        said.push(`${file} differs`);
      }
    }
  }
  for (const file of kept) {
    if (!written.has(file)) said.push(`${file} is kept, and no script writes it`);
  }
  project.free();
  return { scripts: scripts.length, printed, kept: kept.length, said };
}
