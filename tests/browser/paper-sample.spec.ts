// The sample paper of the Scratch project (release 0.3, step 15c; the owner's answer to
// question 4): a first visitor who opens Paper meets a page, set from a table and a figure a
// script of the project exports; the sample is fetched only then; and **Run** makes its table
// and its figure again, to the same page.
import type { Locator, Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { countRuns, expect, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

test.use({ samplePaper: true });

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const left = (page: Page) => page.getByRole("complementary", { name: "Paper: the left pane" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const sheets = (page: Page) => page.getByTestId("paper-page");
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });

async function scratch(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The first page's picture, once the browser has drawn it: its address. */
async function drawn(page: Page): Promise<string> {
  const picture = sheets(page).first().locator("img");
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  return (await picture.getAttribute("src")) ?? "";
}

test("a visitor who opens Paper in the Scratch project meets a page, with its table and its figure, and nothing has run", async ({
  page,
  press,
}) => {
  test.slow();
  const runs = await countRuns(page);
  // The sample is a part of the app of its own: nothing of it is asked for before Paper.
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  const ofSample = () => asked.filter((path) => /\/assets\/sample-[\w-]+\.js$/.test(path));
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Data" }));
  await press(places(page).getByRole("button", { name: "Help" }));
  expect(ofSample()).toEqual([]);
  await press(places(page).getByRole("button", { name: "Paper" }));
  // The paper is open, and its pages are set, with nothing to say of them: two, from release
  // 0.4, step 20, by the Article template from the settings file beside the paper.
  await expect(page.getByTestId("paper-path")).toHaveText("paper/paper.typ");
  await expect(page.locator("header .file")).toHaveText("/ paper.typ · saved");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  await expect(page.getByTestId("paper-pages")).toHaveText("2 pages");
  await expect(page.getByTestId("paper-standing")).toHaveCount(0);
  await expect(page.getByTestId("paper-lacking")).toHaveCount(0);
  await expect(page.getByTestId("paper-stale")).toHaveCount(0);
  expect(await drawn(page)).toMatch(/^blob:/);
  expect(ofSample()).toHaveLength(1);
  expect(await runs()).toBe(0);
  // The row says the paper and where its table and its figure come from (release 0.3.1, step
  // 10; open decision #245), with New paper and Export PDF at its right end.
  await expect(page.getByTestId("paper-path")).toHaveText(
    "paper/paper.typ · its table and figure from scripts/paper.zeff",
  );
  const ends = [];
  for (const name of [
    "Outline",
    "Writing",
    "Settings",
    "Close",
    "New paper",
    "Export PDF",
    "Page",
  ]) {
    ends.push((await bar(page).getByRole("button", { name, exact: true }).boundingBox())!.x);
  }
  expect([...ends].sort((a, b) => a - b)).toEqual(ends);
  // Its heading is in the Outline, with its table and its figure under it, each by the name
  // the page gives it and the line it is written at; and its files are in the project: the
  // paper, the script that writes its table and its figure, and the two as the engine writes
  // them.
  await press(bar(page).getByRole("button", { name: "Outline", exact: true }));
  const outline = left(page).getByRole("region", { name: "Outline" }).getByTestId("paper-outline");
  await expect(outline.getByRole("button")).toHaveText([
    "Introduction 6",
    "Figure 1 10",
    "The estimates 15",
    "Table 1 23",
    "References",
  ]);
  // The list of the works cited is the template's, at the paper's end (step 21): its heading
  // has no line of the paper, and goes to its page.
  await expect(outline.getByRole("button", { name: /^References/ })).toHaveAttribute(
    "title",
    "Go to page 2",
  );
  // A table's row says its caption on resting over it, and goes to its line as a heading's does.
  const table = outline.getByRole("button", { name: /^Table 1/ });
  await expect(table).toHaveAttribute(
    "title",
    /^The log wage on schooling and experience.* · Go to line 23, and to page 2$/,
  );
  await table.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("23");
  await expect(table).toHaveAttribute("aria-current", "location");
  // It stands a level under the heading it follows.
  const insets = await outline
    .getByRole("button")
    .evaluateAll((rows) => rows.map((row) => parseFloat(getComputedStyle(row).paddingLeft)));
  expect(insets[1]).toBeGreaterThan(insets[0]!);
  expect(insets[2]).toBe(insets[0]);
  expect(insets[3]).toBe(insets[1]);
  await press(bar(page).getByRole("button", { name: "Project", exact: true }));
  const project = left(page).getByRole("region", { name: "Project" });
  for (const name of [
    "paper.typ",
    "paper.yml",
    "refs.bib",
    "paper.zeff",
    "returns.typ",
    "schooling.svg",
  ]) {
    await expect(project.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(project.getByRole("button", { name: /^paper\.typ/ })).toHaveClass(/\bon\b/);
  // The reader's own scripts are as they were.
  await expect(project.getByRole("button", { name: /^main\.zeff/ })).toBeVisible();
});

test("Run in the sample paper runs its script and makes the same page again; the script changed, its table and figure are stale", async ({
  page,
  press,
}) => {
  test.slow();
  const runs = await countRuns(page);
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  const given = await drawn(page);
  // Run: the one script the paper's files come from is run, and writes what was given, to
  // the byte, so the page is the page it was.
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  expect(await runs()).toBe(1);
  await expect(foot(page)).toHaveText(SET);
  await expect(page.getByTestId("paper-standing")).toHaveCount(0);
  await expect(page.getByTestId("paper-stale")).toHaveCount(0);
  expect(await drawn(page)).toBe(given);
  await expect(places(page).getByRole("button", { name: "Paper" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // The script changed: the sample's files are the script's, and are said to be stale.
  await press(bar(page).getByRole("button", { name: "Project", exact: true }));
  await press(
    left(page)
      .getByRole("region", { name: "Project" })
      .getByRole("button", { name: /^paper\.zeff/ }),
  );
  await expect(places(page).getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await write(
    page,
    'let w = dataset(wages).where(year == 2019)\nreport([w.reg(wage ~ educ)]).export("output/returns.typ")\nw.scatter(educ, wage).export("output/schooling.svg")\n',
  );
  await expect(page.getByText("saving")).toHaveCount(0);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(page.getByTestId("paper-stale")).toHaveText([
    "output/returns.typ and output/schooling.svg are stale: scripts/paper.zeff has changed since it wrote them. Press Run to write them again.",
  ]);
  // Run again: another table and another figure, and so another page.
  await press(run(page));
  await expect.poll(runs, { timeout: 30_000 }).toBe(2);
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  await expect(page.getByTestId("paper-stale")).toHaveCount(0, { timeout: 30_000 });
  await expect.poll(() => drawn(page), { timeout: 30_000 }).not.toBe(given);
});

test("the sample is given once: taken out of Paper, it is not put back when Paper is opened again", async ({
  page,
  press,
}) => {
  test.slow();
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(page.getByTestId("paper-path")).toHaveText("paper/paper.typ");
  await press(bar(page).getByRole("button", { name: "Close", exact: true }));
  const none = page.getByRole("region", { name: "No paper is open" });
  await expect(none.getByRole("button", { name: "paper/paper.typ" })).toBeVisible();
  // Closed, and Paper left and come back to: the place has no paper open, as the reader left it.
  await press(places(page).getByRole("button", { name: "Script" }));
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(none).toBeVisible();
  await expect(page.getByTestId("paper-path")).toHaveCount(0);
  // The note that it was given is kept by the browser.
  expect(await page.evaluate(() => localStorage.getItem("zemp-scratch-paper"))).toBe("given");
});

/** The sample paper's PDF with no time in it, by its SHA-256, as the module's own tests hold it. */
const PDF = "cb1adc5b9d6034b54fa7df1a083f72eca2d1e75989e1c59477213bd8b92bcb91";

test("Export PDF saves the sample paper as Typst sets it: the kept bytes, in every browser, and the same when saved again", async ({
  page,
  press,
}) => {
  test.slow();
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(page.getByTestId("paper-path")).toHaveText("paper/paper.typ");
  const saved = async (ask: () => Promise<void>) => {
    const [download] = await Promise.all([page.waitForEvent("download"), ask()]);
    const file = await download.path();
    return { name: download.suggestedFilename(), bytes: readFileSync(file) };
  };
  const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  // The paper set, the button in the place's bar saves it under the paper's name.
  const button = bar(page).getByRole("button", { name: "Export PDF" });
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  const first = await saved(() => press(button));
  expect(first.name).toBe("paper.pdf");
  expect(first.bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(digest(first.bytes)).toBe(PDF);
  await expect(page.getByRole("status")).toHaveText("saved as paper.pdf");
  // No time and nothing of this machine is in it; Typst says it made it.
  const text = first.bytes.toString("latin1");
  expect(text).not.toContain("/CreationDate");
  expect(text).not.toContain("/ModDate");
  expect(text).toContain("Typst 0.15.1");
  // From ⌘K, a moment later: the same bytes.
  const again = await saved(async () => {
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.getByRole("combobox", { name: "Type a command" });
    await box.fill("export pdf");
    await expect(
      page.getByRole("dialog", { name: "Commands" }).getByRole("option").first(),
    ).toContainText("Paper: export PDF paper.typ");
    await box.press("Enter");
  });
  expect(again.name).toBe("paper.pdf");
  expect(digest(again.bytes)).toBe(PDF);
  // A word typed: another paper, and so another file, saved as the text stands.
  const source = page.getByRole("textbox", { name: "The paper's source" });
  await source.focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\nOne sentence more.\n");
  const changed = await saved(() => press(button));
  expect(digest(changed.bytes)).not.toBe(PDF);
  expect(changed.bytes.length).toBeGreaterThan(100_000);
  // Where Typst refuses the text no file is written, and the status line says why.
  await page.keyboard.insertText("#nosuch()\n");
  await expect(page.getByTestId("paper-standing")).toContainText("Typst refuses the text");
  let downloads = 0;
  page.on("download", () => (downloads += 1));
  await press(button);
  await expect(page.getByRole("status")).toHaveText(
    "Typst refuses the paper as it stands: no PDF is written",
  );
  expect(downloads).toBe(0);
});
