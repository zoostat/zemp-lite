// The check of names (`check-names.mjs`), held to what it passes and what it refuses.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { allowed, found, withoutComments } from "./check-names.mjs";

const ellipsisIn = (line) => allowed(line, line.indexOf("…"));

test("work going on, a value not yet known and a text cut short may have an ellipsis", () => {
  for (const line of [
    '<div class="told">running…</div>',
    '? "checking…"',
    '<p class="waiting" role="status">Opening…</p>',
    "Typst {fetching.typst} · setting the paper…",
    "said = `Exporting ${info.name}…`;",
    '<span class="engine">Zeff {workspace.engineVersion ?? "…"} · in this browser</span>',
    '<tr class="gap-row"><td colspan="2">…</td></tr>',
    "{#if absent === null}…{:else}{absent.missing}{/if}",
    "            …",
    'return whole.length <= 40 ? whole : `${[...whole].slice(0, 39).join("")}…`;',
  ]) {
    assert.equal(ellipsisIn(line), true, line);
  }
});

test("a control, a menu item and a command may not", () => {
  for (const line of [
    '<button class="word" onclick={begin}>New paper…</button>',
    '{ name: "Export project…", run: () => onexport() },',
    'name: "Project: add files…",',
    "name: `File: delete ${shownFile}…`,",
    'placeholder="Type a command…"',
    '>Export… <span class="hid">{project.name}</span></button',
    "<span>Save…</span>",
  ]) {
    assert.equal(ellipsisIn(line), false, line);
  }
});

test("what a comment says is not read", () => {
  const source = [
    "// New paper… is asked for here",
    "const a = 1; // and Export PDF… there",
    "/* Save… and",
    "   Rename… */",
    "<!-- Delete… -->",
    'const address = "https://example.org/a…b";',
  ].join("\n");
  const read = withoutComments(source);
  assert.equal(read.split("\n").length, 6);
  // Only the text between quotes, which is no comment, keeps its ellipsis.
  assert.deepEqual(
    read.split("\n").map((line) => line.includes("…")),
    [false, false, false, false, false, true],
  );
});

test("a tree of sources is read: its screens and its pages of Help, and not its tests", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-names-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  write("src/app/A.svelte", "<button>Run</button>\n<p>running…</p>\n<button>Open…</button>\n");
  write("src/app/b.ts", 'export const name = "Reset…";\n// Reset… in a comment\n');
  write("src/app/b.test.ts", 'expect(name).toBe("Reset…");\n');
  write("src/using/pages/a.md", "Press **Save…**, then **Run**. A note says `running…`.\n");
  assert.deepEqual(found(root), [
    { file: "src/app/A.svelte", line: 3, text: "<button>Open…</button>" },
    { file: "src/app/b.ts", line: 1, text: 'export const name = "Reset…";' },
    { file: "src/using/pages/a.md", line: 1, text: "**Save…**" },
  ]);
});

test("this repository has none", () => {
  assert.deepEqual(found(path.resolve(import.meta.dirname, "..")), []);
});
