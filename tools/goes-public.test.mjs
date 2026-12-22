// Which versions go on to lite.zeff-lang.dev (release 0.4.1, step 1): a release's own version
// does, a version under way does not, and neither does anything that is not a version. The
// deployment asks the tool itself, so the tool is also run here as the deployment runs it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { goesPublic } from "./goes-public.mjs";

test("a release's own version goes to the address", () => {
  assert.equal(goesPublic("0.4.0"), true);
  assert.equal(goesPublic("0.4.1"), true);
  assert.equal(goesPublic("1.0.0"), true);
  assert.equal(goesPublic("0.10.12"), true);
});

test("a version under way stops at the trial address", () => {
  assert.equal(goesPublic("0.4.1-dev"), false);
  assert.equal(goesPublic("0.5.0-dev"), false);
  assert.equal(goesPublic("1.0.0-rc.1"), false);
  assert.equal(goesPublic("0.4.1+build"), false);
});

test("what is not a version stops there too", () => {
  for (const not of ["", "0.4", "v0.4.1", "0.4.1 ", " 0.4.1", "0.4.1\n", "dev", "0.4.x"]) {
    assert.equal(goesPublic(not), false, JSON.stringify(not));
  }
  assert.equal(goesPublic(undefined), false);
  assert.equal(goesPublic(41), false);
});

test("run as the deployment runs it, the tool answers for this repository's version", () => {
  const tool = fileURLToPath(new URL("./goes-public.mjs", import.meta.url));
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const done = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  assert.equal(done.status, 0);
  assert.equal(done.stdout, goesPublic(version) ? "true\n" : "false\n");
});
