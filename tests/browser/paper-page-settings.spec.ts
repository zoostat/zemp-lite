// A paper's settings, part one: the document and the page (release 0.4.1, step 11; open
// decision #401, part 1). A setting written in the settings file is seen on the page as one
// types, and a value that is not one of a setting's is marked at its line; a paper in German
// is hyphenated as German, with Typst's word for a table, and Spelling says why it checks
// nothing; `lang: en-US` has Spelling judge by the American list; `anonymous` hides who wrote
// the paper. What the template does with each setting is held with Typst itself in
// `src/paper/template.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { beginPaper, expect, paperChoose, paperMenu, paperSays, test } from "./support";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const left = (page: Page) => page.getByRole("complementary", { name: "Paper: the left pane" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const sheets = (page: Page) => page.getByTestId("paper-page");
const count = (page: Page) => page.getByTestId("paper-pages");
const writing = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const settings = (page: Page) => page.getByRole("textbox", { name: "The paper's settings" });
const standing = (page: Page) => page.getByTestId("paper-standing");
const told = (page: Page) =>
  page
    .getByRole("region", { name: "The page" })
    .getByRole("list", { name: "What Typst says of the paper" });
const underlined = (page: Page) =>
  page
    .getByRole("region", { name: "The paper's source" })
    .locator(".cm-zemp-misspelt")
    .allTextContents();

/** The Scratch project, and a new paper of this name open in Paper and set. */
async function made(page: Page, press: Press, name: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  const field = page.getByRole("textbox", { name: "The new paper's name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", `paper/${name}.typ`);
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
}

/** Replace all of the writing by `text`, as typing would. */
async function write(page: Page, press: Press, text: string): Promise<void> {
  await paperChoose(page, press, "Paper", "Writing");
  await writing(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** Replace all of the settings file by `text`, as typing would. */
async function set(page: Page, press: Press, text: string): Promise<void> {
  await paperChoose(page, press, "Paper", "Settings");
  await settings(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

async function saved(page: Page, ask: () => Promise<void>): Promise<string> {
  const [download] = await Promise.all([page.waitForEvent("download"), ask()]);
  return readFileSync(await download.path()).toString("latin1");
}

const words = (times: number) => "Words of a paragraph that goes on. ".repeat(times);

test("a setting of the page written in the settings file is seen on the page, and a value that is none of its values is marked at its line", async ({
  page,
  press,
}) => {
  test.slow();
  await made(page, press, "study");
  await write(page, press, `= One\n\n${words(40)}\n\n= Two\n\n${words(40)}\n`);
  await set(page, press, "title: A study\nauthor: A. Researcher\n");
  await expect(count(page)).toHaveText("1 page");
  // The head of the paper on a page of its own: one page more.
  await set(page, press, "title: A study\nauthor: A. Researcher\ntitle-page: true\n");
  await expect(count(page)).toHaveText("2 pages");
  await expect(sheets(page)).toHaveCount(2);
  await expect(standing(page)).toHaveCount(0);
  // Lines twice as far apart, and wide margins: more pages again.
  await set(
    page,
    press,
    "title: A study\nauthor: A. Researcher\ntitle-page: true\nline-spacing: double\nmargin: {sides: 5cm}\n",
  );
  await expect(count(page)).toHaveText("3 pages");
  // Every setting of the step at once, and nothing said.
  await set(
    page,
    press,
    [
      "title: A study",
      "running-head: A study, in short",
      "author:",
      "  - name: A. Researcher",
      "    orcid: 0000-0002-1825-0097",
      "    corresponding: true",
      "lang: en-GB",
      "margin: {top: 3cm, bottom: 3cm, sides: 2.5cm}",
      "columns: 2",
      "line-spacing: one-and-a-half",
      "indent: true",
      "page-numbers: foot-right",
      "title-page: true",
      "line-numbers: true",
      "anonymous: false",
      "",
    ].join("\n"),
  );
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
  await expect(told(page)).toHaveCount(0);
  await expect(count(page)).toHaveText("2 pages");
  // A value that is none of the setting's: said at its line, and the page of before stays.
  await set(page, press, "title: A study\ncolumns: 3\n");
  await expect(standing(page)).toHaveText(
    "Typst refuses the text as it stands (1 error). The pages are of the text as it last set, not of the present text.",
  );
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 2 columns: this setting is `1` or `2`",
  ]);
  await expect(sheets(page).first()).toHaveClass(/stale/);
  // What is written under an author is marked at its own line.
  await set(
    page,
    press,
    "title: A study\nauthor:\n  - name: A. Researcher\n    orcid: 1825-0097\n",
  );
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 4 orcid: `1825-0097` is not an ORCID iD, which is written as `0000-0002-1825-0097`",
  ]);
  await set(page, press, "title: A study\nindent: yes\n");
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 2 indent: this setting is `true` or `false`",
  ]);
  // Put right, nothing is said, and the page is of the present text.
  await set(page, press, "title: A study\nindent: true\n");
  await expect(standing(page)).toHaveCount(0);
  await expect(told(page)).toHaveCount(0);
  await expect(sheets(page).first()).not.toHaveClass(/stale/);
  await expect(count(page)).toHaveText("1 page");
});

test("a paper in German is hyphenated as German and has Typst's word for a table, and Spelling says why it checks nothing; in American English it is judged by the American list", async ({
  page,
  press,
}) => {
  test.slow();
  await made(page, press, "studie");
  // A line in English for Spelling, a narrow block of long German words, a box under it that
  // fits the page only where the words are broken as German breaks them, and a table.
  const sentence =
    "Die Arbeitslosenversicherung und die Krankenversicherungsbeiträge der Bundesrepublik Deutschland wurden durch Rechtsverordnungen der Wirtschaftsministerkonferenz grundlegend umgestaltet, wobei die Geschwindigkeitsbegrenzungen unberücksichtigt blieben. ";
  await write(
    page,
    press,
    `The color of the centre.\n\n#block(width: 5cm)[${sentence.repeat(2)}]\n\n#rect(height: 198pt)\n\n= Danach\n\n#figure(table(columns: 2, [a], [b]), caption: [Eine Tabelle])\n`,
  );
  await set(page, press, "title: Ein Titel\n");
  await expect(count(page)).toHaveText("2 pages");
  await press(bar(page).getByRole("button", { name: "Outline", exact: true }));
  const outline = left(page).getByRole("region", { name: "Outline" }).getByTestId("paper-outline");
  await expect(outline.getByRole("button")).toHaveText(["Danach 7", "Table 1 9"]);
  // Named as German in the settings: one page, and Tabelle.
  await set(page, press, "title: Ein Titel\nlang: de\n");
  await expect(count(page)).toHaveText("1 page");
  await expect(outline.getByRole("button")).toHaveText(["Danach 7", "Tabelle 1 9"]);
  await expect(standing(page)).toHaveCount(0);
  // Spelling has no word list for German, and says so.
  await paperChoose(page, press, "Paper", "Writing");
  await paperChoose(page, press, "View", "Spelling");
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe(
      "Zemp Lite has no word list for German, the language this paper names: nothing is underlined",
    );
  expect(await underlined(page)).toEqual([]);
  // In American English the British spelling is the misspelt one; in British, the American.
  await set(page, press, "title: Ein Titel\nlang: en-US\n");
  await paperChoose(page, press, "Paper", "Writing");
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe("Misspelt words of the text are underlined, in American English. Choose to stop");
  await expect.poll(() => underlined(page)).toContain("centre");
  expect(await underlined(page)).not.toContain("color");
  await set(page, press, "title: Ein Titel\nlang: en-GB\n");
  await paperChoose(page, press, "Paper", "Writing");
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe("Misspelt words of the text are underlined, in British English. Choose to stop");
  await expect.poll(() => underlined(page)).toContain("color");
  expect(await underlined(page)).not.toContain("centre");
  await expect(outline.getByRole("button")).toHaveText(["Danach 7", "Table 1 9"]);
});

test("an anonymous paper says nothing of who wrote it, on the page or in its PDF", async ({
  page,
  press,
}) => {
  test.slow();
  await made(page, press, "review");
  const people =
    "title: A study\nauthor:\n  - name: A. Researcher\n    email: a@b.org\n    orcid: 0000-0002-1825-0097\n";
  await set(page, press, people);
  await expect(foot(page)).toHaveText(SET);
  const exportPdf = () => paperChoose(page, press, "Paper", "Export PDF");
  const shown = await saved(page, exportPdf);
  expect(shown).toContain("/Author(A. Researcher)");
  expect(shown).toContain("https://orcid.org/0000-0002-1825-0097");
  // The page with the author hidden is the page of a paper with a title alone.
  const drawn = () =>
    sheets(page)
      .first()
      .locator("img, svg")
      .first()
      .evaluate((node) => (node instanceof HTMLImageElement ? node.src : node.outerHTML));
  const before = await drawn();
  await set(page, press, `${people}anonymous: true\n`);
  await expect.poll(drawn).not.toBe(before);
  await expect(standing(page)).toHaveCount(0);
  const hidden = await saved(page, exportPdf);
  expect(hidden).toContain("/Title(A study)");
  expect(hidden).not.toContain("/Author");
  expect(hidden).not.toContain("A. Researcher");
  expect(hidden).not.toContain("orcid.org");
  const alone = await drawn();
  await set(page, press, "title: A study\n");
  await expect(foot(page)).toHaveText(SET);
  expect(await drawn()).toBe(alone);
});
