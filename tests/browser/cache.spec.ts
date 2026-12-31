// The result cache put to use (release 0.5, step 27; open decision #424). A run reads from
// the cache each binding that printed nothing and whose statement, with all it rests on, is
// as it was, and runs again each statement that prints or draws; the run's facts say which
// results were read. **Run from a fresh session** passes over the cache. And the stale marks
// are the engine's word: a result is marked where the engine would not use it again, with the
// reason on resting over the mark.
import type { Locator, Page } from "@playwright/test";
import {
  cancelPreview,
  closeFiles,
  cursorTo,
  expect,
  filesWindow,
  openFiles,
  ownProject,
  printed,
  test,
  write,
} from "./support";

// The whole script with its output is read, so the window is tall enough to draw it all.
test.use({ viewport: { width: 1280, height: 2400 } });

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function opened(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const footRun = (page: Page) => page.getByTestId("foot-run");
const note = (page: Page, line: number) =>
  page.locator(`[data-testid="note"][data-line="${line}"]`);
/** The word "stale" in a statement's note: there only where its result is marked stale. */
const staleOf = (page: Page, line: number) =>
  note(page, line).locator(".cm-zemp-note-state", { hasText: /^stale$/ });
const block = (page: Page, line: number) =>
  page.locator(`[data-testid="block"][data-line="${line}"]`);

/** Run the whole script by the bar's button, and wait for the run of that number to end. */
async function runWhole(page: Page, press: Press, number: number): Promise<void> {
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(footRun(page)).toHaveText(new RegExp(`^\\s*Run ${number}\\b`), { timeout: 45_000 });
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 45_000 });
}

/** What the facts of the last run say of the cache; the facts are closed again. */
async function fromCache(page: Page, press: Press): Promise<string> {
  await press(footRun(page));
  const record = page.getByTestId("run-record");
  await expect(record).toBeVisible();
  const said = ((await record.getByTestId("from-cache").textContent()) ?? "")
    .replace(/\s+/g, " ")
    .trim();
  await press(record.getByRole("button", { name: "Close", exact: true }));
  await expect(record).toHaveCount(0);
  return said;
}

// Three bindings that take the engine a good part of a second between them, and print
// nothing; then two statements that print what they made.
const SLOW = [
  "seed(7)",
  "let wages = dataset(wages).add(lwage = log(wage))",
  "let places = wages",
  "    .sort([lwage, exper])",
  "    .add(place = running(lwage, stat: sum) / sum(lwage), by: [year, industry])",
  "    .sort([worker, year])",
  "let fit = places.reg(lwage ~ exper + educ + place, fe: worker, cluster: firm)",
  "print(places.n_rows())",
  "fit",
  "",
].join("\n");

test("a second run reads the slow bindings from the cache, the facts say so, and a fresh run computes all again", async ({
  page,
  press,
}) => {
  await opened(page, press);
  await write(page, SLOW);
  await runWhole(page, press, 1);
  const first = await printed(page);
  expect(first).toContain("18412");
  expect(await fromCache(page, press)).toBe("Every statement was computed.");

  // The same script again: the sort and the fit are read, and what is printed is the same.
  // (The dataset with its logarithm is quick on a fast machine, and may be computed again.)
  await runWhole(page, press, 2);
  expect(await fromCache(page, press)).toMatch(
    /^Read from the cache and not computed: lines (2, )?3, 7\.$/,
  );
  expect(await printed(page)).toBe(first);
  // A line named there leads to its statement.
  await press(footRun(page));
  const record = page.getByTestId("run-record");
  await press(record.getByTestId("from-cache").getByRole("button", { name: "7", exact: true }));
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("7");

  // Run from a fresh session, by ⌘K: nothing is read from the cache.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("fresh session");
  const palette = page.getByRole("dialog", { name: "Commands" });
  await expect(palette.getByRole("option").first()).toHaveText(/Run from a fresh session/);
  await page.keyboard.press("Enter");
  await expect(footRun(page)).toHaveText(/^\s*Run 3\b/, { timeout: 45_000 });
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 45_000 });
  expect(await fromCache(page, press)).toBe("Every statement was computed.");
  expect(await printed(page)).toBe(first);
  // And the run after it reads what the fresh run kept.
  await runWhole(page, press, 4);
  expect(await fromCache(page, press)).toMatch(/^Read from the cache and not computed: lines /);
  expect(await printed(page)).toBe(first);
});

const TWO = ["let a = 2", "let b = 10", "print(a + 1)", "print(b + 1)", "print(a + b)", ""].join(
  "\n",
);

test("an edit marks stale only what rests on it, and the mark says why", async ({
  page,
  press,
}) => {
  await opened(page, press);
  await write(page, TWO);
  await runWhole(page, press, 1);
  for (const line of [1, 2, 3, 4, 5]) await expect(staleOf(page, line)).toHaveCount(0);

  // The first binding is edited. What reads it is stale and says so; what rests on the
  // other binding alone still stands, though it is below the edit.
  const THREE = TWO.replace("let a = 2", "let a = 3");
  await write(page, THREE);
  await expect(staleOf(page, 3)).toHaveAttribute("title", "reads a, edited at line 1");
  await expect(staleOf(page, 5)).toHaveAttribute("title", "reads a, edited at line 1");
  await expect(staleOf(page, 2)).toHaveCount(0);
  await expect(staleOf(page, 4)).toHaveCount(0);
  await expect(note(page, 1)).toContainText("edited");
  // Under the statements, the same: the output that reads `a` is stale with its reason.
  await expect(block(page, 3).getByTestId("block-state")).toHaveText("stale");
  await expect(block(page, 3).getByTestId("block-state")).toHaveAttribute(
    "title",
    "reads a, edited at line 1",
  );
  await expect(block(page, 4).getByTestId("block-state")).toHaveCount(0);

  // The edited statement run alone (⌘↵): it has its new result, and what reads it is still
  // stale, since those results are of the earlier run. What rests on `b` alone stands yet.
  await cursorTo(page, 1);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(footRun(page)).toHaveText(/^\s*Run 2\b/, { timeout: 45_000 });
  await expect(note(page, 1)).not.toContainText("edited");
  await expect(staleOf(page, 3)).toHaveCount(1);
  await expect(staleOf(page, 5)).toHaveCount(1);
  await expect(staleOf(page, 2)).toHaveCount(0);
  await expect(staleOf(page, 4)).toHaveCount(0);
  // The whole script run: nothing is stale.
  await runWhole(page, press, 3);
  expect(await printed(page)).toBe("4\n11\n13\n");
  for (const line of [1, 2, 3, 4, 5]) await expect(staleOf(page, line)).toHaveCount(0);

  // A line of comment put in above moves every statement and changes none.
  await write(page, `// a note\n${THREE}`);
  for (const line of [2, 3, 4, 5, 6]) await expect(staleOf(page, line)).toHaveCount(0);
  await expect(block(page, 6).getByTestId("block-state")).toHaveCount(0);

  // The script as it ran again: every result stands.
  await write(page, THREE);
  for (const line of [1, 2, 3, 4, 5]) await expect(staleOf(page, line)).toHaveCount(0);
});

const READS = ['let pay = import("data/pay.csv")', "print(pay.n_rows())", "print(1 + 1)", ""].join(
  "\n",
);

/** Put a data file of the name into `data/`, by the window of the project's files. */
async function addData(page: Page, press: Press, text: string): Promise<void> {
  await openFiles(page, press);
  await filesWindow(page)
    .getByLabel("Data files to add")
    .setInputFiles({ name: "pay.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await cancelPreview(page, press);
  await expect(
    filesWindow(page).getByRole("button", { name: "Actions for data/pay.csv", exact: true }),
  ).toBeVisible();
  await closeFiles(page, press);
}

test("a data file that changes marks what read it, though the script is as it ran", async ({
  page,
  press,
}) => {
  await opened(page, press);
  await addData(page, press, "pay,years\n10,1\n20,2\n30,3\n");
  await write(page, READS);
  await runWhole(page, press, 1);
  expect(await printed(page)).toBe("3\n2\n");
  for (const line of [1, 2, 3]) await expect(staleOf(page, line)).toHaveCount(0);

  // The file is taken away and another put in its place, with a row more.
  await openFiles(page, press);
  await press(
    filesWindow(page).getByRole("button", { name: "Actions for data/pay.csv", exact: true }),
  );
  await press(
    page
      .getByRole("menu", { name: "Actions for data/pay.csv", exact: true })
      .getByRole("menuitem", { name: "Delete" }),
  );
  await press(
    filesWindow(page)
      .getByRole("group", { name: "Delete pay.csv?" })
      .getByRole("button", { name: "Delete", exact: true }),
  );
  await closeFiles(page, press);
  await addData(page, press, "pay,years\n10,1\n20,2\n30,3\n40,4\n");

  // The import and the print of its rows no longer stand, and say the file. The sum, which
  // read nothing, stands.
  await expect(staleOf(page, 1)).toHaveAttribute("title", "data/pay.csv has changed since it ran");
  await expect(staleOf(page, 2)).toHaveAttribute("title", "reads pay, stale at line 1");
  await expect(staleOf(page, 3)).toHaveCount(0);
  // The foot says the results are out of date, and offers the run.
  await expect(footRun(page)).toHaveText(
    /^\s*Out of date since run 1 at \d\d:\d\d, a file or a function has changed\s*$/,
  );
  await runWhole(page, press, 2);
  expect(await printed(page)).toBe("4\n2\n");
  for (const line of [1, 2, 3]) await expect(staleOf(page, line)).toHaveCount(0);
});
