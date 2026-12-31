// Keeps what the released `zeff verify` says of each replication package of `tests/packages/`
// (release 0.5, step 31; open decision #117), which the app's **Verify** is held to, and
// makes the packages that are wrong or of another kind, in `tests/packages/more/`:
//
//   panel-figure.zip     the panel sample's package with one figure of a data file changed
//   panel-missing.zip    with a data file taken out
//   panel-script.zip     with a statement added to its script
//   panel-external.zip   with a step made outside the engine listed in its record
//   panel-pinned.zip     pinned to Zeff 0.10.0
//   pay.zip              a package whose first script reads a data root it leaves out
//
// The first five are the bytes of `sample-panel.zip` changed, written the same at every
// making. `pay.zip` is a small project made here and packaged by the released command
// line: it holds the moment of its runs, so it is made only where it is not there yet, or
// with `--again`.
//
// Of each package the answer is kept in `tests/packages/verified/<name>.json`: the exit
// code of `zeff verify <name>.zip`, what it printed, what it said in error, and what
// `--format json` gave.
//
// Usage: node tools/verify-packages.mjs [--again]
//        (needs the released command line at `worker/target/zeff-<version>/bin/zeff`, and is
//        run by hand: the routine does not)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pinned = "0.11.0";
const zeff = path.join(root, "worker", "target", `zeff-${pinned}`, "bin", "zeff");
if (!fs.existsSync(zeff)) {
  console.error(`The released command line is not at ${zeff}.`);
  process.exit(1);
}
const packages = path.join(root, "tests", "packages");
const more = path.join(packages, "more");
const verified = path.join(packages, "verified");
fs.mkdirSync(more, { recursive: true });
fs.mkdirSync(verified, { recursive: true });

/** Run a command; stop where it fails and was not expected to. */
function ran(command, given, options = {}) {
  return spawnSync(command, given, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...options });
}

// The five packages changed from the panel sample's, by the reference's zip writer: every
// entry at the moment a zip counts from, so the same bytes at every making.
const CHANGES = `
import sys, zipfile
source, folder = sys.argv[1], sys.argv[2]
old = zipfile.ZipFile(source)
held = [(i.filename, old.read(i)) for i in old.infolist()]
old.close()
def once(b, a, to):
    assert b.count(a) == 1, a
    return b.replace(a, to)
def of(name, change):
    return [(n, change(b) if n == name else b) for n, b in held]
record = [n for n, _ in held if n.endswith('/run.json')][0]
made = {
    'panel-figure': of('data/policy.csv', lambda b: once(b, b'1,2010,2017,9.0440', b'1,2010,2017,9.1440')),
    'panel-missing': [(n, b) for n, b in held if n != 'data/policy.csv'],
    'panel-script': of('scripts/main.zeff', lambda b: once(b, b'wages.describe()', b'wages.describe()\\nprint(1 + 1)')),
    'panel-external': of(record, lambda b: once(b, b'"external": []', b'"external": [{"program": "stata", "script": "table3.do"}]')),
    'panel-pinned': of('zeff.toml', lambda b: once(b, b'zeff = "0.11.0"', b'zeff = "0.10.0"')),
}
for name, files in made.items():
    new = zipfile.ZipFile(folder + '/' + name + '.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9)
    for n, b in files:
        new.writestr(zipfile.ZipInfo(n), b, zipfile.ZIP_DEFLATED, 9)
    new.close()
`;
const changed = ran("python3", [
  "-I",
  "-c",
  CHANGES,
  path.join(packages, "sample-panel.zip"),
  more,
]);
if (changed.status !== 0) {
  console.error(changed.stderr);
  process.exit(1);
}

// The package that leaves a data root out: a project of three scripts, the first on a data
// root beside the project, the second on what the first writes, the third apart from both.
const pay = path.join(more, "pay.zip");
if (!fs.existsSync(pay) || process.argv.includes("--again")) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-pay-"));
  const put = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
    fs.writeFileSync(path.join(work, file), text);
  };
  put("lfs/staff.csv", "id,grade,wage\n1,A,10\n2,A,12\n3,B,20\n4,B,26\n");
  put("pay/data/wages.csv", "worker,wage\n1,11.5\n2,14.0\n3,19.5\n");
  put(
    "pay/zeff.toml",
    `[project]\nname = "pay"\nzeff = "${pinned}"\nedition = "preview"\n\n[data]\nlfs = { path = "../lfs" }\n`,
  );
  put(
    "pay/scripts/1_pay.zeff",
    'let staff = import("lfs:staff.csv")\nlet paid = staff.add(w = to(wage, Float))\nfor g in ["A", "B"] {\n    print(paid.where(grade == g).mean(w))\n}\npaid.save("output/paid.csv")\n',
  );
  put("pay/scripts/2_tables.zeff", 'let paid = import("output/paid.csv")\nprint(paid.mean(w))\n');
  put("pay/scripts/3_wages.zeff", 'let w = import("data/wages.csv")\nprint(w.mean(wage))\n');
  const at = path.join(work, "pay");
  for (const script of ["scripts/1_pay.zeff", "scripts/2_tables.zeff", "scripts/3_wages.zeff"]) {
    const run = ran(zeff, ["run", script], { cwd: at });
    if (run.status !== 0) {
      console.error(`pay: \`zeff run ${script}\` ended with ${run.status}\n${run.stderr}`);
      process.exit(1);
    }
  }
  const made = ran(zeff, ["export", "replication", "--out", pay], { cwd: at });
  fs.rmSync(work, { recursive: true, force: true });
  if (made.status !== 0) {
    console.error(`pay: ${made.stderr}`);
    process.exit(1);
  }
  console.log("more/pay.zip made");
}

// What the released command line says of each, asked from the package's own folder so that
// it names the package by its file's name alone.
let kept = 0;
for (const folder of [packages, more]) {
  for (const file of fs.readdirSync(folder).sort()) {
    if (!file.endsWith(".zip")) continue;
    const said = ran(zeff, ["verify", file], { cwd: folder });
    const data = ran(zeff, ["verify", file, "--format", "json"], { cwd: folder });
    let json = null;
    try {
      json = JSON.parse(data.stdout);
    } catch {
      // A package that is refused has no answer as data.
    }
    const answer = { exit_code: said.status, stdout: said.stdout, stderr: said.stderr, json };
    fs.writeFileSync(
      path.join(verified, file.replace(/\.zip$/, ".json")),
      `${JSON.stringify(answer, null, 2)}\n`,
    );
    kept += 1;
    console.log(`${file}  exit ${said.status}  ${(said.stdout || said.stderr).split("\n")[0]}`);
  }
}
console.log(`${kept} answers of Zeff ${pinned}, in tests/packages/verified/`);
