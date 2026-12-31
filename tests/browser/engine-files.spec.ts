// The three files of the engine's build (release 0.5, step 3; open decision #384, point 2).
// From Zeff 0.11.0 the engine a browser is sent is without its full help pages, its sample
// datasets and its large readers (Parquet, a workbook, Arrow packed with zstd): three files of
// the same build. The first two come after the start (step 4; `engine-files-later.spec.ts`),
// and the readers when a file or a run first wants them: a run that stops for a file of the
// three is made again once it is there, and its reader sees one run. A Stata file is read
// and written by the engine itself, and asks for nothing.
//
// The files added and compared here are those the released command line of 0.11.0 wrote for
// `tests/scripts/readers/scripts/main.zeff`, kept beside it with what it printed.
import { readFileSync } from "node:fs";
import type { Locator, Page, Request } from "@playwright/test";
import {
  cancelPreview,
  closeFiles,
  expect,
  filesWindow,
  openFiles,
  ownProject,
  printed,
  scriptText,
  test,
  wholeScript,
  write,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const kept = (file: string) => readFileSync(new URL(`../scripts/readers/${file}`, import.meta.url));
const SCRIPT = kept("scripts/main.zeff").toString("utf8");
const PRINTED = kept("expected/main.stdout").toString("utf8");

/** The three files, each under the name the engine asks for it by: its version and a digest. */
const HELP = /^\/assets\/zeff-help-0\.11\.0-[0-9a-f]{16}\.txt$/;
const DATA = /^\/assets\/zeff-data-0\.11\.0-[0-9a-f]{16}\.bin$/;
const READERS = /^\/assets\/zeff-readers-0\.11\.0-[0-9a-f]{16}\.wasm$/;

/** How often the page has asked for a file, from now on. */
function asking(page: Page): (file: RegExp) => number {
  const all: string[] = [];
  page.on("request", (request: Request) => all.push(new URL(request.url()).pathname));
  return (file) => all.filter((path) => file.test(path)).length;
}

const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });

/** The tests' own project open, its engine ready. */
async function opened(page: Page, press: Press): Promise<(file: RegExp) => number> {
  const asked = asking(page);
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  return asked;
}

/**
 * The number of the window's last run, as the foot says it: 0 before the first. A script
 * edited since is said as "Edited since run 2", one not edited as "Run 2".
 */
async function runs(page: Page): Promise<number> {
  const said = (await page.getByTestId("foot-run").textContent()) ?? "";
  return Number(/^\s*(?:Run|Edited since run) (\d+)\b/.exec(said)?.[1] ?? 0);
}

/**
 * Run pressed, and the run it began at its end. The status says "done" from the end of one
 * run until the end of the next, so the word alone does not say that this run is over: on a
 * slower machine a second run was read while it was still going (GitHub's WebKit, 26
 * December 2026). The foot names a run by its number once it has ended, and says "Running"
 * until then.
 */
async function runToEnd(page: Page, press: Press): Promise<void> {
  const before = await runs(page);
  await press(run(page));
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^\\s*Run ${before + 1}\\b`), {
    timeout: 60_000,
  });
  await expect(page.getByRole("status")).toHaveText("done");
}

/** The script made `text` and run to its end. */
async function ran(page: Page, press: Press, text: string): Promise<void> {
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await expect(page.getByText("saving")).toHaveCount(0);
  await runToEnd(page, press);
  await wholeScript(page);
}

test("a first run that uses a sample dataset and prints a help page is one run with both whole, and the readers are not asked for", async ({
  page,
  press,
}) => {
  const asked = await opened(page, press);
  // The two files come after the start (step 4): where they are not here yet the run has them
  // fetched and is made again, and its reader sees one run, each print once.
  await ran(page, press, "print(dataset(wages).n_rows())\nhelp(reg)\n");
  const all = await printed(page);
  expect(all.startsWith("18412\nreg: Linear regression by least squares, with fixed effects")).toBe(
    true,
  );
  expect(all.match(/^18412$/gm)).toHaveLength(1);
  for (const section of ["\nUSAGE\n", "\nDESCRIPTION\n", "\nEXAMPLES\n"]) {
    expect(all, section).toContain(section);
  }
  expect(all).not.toContain("THE REST OF THIS PAGE");
  await expect(page.getByText("has not arrived yet")).toHaveCount(0);
  expect(asked(HELP)).toBeGreaterThan(0);
  expect(asked(DATA)).toBeGreaterThan(0);
  // Nothing of that wanted the readers.
  expect(asked(READERS)).toBe(0);
});

test("a run that writes a Parquet file waits for the readers once and is made again, as one run; a Stata file needs none", async ({
  page,
  press,
}) => {
  test.slow();
  const asked = await opened(page, press);
  const frame = SCRIPT.split("\n").find((line) => line.startsWith("let pay = "))!;
  // A Stata file, written and read back by the engine itself.
  await ran(
    page,
    press,
    `${frame}\npay.save("output/pay.dta")\nprint(import("output/pay.dta").mean(wage))\n`,
  );
  expect(await printed(page)).toBe("24.58333\n");
  expect(asked(READERS)).toBe(0);
  // The whole script: a Parquet file and a workbook too. The run stops for the readers, they
  // are fetched, and it is made again: its reader sees one run, each print once.
  await ran(page, press, SCRIPT);
  expect(await printed(page)).toBe(PRINTED);
  expect(asked(READERS)).toBeGreaterThan(0);
  await expect(page.getByText("has not arrived yet")).toHaveCount(0);
  // What it wrote is, byte for byte, what the released command line wrote.
  await openFiles(page, press);
  for (const name of ["pay.parquet", "pay.xlsx", "pay.dta"]) {
    await press(page.getByRole("button", { name: `Actions for output/${name}`, exact: true }));
    const [saved] = await Promise.all([
      page.waitForEvent("download"),
      press(page.getByRole("menuitem", { name: "Save a copy" })),
    ]);
    expect(readFileSync(await saved.path()).equals(kept(`output/${name}`)), name).toBe(true);
  }
  await closeFiles(page, press);
  // Run again, the readers are there: the run prints the same. The window's other engine,
  // which reads the project's files for the editor, takes the readers too once a Parquet file
  // is among them: each of the two asks for the file once at most.
  await runToEnd(page, press);
  await wholeScript(page);
  expect(await printed(page)).toBe(PRINTED);
  await runToEnd(page, press);
  expect(await printed(page)).toBe(PRINTED);
  expect(asked(READERS)).toBeLessThanOrEqual(2);
});

test("a Stata file added to a project is read with no readers asked for; a Parquet file added has them fetched when the engine is given it, and is read at once", async ({
  page,
  press,
}) => {
  test.slow();
  const asked = await opened(page, press);
  const chooser = filesWindow(page).getByLabel("Data files to add");
  /** A kept file added to the project's `data/` through the Files window. */
  const add = async (name: string) => {
    const tree = await openFiles(page, press);
    await chooser.setInputFiles([
      { name, mimeType: "application/octet-stream", buffer: kept(`output/${name}`) },
    ]);
    // The import preview opens on it (release 0.5, step 21), and reads it by the engine.
    await expect(page.getByTestId("import-rows")).toBeVisible({ timeout: 20_000 });
    await cancelPreview(page, press);
    await expect(tree.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByText("saving")).toHaveCount(0);
    await closeFiles(page, press);
  };
  // The Stata file is read by the engine itself: nothing is asked for.
  await add("pay.dta");
  await ran(page, press, 'print(import("data/pay.dta").mean(wage))\n');
  expect(await printed(page)).toBe("24.58333\n");
  expect(asked(READERS)).toBe(0);
  // The Parquet file is given to the engine by its preview, which waits while the readers are
  // fetched. The run then finds them there, and is never seen to stop for them.
  await add("pay.parquet");
  expect(asked(READERS)).toBeGreaterThan(0);
  await ran(page, press, 'print(import("data/pay.parquet").mean(wage))\n');
  expect(await printed(page)).toBe("24.58333\n");
  expect(asked(READERS)).toBeLessThanOrEqual(2);
  await expect(page.getByText("has not arrived yet")).toHaveCount(0);
});
