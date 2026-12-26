// The spelling dictionaries are read by their packages' names (release 0.5, step 7; Zemp
// Desktop's point 5): no line of Paper's source climbs into `node_modules`; each of the six
// names is led to a file of its package in this repository; and a second caller, a build in
// a folder of its own with packages of its own, is led to its own.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DICTIONARIES, DICTIONARY_FILES, dictionaryAliases } from "./dictionaries.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const words = path.join(root, "src", "paper", "words");

/** Where an alias leads a name, as a bundler applies it: the first entry that matches. */
function led(aliases, name) {
  const entry = aliases.find((one) => one.find.test(name));
  return entry === undefined ? null : name.replace(entry.find, entry.replacement);
}

/** Every name a module of Paper's word lists imports or exports from. */
function namesIn(file) {
  const text = fs.readFileSync(path.join(words, file), "utf8");
  return [...text.matchAll(/\bfrom\s*"([^"]+)"/g)].map((found) => found[1]);
}

test("Paper names the six files by their packages, and none by a path into node_modules", () => {
  const named = ["paper-words-en-gb.ts", "paper-words-en-us.ts", "paper-words-notice.ts"]
    .flatMap(namesIn)
    .sort();
  assert.deepEqual(
    named,
    DICTIONARIES.flatMap((name) => DICTIONARY_FILES.map((file) => `${name}/${file}?raw`)).sort(),
  );
  for (const file of fs.readdirSync(words)) {
    if (!/\.(ts|svelte)$/.test(file)) continue;
    assert.doesNotMatch(fs.readFileSync(path.join(words, file), "utf8"), /node_modules/, file);
  }
});

test("each name is led to the file of its package here, with what was asked of it kept", () => {
  const aliases = dictionaryAliases(path.join(root, "vite.config.ts"));
  for (const name of DICTIONARIES) {
    for (const file of DICTIONARY_FILES) {
      const at = led(aliases, `${name}/${file}?raw`);
      assert.equal(
        at,
        `${path.join(root, "node_modules", name, file).split(path.sep).join("/")}?raw`,
      );
      assert.ok(fs.statSync(at.replace(/\?raw$/, "")).size > 0, at);
      assert.equal(led(aliases, `${name}/${file}`), at.replace(/\?raw$/, ""));
    }
    // The package's own module is not led anywhere, nor a file of another name.
    assert.equal(led(aliases, name), null);
    assert.equal(led(aliases, `${name}/index.js`), null);
    assert.equal(led(aliases, `${name}/index.affix`), null);
  }
  // The American package's name begins the British one's: each is led to its own.
  assert.match(led(aliases, "dictionary-en/index.dic"), /\/dictionary-en\/index\.dic$/);
  assert.match(led(aliases, "dictionary-en-gb/index.dic"), /\/dictionary-en-gb\/index\.dic$/);
});

test("a second caller, a build in a folder of its own, is led to the packages it has itself", () => {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "zemp-dictionaries-")));
  try {
    const build = path.join(folder, "app", "vite.config.mjs");
    fs.mkdirSync(path.dirname(build), { recursive: true });
    // No packages there: the call says so, as Node does.
    assert.throws(() => dictionaryAliases(build), /Cannot find module 'dictionary-en-gb'/);
    for (const name of DICTIONARIES) {
      const at = path.join(folder, "node_modules", name);
      fs.mkdirSync(at, { recursive: true });
      fs.writeFileSync(
        path.join(at, "package.json"),
        JSON.stringify({ name, type: "module", exports: "./index.js" }),
      );
      fs.writeFileSync(path.join(at, "index.js"), "export default {};\n");
    }
    // Asked by a path and by a `file:` address alike.
    for (const from of [build, pathToFileURL(build)]) {
      const aliases = dictionaryAliases(from);
      assert.equal(
        led(aliases, "dictionary-en-gb/license?raw"),
        `${path.join(folder, "node_modules", "dictionary-en-gb", "license").split(path.sep).join("/")}?raw`,
      );
      assert.equal(
        led(aliases, "dictionary-en/index.aff?raw"),
        `${path.join(folder, "node_modules", "dictionary-en", "index.aff").split(path.sep).join("/")}?raw`,
      );
    }
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
