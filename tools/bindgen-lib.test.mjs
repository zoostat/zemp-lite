// Where the binding tool is looked for: the pinned version on the path, then in a folder of
// its own under cargo's home; and what is said where neither is that version.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { bindgenOf, ownRoot } from "./bindgen-lib.mjs";

const env = { CARGO_HOME: path.join(path.sep, "home", "cargo") };
const own = path.join(
  path.sep,
  "home",
  "cargo",
  "tools",
  "wasm-bindgen-0.2.129",
  "bin",
  "wasm-bindgen",
);

test("a version's own folder is under cargo's home, wherever that is", () => {
  assert.equal(
    ownRoot("0.2.129", env),
    path.join(path.sep, "home", "cargo", "tools", "wasm-bindgen-0.2.129"),
  );
  assert.ok(ownRoot("0.2.129", {}).endsWith(path.join(".cargo", "tools", "wasm-bindgen-0.2.129")));
});

test("the tool on the path is used where it is the pinned version", () => {
  const asked = [];
  const found = bindgenOf(
    "0.2.129",
    (command) => (asked.push(command), "wasm-bindgen 0.2.129"),
    env,
  );
  assert.deepEqual(found, { command: "wasm-bindgen", problem: null });
  assert.deepEqual(asked, ["wasm-bindgen"]);
});

test("where the path has another version, the pinned one is taken from its own folder", () => {
  const says = (command) => (command === own ? "wasm-bindgen 0.2.129" : "wasm-bindgen 0.2.130");
  assert.deepEqual(bindgenOf("0.2.129", says, env), { command: own, problem: null });
  // And where the path has none at all.
  const alone = (command) => (command === own ? "wasm-bindgen 0.2.129" : null);
  assert.deepEqual(bindgenOf("0.2.129", alone, env), { command: own, problem: null });
});

test("where neither is the pinned version, what was found is said, and how to install it beside the other", () => {
  const none = bindgenOf("0.2.129", () => null, env);
  assert.equal(none.command, null);
  assert.match(none.problem, /wasm-bindgen 0\.2\.129 is needed and was not found \(found: none\)/);
  const other = bindgenOf(
    "0.2.129",
    (command) => (command === own ? null : "wasm-bindgen 0.2.130"),
    env,
  );
  assert.match(other.problem, /found: wasm-bindgen 0\.2\.130\)/);
  assert.ok(
    other.problem.includes(`--version '=0.2.129' --locked --root '${ownRoot("0.2.129", env)}'`),
  );
});
