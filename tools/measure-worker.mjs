// Measures the engine's worker as a browser loads it: its compressed size, and its cold start
// under Node, each against the limit of risk R4 of the risk register (5 MB compressed; a cold
// start within 1,000 ms, half of Zemp Lite web's start-up target of 2 seconds: Zemp
// Specification, section 14). The measure is the Zeff repository's own (`tools/bundle/`), so
// that the figures can be set beside those of its releases.
//
// From Zeff 0.11.0 the engine comes in four files (open decision #384, point 2): the engine a
// page loads first, and its help pages, its sample datasets and its readers, each a file of
// its own. The three are measured as the host sends them (the packed file the worker's build
// put beside each). The readers' file is held to the limit the Zeff repository holds it to,
// 2.5 MB, half the engine's. From release 0.5, step 4, a first visit fetches the engine alone
// before **Start**, and the help pages and the sample datasets quietly after it; the three
// together, which is what a visit fetches without being asked, are held to the 5 MB of R4 as
// the engine alone is. The cold start is the start a window makes: the engine loaded, a
// project opened and a one-line script run. The two files are given after it, and the time
// that takes is told beside it.
//
// Usage: node tools/measure-worker.mjs            measure, print, and fail over a limit
//        node tools/measure-worker.mjs --once     (used by the tool itself) one cold start
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { bareEngine, engineFiles, give, PKG } from "./engine-lib.mjs";

const web = path.join(PKG, "web");

const LIMIT_BYTES = 5_000_000;
const LIMIT_READERS_BYTES = 2_500_000;
const LIMIT_MS = 1000;
const RUNS = 5;
/** The files of the engine's build that a window fetches quietly after its start. */
const AFTER_START = ["help", "data"];

if (process.argv.includes("--once")) {
  // One cold start, in a process of its own: the engine loaded, then a project opened and a
  // one-line script run, which is the first thing a window does; and then the two files that
  // come after the start, given as the window gives them.
  const before = performance.now();
  const engine = bareEngine();
  const loaded = performance.now();
  const project = new engine.Project("measure");
  const done = JSON.parse(project.run("scripts/main.zeff", "print(1 + 1)\n", 0));
  const ran = performance.now();
  if (done.exit_code !== 0 || done.stdout !== "2\n") {
    console.error("the one-line script did not print 2");
    process.exit(1);
  }
  give(engine, AFTER_START);
  const given = performance.now();
  console.log(
    JSON.stringify({
      load_ms: loaded - before,
      first_call_ms: ran - loaded,
      files_ms: given - ran,
    }),
  );
  process.exit(0);
}

if (!fs.existsSync(path.join(web, "zemp_worker_bg.wasm"))) {
  console.error("the worker is not built: run `npm run build:worker` first");
  process.exit(1);
}

const median = (numbers) => {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const kilobytes = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;

const files = fs
  .readdirSync(web)
  .filter((name) => name.endsWith(".wasm") || name.endsWith(".js"))
  .sort()
  .map((name) => {
    const buffer = fs.readFileSync(path.join(web, name));
    const brotli = zlib.brotliCompressSync(buffer, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
        [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length,
      },
    }).length;
    return { name, raw: buffer.length, brotli, gzip: zlib.gzipSync(buffer, { level: 9 }).length };
  });
const total = (key) => files.reduce((sum, file) => sum + file[key], 0);

const runs = [];
for (let run = 0; run < RUNS; run++) {
  const once = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--once"], {
    encoding: "utf8",
  });
  if (once.status !== 0) {
    console.error(once.stderr || "a cold start failed");
    process.exit(1);
  }
  runs.push(JSON.parse(once.stdout));
}
const cold = median(runs.map((run) => run.load_ms + run.first_call_ms));

// The three files of the engine's build, as the worker's build says them: each with its
// size, and its size as the host sends it.
const said = engineFiles();
const three = ["help", "data", "readers"].map((which) => ({ which, ...said[which] }));
const afterStart = three
  .filter((one) => AFTER_START.includes(one.which))
  .reduce((sum, one) => sum + one.travels, 0);
const unasked = total("brotli") + afterStart;

const problems = [];
if (total("brotli") > LIMIT_BYTES) {
  problems.push(
    `the compressed worker is ${total("brotli")} bytes, over the limit of ${LIMIT_BYTES}`,
  );
}
if (unasked > LIMIT_BYTES) {
  problems.push(
    `what a first visit fetches without being asked is ${unasked} bytes, over the limit of ${LIMIT_BYTES}`,
  );
}
if (said.readers.travels > LIMIT_READERS_BYTES) {
  problems.push(
    `the readers' file is ${said.readers.travels} bytes as the host sends it, over its limit of ${LIMIT_READERS_BYTES}`,
  );
}
if (cold > LIMIT_MS) {
  problems.push(`the cold start takes ${cold.toFixed(1)} ms, over the limit of ${LIMIT_MS} ms`);
}

const table = [
  "### The engine's worker: size and cold start",
  "",
  "| File | Raw | Brotli | Gzip |",
  "| --- | ---: | ---: | ---: |",
  ...files.map(
    (file) =>
      `| ${file.name} | ${kilobytes(file.raw)} | ${kilobytes(file.brotli)} | ${kilobytes(file.gzip)} |`,
  ),
  `| **Total** | ${kilobytes(total("raw"))} | **${kilobytes(total("brotli"))}** | ${kilobytes(total("gzip"))} |`,
  "",
  "The three files of the engine's build, each sent apart:",
  "",
  "| File | Holds | Raw | As the host sends it | When |",
  "| --- | --- | ---: | ---: | --- |",
  ...three.map(
    (one) =>
      `| ${one.name} | ${{ help: "the help pages", data: "the sample datasets", readers: "the large readers" }[one.which]} | ${kilobytes(one.bytes)} | **${kilobytes(one.travels)}** | ${AFTER_START.includes(one.which) ? "after the start, when the page is at rest" : "when a file or a run first wants it"} |`,
  ),
  "",
  `What a first visit fetches before Start is the engine alone: **${kilobytes(total("brotli"))}**. After the start it fetches the help pages and the sample datasets, ${kilobytes(afterStart)}: **${kilobytes(unasked)}** without being asked (${((100 * unasked) / LIMIT_BYTES).toFixed(0)} per cent of the limit).`,
  "",
  `Cold start under Node ${process.version}: **${cold.toFixed(1)} ms** (the median of ${RUNS} fresh processes: load ${median(
    runs.map((run) => run.load_ms),
  ).toFixed(1)} ms, a project opened and a one-line script run ${median(
    runs.map((run) => run.first_call_ms),
  ).toFixed(1)} ms). The two files of after the start are then given in ${median(
    runs.map((run) => run.files_ms),
  ).toFixed(1)} ms.`,
  "",
  `Limits: ${kilobytes(LIMIT_BYTES)} compressed for the engine and for what is fetched without being asked, ${kilobytes(LIMIT_READERS_BYTES)} for the readers' file, and ${LIMIT_MS} ms (risk R4). ` +
    (problems.length ? `**Exceeded:** ${problems.join("; ")}.` : "All hold."),
  "",
].join("\n");
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY)
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + "\n");
if (problems.length) process.exit(1);
