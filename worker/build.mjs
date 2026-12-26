// Builds the engine's worker for the browser: the Rust of this folder, on the released Zeff
// engine, compiled to WebAssembly and bound for JavaScript twice, as the Zeff repository does
// it: `pkg/web/` for the browser (a module the worker script imports) and `pkg/node/` for the
// tests under Node; and the engine packed tight beside the browser's (`.wasm.br`).
//
// From Zeff 0.11.0 the engine a browser is sent is without its full help pages, its sample
// datasets and its large readers (open decision #384, point 2), which are three files of the
// same build, each under the name the engine asks for it by: `pkg/files/`, with each packed
// tight beside itself, and `pkg/files.json`, which says the three. The readers' file is the
// engine's crate `zeff-readers` compiled to WebAssembly; a native build of the same engine,
// with everything inside, writes the other two and finishes the readers' file
// (`examples/files.rs`); and beside them, in `pkg/refused/`, is what the tests give the
// engine to be refused. None of the output is committed.
//
// Usage: node worker/build.mjs
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bindgenOf } from "../tools/bindgen-lib.mjs";
import { packedBeside } from "../tools/pack-lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// The binding tool must be the version the engine's `wasm-bindgen` is pinned to.
const BINDGEN = "0.2.130";

/** Run a command in this folder, or in one under it; with `kept`, give what it printed. */
function run(command, args, { under = "", kept = false } = {}) {
  const done = spawnSync(command, args, {
    cwd: path.join(here, under),
    stdio: ["inherit", kept ? "pipe" : "inherit", "inherit"],
    encoding: "utf8",
  });
  if (done.error) {
    console.error(`${command} could not be started: ${done.error.message}`);
    process.exit(1);
  }
  if (done.status !== 0) process.exit(done.status ?? 1);
  return kept ? done.stdout : "";
}

// On the path, or in a folder of its own beside another version (`tools/bindgen-lib.mjs`).
const tool = bindgenOf(BINDGEN);
if (tool.command === null) {
  console.error(tool.problem);
  process.exit(1);
}

// The flags of the build (SIMD128, a stack of 8 MB) are in `.cargo/config.toml`, the profile
// in `Cargo.toml`, and the compiler in `rust-toolchain.toml`.
const TARGET = "wasm32-unknown-unknown";
const built = (name) => path.join("target", TARGET, "release", name);
const cache = path.join(here, "..", "node_modules", ".cache", "zemp-lite");

// The readers' module: the engine's own crate, built from the folder of the package that
// names it (`readers/Cargo.toml`), with its readers inside.
run("cargo", ["build", "--release", "--locked", "-p", "zeff-readers", "--target", TARGET], {
  under: "readers",
});

// The three files, written by a native build of the same engine with everything inside. The
// folders are made afresh: a file's name holds a digest, and an engine that changes leaves
// no file of the one before.
for (const folder of ["files", "refused"]) {
  fs.rmSync(path.join(here, "pkg", folder), { recursive: true, force: true });
}
const files = JSON.parse(
  run(
    "cargo",
    [
      "run",
      "--locked",
      "--example",
      "files",
      "--",
      path.join("pkg", "files"),
      built("zeff_readers.wasm"),
      path.join("pkg", "refused"),
    ],
    { kept: true },
  ),
);

// The worker, without what the three files hold.
run("cargo", [
  "build",
  "--release",
  "--locked",
  "--lib",
  "--features",
  "apart",
  "--target",
  TARGET,
]);

const wasm = built("zemp_worker.wasm");
for (const target of ["web", "nodejs"]) {
  const out = path.join("pkg", target === "web" ? "web" : "node");
  fs.rmSync(path.join(here, out), { recursive: true, force: true });
  run(tool.command, ["--target", target, "--out-dir", out, wasm]);
}
// The build for Node is a CommonJS module, in a project whose own modules are ES modules.
fs.writeFileSync(path.join(here, "pkg", "node", "package.json"), '{ "type": "commonjs" }\n');
// The engine packed tight beside itself, for the host to send as it is (release 0.2.5, step 4;
// open decision #224). Kept by what the engine holds, so an engine built again to the same
// bytes is not packed again.
const packed = packedBeside(path.join(here, "pkg", "web", "zemp_worker_bg.wasm"), cache);
// The three files packed as tight, each beside itself, and what the build says of each: its
// name, its size, its SHA-256, which the browser's keeper holds what it fetched to, and its
// size as it travels.
for (const [which, file] of Object.entries(files)) {
  const at = path.join(here, "pkg", "files", file.name);
  const bytes = fs.readFileSync(at);
  if (bytes.length !== file.bytes) {
    console.error(`${file.name} is ${bytes.length} bytes, and was written as ${file.bytes}`);
    process.exit(1);
  }
  files[which] = {
    name: file.name,
    bytes: file.bytes,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    travels: packedBeside(at, cache).bytes,
  };
}
fs.writeFileSync(path.join(here, "pkg", "files.json"), `${JSON.stringify(files, null, 2)}\n`);
console.log(
  `The worker is built: worker/pkg/web and worker/pkg/node. The engine packed tight is ${packed.bytes} bytes of ${packed.of}.`,
);
for (const file of Object.values(files)) {
  console.log(`  ${file.name}: ${file.travels} bytes packed tight, of ${file.bytes}`);
}
