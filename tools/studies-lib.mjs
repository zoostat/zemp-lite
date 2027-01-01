// The studies of the example projects as the repository keeps them (release 0.4.1, step 18a;
// open decision #433, as amended): one folder a study under `examples/studies/`, each a whole
// project as its reader is given it, with, beside it, what the repository alone needs.
//
// What travels to a reader is the project: `zeff.toml`, `README.md`, `refs.bib`, and all of
// `data/`, `scripts/`, `output/` and `paper/`. What stays here is `expected/`, the prints of
// each script as the released engine made them, which the routine holds the worker to
// (`tools/check-studies.mjs`), and `about.json`, the few words the list of example projects
// shows for the study.
//
// From step 18b the build makes of each study one zip, and of the studies a list
// (`vite.config.ts`): each study's words, and its zip's address, size and SHA-256, which the
// page holds what it fetched to. A zip is the same bytes whenever it is made of the same
// files, and its address holds the head of its digest, so a study that changes is asked for at
// another address.
//
// From release 0.5, step 41 (open decision #433, point 6 of what a study holds), a study
// travels with the record of its author's run. The author's replication package, made by the
// command line of the released engine, is kept in `tests/packages/study-<name>.zip`, and what
// the released `zeff verify` answered of it in `tests/packages/verified/`. Of the package the
// zip takes the first page, the data manifest and the record of each run, and lays them
// beside the study's own files: the zip is then a replication package itself, which the app
// opens as one and which `zeff verify` at a computer verifies. A study whose package is not
// of the study as it is kept, or of which the released `zeff verify` did not answer
// *identical*, is not published: no zip is made of it, and the build stops.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { readZip, writeZip } from "../src/project/zip.ts";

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

/** What the list of example projects shows for a study: kept beside it, in its folder. */
export const ABOUT = "about.json";

/** Whether a file of a study's folder is part of the project its reader is given. */
export const travels = (file) => !file.startsWith("expected/") && file !== ABOUT;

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

/** The licences a study's data may be passed on by, as the list writes them. */
export const LICENCES = ["Public domain", "CC0", "CC BY 4.0"];

/** The words of a study the list shows, each a line of its own in `about.json`. */
const WORDS = ["title", "question", "study", "data", "licence"];

/**
 * What a study says of itself for the list (`about.json`): its place among the studies, its
 * title, the question it asks, the study it works again, its data in a few words and their
 * licence. Throws, naming the file, where it is not exactly that: the list is made of nothing
 * the study does not say.
 */
export function aboutOf(folder) {
  const file = path.join(folder, ABOUT);
  const wrong = (why) => new Error(`${file} ${why}`);
  let about;
  try {
    about = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw wrong(`cannot be read: ${error.message}`);
  }
  if (about === null || typeof about !== "object" || Array.isArray(about)) {
    throw wrong("does not hold the words of a study");
  }
  const wanted = ["place", ...WORDS];
  const held = Object.keys(about);
  const missing = wanted.filter((key) => !held.includes(key));
  const more = held.filter((key) => !wanted.includes(key));
  if (missing.length > 0) throw wrong(`does not say ${missing.join(", ")}`);
  if (more.length > 0) throw wrong(`says ${more.join(", ")}, which the list does not show`);
  if (!Number.isInteger(about.place) || about.place < 1) {
    throw wrong("gives a place that is not a whole number from 1");
  }
  for (const word of WORDS) {
    const said = about[word];
    if (typeof said !== "string" || said === "" || said !== said.trim() || /[\r\n\t]/.test(said)) {
      throw wrong(`gives no ${word} that is one line of words`);
    }
  }
  // A study is opened as a project named by its title, and a project's name has 80 characters at most.
  if ([...about.title].length > 80) throw wrong("gives a title of more than 80 characters");
  if (!LICENCES.includes(about.licence)) {
    throw wrong(`gives the licence ${about.licence}, and the list knows ${LICENCES.join(", ")}`);
  }
  return about;
}

/** The first page of a replication package, at its top: the engine's name for it. */
const FIRST_PAGE = "REPLICATION.md";

/** The run whose record a file of a package is, `.zeff/runs/<run>/run.json`; `null` for any other. */
const runOf = (file) => /^\.zeff\/runs\/([^/]+)\/run\.json$/.exec(file)?.[1] ?? null;

/**
 * Whether a file of a package is of its author's record: the first page and, of the engine's
 * own folder, the three kinds of file a package brings (the data manifest, the record of a
 * run, a file of a data root), as the app takes them from one (`src/project/package.ts`).
 */
const ofRecord = (file) =>
  file === FIRST_PAGE ||
  file === ".zeff/data.json" ||
  runOf(file) !== null ||
  (file.startsWith(".zeff/roots/") && file.length > ".zeff/roots/".length);

/** The folder of a study, and where its author's package and the released answer are kept. */
const folderOf = (root, name) => path.join(root, "examples", "studies", name);
export const packageOf = (root, name) => path.join(root, "tests", "packages", `study-${name}.zip`);
export const answerOf = (root, name) =>
  path.join(root, "tests", "packages", "verified", `study-${name}.json`);

/** What a study's package may unpack to: far more than any does, and no more than a machine has. */
const PACKAGE_LIMITS = { whole: 500_000_000, entries: 10_000 };

/**
 * The record of a study's author: of the package kept for it, the files that travel with the
 * study (the first page, the data manifest, the record of each run), the runs they are of,
 * and `said`, every reason the study may not be published with them, which is empty where it
 * may. The package must be of the study as it is kept: every file of the project it holds is
 * the study's to the byte, the project file and every script are in it, and each script has
 * the record of a run. And the released `zeff verify` must have answered *identical* of this
 * package, by the runs its answer names.
 */
export async function recordOf(root, name) {
  const folder = folderOf(root, name);
  const none = (why) => ({ files: [], runs: [], said: [why] });
  if (!fs.existsSync(packageOf(root, name))) {
    return none(`tests/packages/study-${name}.zip, the package of its author's runs, is not kept`);
  }
  let held;
  try {
    held = await readZip(new Uint8Array(fs.readFileSync(packageOf(root, name))), PACKAGE_LIMITS);
  } catch (error) {
    return none(`tests/packages/study-${name}.zip cannot be read: ${error.message}`);
  }
  const said = [];
  const files = held.files
    .filter((file) => ofRecord(file.path))
    .map((file) => ({ path: file.path, bytes: file.bytes }));
  const runs = files
    .map((file) => runOf(file.path))
    .filter((run) => run !== null)
    .sort();
  if (!files.some((file) => file.path === FIRST_PAGE)) said.push("its package has no first page");
  // The package is of the study as it is kept.
  const own = filesOf(folder).filter(travels);
  for (const file of held.files) {
    if (ofRecord(file.path)) continue;
    if (file.path.startsWith(".zeff/")) {
      said.push(`its package holds ${file.path}, which no package brings`);
    } else if (!own.includes(file.path)) {
      said.push(`${file.path} is in its author's package and not in the study`);
    } else if (!Buffer.from(file.bytes).equals(fs.readFileSync(path.join(folder, file.path)))) {
      said.push(`${file.path} is not as its author ran it`);
    }
  }
  // Each script was run by its author, and the record says of which script it is.
  const recorded = new Map();
  for (const file of files) {
    const run = runOf(file.path);
    if (run === null) continue;
    try {
      recorded.set(JSON.parse(Buffer.from(file.bytes).toString("utf8")).script, run);
    } catch {
      said.push(`${file.path} cannot be read`);
    }
  }
  for (const needed of ["zeff.toml", ...scriptsOf(folder)]) {
    if (!held.files.some((file) => file.path === needed)) {
      said.push(`${needed} is not in its author's package`);
    } else if (needed !== "zeff.toml" && !recorded.has(needed)) {
      said.push(`${needed} has no record of its author's run`);
    }
  }
  // What the released command line answered of this package.
  let answer = null;
  try {
    answer = JSON.parse(fs.readFileSync(answerOf(root, name), "utf8"));
  } catch {
    said.push(`what the released \`zeff verify\` answered of its package is not kept`);
  }
  if (answer !== null) {
    const verdict = answer.json?.verdict;
    if (answer.exit_code !== 0 || verdict !== "identical") {
      said.push(`the released \`zeff verify\` answered ${verdict ?? "nothing"} of its package`);
    }
    const answered = (answer.json?.scripts ?? []).map((one) => one.run).sort();
    if (answered.join(" ") !== runs.join(" ")) {
      said.push(
        "the answer kept of the released `zeff verify` is of other runs than its package's",
      );
    }
  }
  return { files, runs, said };
}

/** Two paths in the order a folder's files are listed in: part by part, each by its name. */
function byPath(a, b) {
  const [one, two] = [a.split("/"), b.split("/")];
  for (let at = 0; at < Math.min(one.length, two.length); at += 1) {
    if (one[at] !== two[at]) return one[at] < two[at] ? -1 : 1;
  }
  return one.length - two.length;
}

/**
 * The moment every file of a study's zip carries: the first a zip can say, so that a zip says
 * nothing of when it was made and is the same bytes whenever it is made.
 */
const MOMENT = new Date(1980, 0, 1, 0, 0, 0);

/**
 * A study as it travels: one zip of the files its reader is given, each by its path from the
 * project's folder, and with them the record of its author's runs (`recordOf`), written by
 * the app's own writer (`src/project/zip.ts`), whose reader opens it. With it, how many files
 * it holds, their bytes in all, and the author's runs. Throws where the study may not be
 * published with its record, with every reason.
 */
export async function zipOf(root, name) {
  const folder = folderOf(root, name);
  const record = await recordOf(root, name);
  if (record.said.length > 0) {
    throw new Error(`the study ${name} is not published: ${record.said.join("; ")}`);
  }
  const own = filesOf(folder)
    .filter(travels)
    .map((file) => ({
      path: file,
      bytes: new Uint8Array(fs.readFileSync(path.join(folder, file))),
    }));
  const taken = own.find((file) => ofRecord(file.path) || file.path.startsWith(".zeff/"));
  if (taken !== undefined) {
    throw new Error(`the study ${name} is not published: it keeps ${taken.path} itself`);
  }
  const files = [...own, ...record.files].sort((a, b) => byPath(a.path, b.path));
  return {
    zip: await writeZip({ files, folders: [] }, MOMENT),
    files: files.length,
    unpacked: files.reduce((sum, file) => sum + file.bytes.length, 0),
    runs: record.runs,
  };
}

/**
 * A study as it travels, verified by the engine as the app's **Verify** verifies it (release
 * 0.5, step 31): the project a reader is given, the author's record with it, every script run
 * again from nothing and compared with that record. `said` is every way the answer is not
 * what the released `zeff verify` answered of the study's package, to the letter, and is
 * empty where the study is verified *identical* in the same words. The engine is the
 * worker's build for Node (`worker/pkg/node`).
 */
export async function verified(engine, root, name) {
  let made;
  try {
    made = await zipOf(root, name);
  } catch (error) {
    return { verdict: null, said: [error.message] };
  }
  const held = await readZip(made.zip, { whole: made.unpacked, entries: made.files });
  const shown = `study-${name}.zip`;
  const project = new engine.Project(name);
  let ours;
  try {
    for (const file of held.files) project.add_file(file.path, file.bytes);
    ours = JSON.parse(project.verify(shown, made.runs.join("\n")));
  } finally {
    project.free();
  }
  if (ours.ok !== true) return { verdict: null, said: [`not verified: ${ours.message}`] };
  const theirs = JSON.parse(fs.readFileSync(answerOf(root, name), "utf8"));
  const said = [];
  if (ours.verdict !== "identical") {
    const differs = (ours.report?.scripts ?? []).flatMap((script) =>
      (script.differences ?? []).map((one) => `${script.script}: ${one.sentence}`),
    );
    said.push(`verified as ${ours.verdict}`, ...differs);
  }
  if (ours.text !== theirs.stdout) {
    said.push("the engine's answer is not, to the letter, what the released `zeff verify` printed");
  }
  return { verdict: ours.verdict, said };
}

/** The address a study's zip is served at: its name, and the head of its digest. */
export const addressOf = (name, sha256) => `/assets/study-${name}-${sha256.slice(0, 10)}.zip`;

/**
 * The list of the example projects, in the order of their places, and the zip of each by its
 * address. Throws where a study does not say what the list shows, or where the places are not
 * 1, 2, 3 and so on with none twice.
 */
export async function listOf(root) {
  const made = [];
  for (const name of studies(root)) {
    const { place, title, question, study, data, licence } = aboutOf(folderOf(root, name));
    const { zip, files, unpacked } = await zipOf(root, name);
    const sha256 = createHash("sha256").update(zip).digest("hex");
    made.push({
      place,
      zip,
      listed: {
        name,
        title,
        question,
        study,
        data,
        licence,
        url: addressOf(name, sha256),
        bytes: zip.length,
        sha256,
        files,
        unpacked,
      },
    });
  }
  made.sort((a, b) => a.place - b.place);
  if (made.some((one, index) => one.place !== index + 1)) {
    const places = made.map((one) => `${one.listed.name} ${one.place}`).join(", ");
    throw new Error(`the studies' places are not 1 to ${made.length}, each once: ${places}`);
  }
  return {
    list: made.map((one) => one.listed),
    zips: new Map(made.map((one) => [one.listed.url, one.zip])),
  };
}
