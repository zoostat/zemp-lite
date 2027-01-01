// Where cargo keeps the source of the Zeff engine this repository carries: the commit pinned
// in `worker/Cargo.toml`, which cargo has fetched to build the worker. Its sample projects are
// read there; nothing of them is copied here.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The folder of the engine's source. Throws, with cargo's own words, where it cannot be told. */
export function engineSource() {
  const metadata = spawnSync("cargo", ["metadata", "--format-version", "1", "--locked"], {
    cwd: path.join(root, "worker"),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (metadata.status !== 0) throw new Error(metadata.stderr || "cargo metadata failed");
  // Beside the manifest of one of its crates.
  const crate = JSON.parse(metadata.stdout).packages.find((one) => one.name === "zeff-web");
  return path.resolve(crate.manifest_path, "..", "..", "..");
}
