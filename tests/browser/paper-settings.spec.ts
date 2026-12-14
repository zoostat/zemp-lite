// A paper's settings file and the Article template (release 0.4, step 20; open decisions #124
// and #264): a paper holds only its writing, and `paper/<name>.yml` beside it holds its
// title, its authors and its page, read by Typst; the Article template sets it on A4, and
// on US Letter one setting away; a change in the settings file is seen on the page as one
// types; a setting the template refuses is marked at its line. What the template does with
// each setting is held with Typst itself in `src/paper/template.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;
/** The sample paper's PDF with no time in it, as the module's own tests hold it. */
const PDF = "f97725c07c4da298baf3697385ac0bc4961932698d8f58594b1db6e7c11fd928";
/** The height of a page over its width: A4, and US Letter. */
const A4 = 841.89 / 595.28;
const LETTER = 792 / 612;

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const left = (page: Page) => page.getByRole("complementary", { name: "Paper: the left pane" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const sheets = (page: Page) => page.getByTestId("paper-page");
const writing = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const settings = (page: Page) => page.getByRole("textbox", { name: "The paper's settings" });
const shows = (page: Page, name: "Writing" | "Settings") =>
  bar(page).getByRole("button", { name, exact: true });
const standing = (page: Page) => page.getByTestId("paper-standing");
const told = (page: Page) =>
  page
    .getByRole("region", { name: "The page" })
    .getByRole("list", { name: "What Typst says of the paper" });
const said = (page: Page) =>
  page.getByRole("region", { name: "The paper's source" }).getByTestId("said");
const activeLine = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");

async function scratch(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** A new paper of this name, open in Paper and set. */
async function made(page: Page, press: Press, name: string): Promise<void> {
  await press(places(page).getByRole("button", { name: "Paper" }));
  await press(bar(page).getByRole("button", { name: "New paper" }));
  const field = page.getByRole("textbox", { name: "The new paper's name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(page.getByTestId("paper-path")).toHaveText(`paper/${name}.typ`);
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
}

/** Replace all of the settings file by `text`, as typing it would. */
async function type(page: Page, text: string): Promise<void> {
  await settings(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** The text of the source shown, the writing or the settings. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await page
      .getByRole("region", { name: "The paper's source" })
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** The first page's height over its width, as it is drawn. */
async function shape(page: Page): Promise<number> {
  const box = (await sheets(page).first().boundingBox())!;
  return box.height / box.width;
}

async function saved(page: Page, ask: () => Promise<void>): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent("download"), ask()]);
  return readFileSync(await download.path());
}
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

test.describe("the sample paper", () => {
  test.use({ samplePaper: true });

  test("is set from its settings file by the Article template: its writing alone in the paper, its title in the settings, its PDF the kept bytes", async ({
    page,
    press,
  }) => {
    test.slow();
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Paper" }));
    await expect(page.getByTestId("paper-path")).toHaveText(/^paper\/paper\.typ/);
    await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
    // Two pages of A4, with nothing said of them.
    await expect(page.getByTestId("paper-pages")).toHaveText("2 pages");
    await expect(standing(page)).toHaveCount(0);
    expect(await shape(page)).toBeCloseTo(A4, 2);
    // The source shown is the paper's writing, which holds no #import, #show or #set.
    await expect(shows(page, "Writing")).toHaveAttribute("aria-pressed", "true");
    await expect(shows(page, "Settings")).toHaveAttribute("aria-pressed", "false");
    const text = await shownText(page);
    expect(text).toContain("= Introduction");
    expect(text).not.toMatch(/#(import|show|set)\b/);
    // **Settings** shows the settings file in the paper's place, the same pages beside it.
    await press(shows(page, "Settings"));
    await expect(shows(page, "Settings")).toHaveAttribute("aria-pressed", "true");
    await expect(settings(page)).toBeVisible();
    await expect(writing(page)).toHaveCount(0);
    await expect(page.locator("header .file")).toHaveText("/ paper.yml · saved");
    await expect(page.getByTestId("paper-path")).toHaveText(/^paper\/paper\.typ/);
    await expect(page.getByTestId("paper-pages")).toHaveText("2 pages");
    const kept = await shownText(page);
    expect(kept).toContain("\ntitle: What a year of schooling adds to the wage\n");
    expect(kept).toContain("\ntemplate: article\n");
    expect(kept).toMatch(/\npaper: a4\b/);
    // The PDF is the kept file, its title and its author those of the settings; saved again,
    // the same bytes.
    const button = bar(page).getByRole("button", { name: "Export PDF" });
    const first = await saved(page, () => press(button));
    expect(digest(first)).toBe(PDF);
    const about = first.toString("latin1");
    expect(about).toContain("/Title(What a year of schooling adds to the wage)");
    expect(about).toContain("/Author(A. Researcher)");
    expect(digest(await saved(page, () => press(button)))).toBe(PDF);
    // **Writing** shows the paper again.
    await press(shows(page, "Writing"));
    await expect(writing(page)).toBeVisible();
    await expect(page.locator("header .file")).toHaveText("/ paper.typ · saved");
  });
});

test("a new paper has its settings file beside it; a title and the paper changed there are seen on the page as one types", async ({
  page,
  press,
}) => {
  test.slow();
  await scratch(page, press);
  await made(page, press, "returns to schooling");
  // The paper holds a heading to write under; its title is in its settings file.
  expect(await shownText(page)).toBe("= Introduction\n\n");
  await press(shows(page, "Settings"));
  await expect(settings(page)).toBeVisible();
  const first = await shownText(page);
  expect(first).toContain("\ntitle: Returns to schooling\n");
  expect(first).toContain("\ntemplate: article\npaper: a4          # or us-letter\n");
  // The page is A4, one page, and its PDF bears the title.
  await expect(page.getByTestId("paper-pages")).toHaveText("1 page");
  expect(await shape(page)).toBeCloseTo(A4, 2);
  const button = bar(page).getByRole("button", { name: "Export PDF" });
  const before = await saved(page, () => press(button));
  expect(before.toString("latin1")).toContain("/Title(Returns to schooling)");
  // The paper changed in the file: US Letter is one setting away, and the page follows as
  // the setting is typed.
  await settings(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("paper: us-letter\n");
  // (Of two lines that name one setting, Typst takes the later.)
  await expect.poll(() => shape(page)).toBeCloseTo(LETTER, 2);
  await expect(standing(page)).toHaveCount(0);
  await type(page, "title: What schooling adds\nauthor: A. Researcher\npaper: us-letter\n");
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
  expect(await shape(page)).toBeCloseTo(LETTER, 2);
  await expect(foot(page)).toHaveText(SET);
  await expect(page.locator("header .file")).toHaveText("/ returns to schooling.yml · saved");
  // The title changed in the file is the PDF's; saved twice, the same bytes.
  const after = await saved(page, () => press(button));
  const about = after.toString("latin1");
  expect(about).toContain("/Title(What schooling adds)");
  expect(about).toContain("/Author(A. Researcher)");
  expect(digest(await saved(page, () => press(button)))).toBe(digest(after));
  expect(digest(after)).not.toBe(digest(before));
  // A setting left out takes the template's: with no paper named, A4 again.
  await type(page, "title: What schooling adds\n");
  await expect.poll(() => shape(page)).toBeCloseTo(A4, 2);
  // (That the settings are kept, and shown again when the page is loaded again, is held in
  // `kept.spec.ts`, with a browser that keeps what a page wrote.)
});

test("a setting the template refuses is marked at its line of the settings file, and gone to from the writing; the page of before stays", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await made(page, press, "paper");
  await press(shows(page, "Settings"));
  await type(page, "title: A paper\npaper: a5\n");
  const refusal = "paper: the Article template is set on `a4` or on `us-letter`";
  await expect(standing(page)).toHaveText(
    "Typst refuses the text as it stands (1 error). The page is of the text as it last set, not of the present text.",
  );
  await expect(sheets(page).first()).toHaveClass(/stale/);
  // In the editor, under the line of the setting; above the page, with its line.
  await expect(said(page)).toHaveText(`error ${refusal}`);
  await expect(told(page).getByRole("listitem")).toHaveText([`line 2 ${refusal}`]);
  // From the writing it names the settings file, and its line is gone to there.
  await press(shows(page, "Writing"));
  await expect(writing(page)).toBeVisible();
  await expect(said(page)).toHaveCount(0);
  await expect(told(page).getByRole("listitem")).toHaveText([`paper/paper.yml, line 2 ${refusal}`]);
  await press(told(page).getByRole("button", { name: "paper/paper.yml, line 2" }));
  await expect(settings(page)).toBeVisible();
  await expect(shows(page, "Settings")).toHaveAttribute("aria-pressed", "true");
  await expect(activeLine(page)).toHaveText("2");
  // A line YAML cannot read: Typst's own words, at that line.
  await type(page, "title: A paper\nauthor:\n  - name: A\n   affiliation: B\n");
  await expect(told(page).getByRole("listitem")).toHaveText([/^line 4 failed to parse YAML/]);
  // Put right, the page is of the present text, and nothing is said.
  await type(page, "title: A paper\npaper: a4\n");
  await expect(standing(page)).toHaveCount(0);
  await expect(told(page)).toHaveCount(0);
  await expect(sheets(page).first()).not.toHaveClass(/stale/);
});

test("the settings file pressed in a Project pane opens in Paper beside its page; a paper renamed takes it along", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await made(page, press, "paper");
  await press(bar(page).getByRole("button", { name: "Project", exact: true }));
  const pane = left(page).getByRole("region", { name: "Project" });
  await expect(pane.getByRole("button", { name: /^paper\.typ/ })).toBeVisible();
  // Pressed in Paper's Project pane: the settings are the source shown.
  await press(pane.getByRole("button", { name: /^paper\.yml/ }));
  await expect(settings(page)).toBeVisible();
  await expect(shows(page, "Settings")).toHaveAttribute("aria-pressed", "true");
  // And the paper pressed there: its writing.
  await press(pane.getByRole("button", { name: /^paper\.typ/ }));
  await expect(writing(page)).toBeVisible();
  await expect(shows(page, "Writing")).toHaveAttribute("aria-pressed", "true");
  // Pressed in the Script place's Project pane, it is shown in Paper, not in a tab of Script.
  await press(places(page).getByRole("button", { name: "Script" }));
  const scripts = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  await press(scripts.getByRole("button", { name: "Project", exact: true }));
  await press(
    page
      .getByRole("complementary", { name: "Script: the left pane" })
      .getByRole("region", { name: "Project" })
      .getByRole("button", { name: /^paper\.yml/ }),
  );
  await expect(places(page).getByRole("button", { name: "Paper" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(settings(page)).toBeVisible();
  // The paper renamed in the Project pane: its settings file goes with it, and the paper is
  // still set by the template (the switch is still there).
  await press(pane.getByRole("button", { name: "Actions for paper/paper.typ", exact: true }));
  await press(
    page
      .getByRole("menu", { name: "Actions for paper/paper.typ", exact: true })
      .getByRole("menuitem", { name: "Rename" }),
  );
  const name = pane.getByRole("textbox", { name: "The new name of paper.typ" });
  await name.fill("wages.typ");
  await name.press("Enter");
  await expect(page.getByTestId("paper-path")).toHaveText("paper/wages.typ");
  await expect(pane.getByRole("button", { name: /^wages\.yml/ })).toBeVisible();
  await expect(pane.getByRole("button", { name: /^paper\.yml/ })).toHaveCount(0);
  await expect(shows(page, "Settings")).toBeVisible();
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  await expect(standing(page)).toHaveCount(0);
  // The settings file renamed away: the paper is set as it is written, by no template, with
  // neither its writing nor its settings to choose, and its title (still that of its first name) gone from the PDF. Named
  // back, it is set by the template again.
  const button = bar(page).getByRole("button", { name: "Export PDF" });
  expect((await saved(page, () => press(button))).toString("latin1")).toContain("/Title(Paper)");
  const rename = async (from: string, to: string) => {
    await press(pane.getByRole("button", { name: `Actions for paper/${from}`, exact: true }));
    await press(
      page
        .getByRole("menu", { name: `Actions for paper/${from}`, exact: true })
        .getByRole("menuitem", { name: "Rename" }),
    );
    const field = pane.getByRole("textbox", { name: `The new name of ${from}` });
    await field.fill(to);
    await field.press("Enter");
    await expect(
      pane.getByRole("button", { name: new RegExp(`^${to.replace(".", "\\.")}`) }),
    ).toBeVisible();
  };
  await rename("wages.yml", "kept aside.yml");
  await expect(shows(page, "Settings")).toHaveCount(0);
  await expect(writing(page)).toBeVisible();
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  expect((await saved(page, () => press(button))).toString("latin1")).not.toContain(
    "/Title(Paper)",
  );
  await rename("kept aside.yml", "wages.yml");
  await expect(shows(page, "Settings")).toBeVisible();
  await expect
    .poll(async () => (await saved(page, () => press(button))).toString("latin1"))
    .toContain("/Title(Paper)");
});

test("a press on the title of the page leads to the settings file", async ({
  page,
  press,
  mouseWorks,
}) => {
  test.skip(
    !mouseWorks,
    "a press on a point of a picture needs the mouse to land where it is aimed",
  );
  await scratch(page, press);
  await made(page, press, "paper");
  await expect(writing(page)).toBeVisible();
  await expect
    .poll(() =>
      sheets(page)
        .first()
        .locator("img")
        .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
    )
    .toBe(true);
  // The title stands in the middle of the page's width, at the head of its text: 80 points
  // down a page of 841.89, by Typst's own word (`src/paper/template.node.test.ts`).
  const box = (await sheets(page).first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * (80 / 841.89));
  await expect(settings(page)).toBeVisible();
  await expect(shows(page, "Settings")).toHaveAttribute("aria-pressed", "true");
});
