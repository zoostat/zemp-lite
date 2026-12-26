// The engine's version is read from the engine (release 0.5, step 7; Zemp Desktop's point 4):
// the tool the build asks says what the built engine answers, which is the engine the
// worker's lock file pins; and a build around the interface, with an engine of its own in a
// folder of its own, is told that engine's version by the same call.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { bareEngine, engineVersion } from "./engine-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tool = path.join(root, "tools", "engine-version.mjs");

test("the tool prints what the built engine answers, which is the engine the worker's lock file pins", () => {
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
  const version = ran.stdout.trim();
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(version, bareEngine().engineVersion());
  const lock = fs.readFileSync(path.join(root, "worker", "Cargo.lock"), "utf8");
  const pinned = /name = "zeff-engine"\nversion = "([^"]+)"/.exec(lock);
  assert.notEqual(pinned, null);
  assert.equal(version, pinned[1]);
});

test("a second caller, with an engine of its own in a folder of its own, is told that engine's version", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-engine-version-"));
  try {
    // No engine there yet: the call says so, and the tool stops a build.
    assert.throws(() => engineVersion(folder), /worker is not built/);
    const none = spawnSync(process.execPath, [tool, folder], { encoding: "utf8" });
    assert.equal(none.status, 1);
    assert.match(none.stderr, /^The engine's version could not be had: the worker is not built/);
    // An engine of the caller's own, which answers another version.
    const node = path.join(folder, "node");
    fs.mkdirSync(node);
    fs.writeFileSync(path.join(node, "package.json"), '{ "type": "commonjs" }\n');
    fs.writeFileSync(path.join(node, "zemp_worker.js"), 'exports.engineVersion = () => "9.8.7";\n');
    assert.equal(engineVersion(folder), "9.8.7");
    const ran = spawnSync(process.execPath, [tool, folder], { encoding: "utf8" });
    assert.equal(ran.status, 0, ran.stderr);
    assert.equal(ran.stdout, "9.8.7\n");
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test("an engine that answers no version is refused", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-engine-version-"));
  try {
    const node = path.join(folder, "node");
    fs.mkdirSync(node);
    fs.writeFileSync(path.join(node, "package.json"), '{ "type": "commonjs" }\n');
    fs.writeFileSync(path.join(node, "zemp_worker.js"), 'exports.engineVersion = () => "";\n');
    assert.throws(() => engineVersion(folder), /gave no version/);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
