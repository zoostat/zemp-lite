// Where the binding tool is (`wasm-bindgen`, which binds a WebAssembly build for JavaScript).
// It must be the version the engine's `wasm-bindgen` is pinned to, and a machine has one
// `wasm-bindgen` on its path: the Zeff repository, built on the same machine, moves to a newer
// one before a released engine does, and the build here then found the wrong tool (13
// December 2026, at release 0.4, step 18). So the pinned version is looked for on the path,
// as a machine with only this repository has it, and then in a folder of its own under
// cargo's home, where it stands beside any other version.
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";

/** The folder a version of the tool is installed in by itself (`cargo install --root`). */
export function ownRoot(version, env = process.env) {
  const home = env["CARGO_HOME"] || path.join(os.homedir(), ".cargo");
  return path.join(home, "tools", `wasm-bindgen-${version}`);
}

/**
 * The tool of this version: the command to run, or what to say where it is not found. `says`
 * gives a command's answer to `--version`, or `null` where it cannot be run.
 */
export function bindgenOf(
  version,
  says = (command) => {
    const ran = spawnSync(command, ["--version"], { encoding: "utf8" });
    return ran.status === 0 ? ran.stdout.trim() : null;
  },
  env = process.env,
) {
  const root = ownRoot(version, env);
  const found = [];
  for (const command of ["wasm-bindgen", path.join(root, "bin", "wasm-bindgen")]) {
    const said = says(command);
    if (said === `wasm-bindgen ${version}`) return { command, problem: null };
    if (said !== null) found.push(said);
  }
  return {
    command: null,
    problem:
      `wasm-bindgen ${version} is needed and was not found (found: ${found.join(", ") || "none"}).\n` +
      `Install it, beside any other version, with:\n` +
      `  cargo install wasm-bindgen-cli --version '=${version}' --locked --root '${root}'`,
  };
}
