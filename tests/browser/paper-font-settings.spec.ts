// A paper's settings, part two (release 0.4.1, step 12; open decision #401, part 1): a new
// paper's settings file lists every setting the Article template reads, each a line to put
// to use, and a line put to use is seen on the page; a setting's name mistyped is marked at
// its line and mended by the nearest name in one press; a font file of the project's own,
// named in `font-files`, is read. What the template does with each setting of fonts, links
// and the PDF is held with Typst itself in `src/paper/template.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { expect, filesWindow, openFiles, closeFiles, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const sheets = (page: Page) => page.getByTestId("paper-page");
const count = (page: Page) => page.getByTestId("paper-pages");
const settings = (page: Page) => page.getByRole("textbox", { name: "The paper's settings" });
const shows = (page: Page, name: "Writing" | "Settings") =>
  bar(page).getByRole("button", { name, exact: true });
const standing = (page: Page) => page.getByTestId("paper-standing");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const said = (page: Page) => source(page).getByTestId("said");
const told = (page: Page) =>
  page
    .getByRole("region", { name: "The page" })
    .getByRole("list", { name: "What Typst says of the paper" });
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** The list of settings the template reads, as the build carries it. */
const LIST = JSON.parse(readFileSync("paper/templates/article.json", "utf8")) as {
  sections: string[];
  settings: { name: string; first: string[]; written?: boolean }[];
};

/** The Scratch project, and a new paper of this name open in Paper and set. */
async function made(page: Page, press: Press, name: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await press(bar(page).getByRole("button", { name: "New paper" }));
  const field = page.getByRole("textbox", { name: "The new paper's name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(page.getByTestId("paper-path")).toHaveText(`paper/${name}.typ`);
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
}

/** Replace all of the settings file by `text`, as typing would. */
async function set(page: Page, press: Press, text: string): Promise<void> {
  await press(shows(page, "Settings"));
  await settings(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** Take the `# ` from the beginning of the line that begins with these words. */
async function use(page: Page, begins: string): Promise<void> {
  const line = source(page).locator(".cm-content .cm-line", { hasText: begins }).first();
  await line.scrollIntoViewIfNeeded();
  await line.click({ position: { x: 3, y: 5 } });
  await page.keyboard.press("Home");
  await page.keyboard.press("Delete");
  await page.keyboard.press("Delete");
}

async function saved(page: Page, ask: () => Promise<void>): Promise<string> {
  const [download] = await Promise.all([page.waitForEvent("download"), ask()]);
  return readFileSync(await download.path()).toString("latin1");
}

test("a new paper's settings file lists every setting the template reads, each a line to put to use; a line put to use is seen on the page", async ({
  page,
  press,
}) => {
  test.slow();
  await made(page, press, "study");
  await press(shows(page, "Settings"));
  await expect(settings(page)).toBeVisible();
  // The editor draws the lines near its pane: the window is made tall enough for the pane to
  // hold the whole file, so that the test reads every line of it.
  await page.setViewportSize({ width: 1280, height: 1700 });
  await expect.poll(async () => (await shownText(page)).split("\n").length).toBe(52);
  const first = await shownText(page);
  // Every setting of the list is a line of the file, under the heading of its part, and
  // three are written: the title, the template and the paper.
  for (const section of LIST.sections) expect(first).toContain(`\n# ── ${section} ─`);
  for (const one of LIST.settings) {
    const line = one.name === "title" ? "title: Study" : (one.first[0] ?? "");
    expect(first, one.name).toContain(`\n${one.written === true ? "" : "# "}${line}`);
  }
  expect(LIST.settings).toHaveLength(29);
  expect(first).toContain(
    "\n# pdf-standard: none                   # none | a-2b: a-2b is PDF/A\n",
  );
  // As it is made, nothing is said of it, and the paper is one page.
  await expect(standing(page)).toHaveCount(0);
  await expect(said(page)).toHaveCount(0);
  await expect(count(page)).toHaveText("1 page");
  const button = bar(page).getByRole("button", { name: "Export PDF" });
  const before = await saved(page, () => press(button));
  expect(before).toContain("/Title(Study)");
  expect(before).not.toContain("/Keywords");
  // A line put to use, by taking its `# ` away: the keywords are the paper's.
  await use(page, "# keywords:");
  expect(await shownText(page)).toContain("\nkeywords: [first keyword, second keyword]\n");
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
  await expect
    .poll(async () => saved(page, () => press(button)))
    .toContain("/Keywords(first keyword, second keyword)");
  // The head of the paper on a page of its own: the line shows the template's own, false,
  // and the page is as it was until the word is changed.
  await use(page, "# title-page:");
  expect(await shownText(page)).toContain("\ntitle-page: false ");
  await expect(foot(page)).toHaveText(SET);
  await expect(count(page)).toHaveText("1 page");
  const text = (await shownText(page)).replace("\ntitle-page: false ", "\ntitle-page: true ");
  await set(page, press, text);
  await expect(count(page)).toHaveText("2 pages");
  await expect(sheets(page)).toHaveCount(2);
  await expect(standing(page)).toHaveCount(0);
  // The archival PDF, one line away: Typst holds the file to the standard, and it carries
  // the day it was written.
  await use(page, "# pdf-standard:");
  await set(
    page,
    press,
    (await shownText(page)).replace("\npdf-standard: none ", "\npdf-standard: a-2b "),
  );
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
  await expect
    .poll(async () => saved(page, () => press(button)))
    .toContain("<pdfaid:part>2</pdfaid:part>");
  const archival = await saved(page, () => press(button));
  expect(archival).toMatch(/D:20\d{6}000000Z/);
  expect(await saved(page, () => press(button))).toBe(archival);
});

test("a setting's name mistyped is marked at its line and mended by the nearest name in one press; a setting of a later release is said to be one", async ({
  page,
  press,
}) => {
  test.slow();
  await made(page, press, "study");
  await set(page, press, "title: A study\nrunning-hed: In short\n");
  // Under its line, a warning: the paper is set without it, and the nearest name is offered.
  const words =
    "`running-hed` is not a setting of the Article template. The nearest is `running-head`.";
  await expect(said(page)).toHaveText(`warning ${words} Use running-head`);
  await expect(told(page).getByRole("listitem")).toHaveText([`line 2 ${words}`]);
  await expect(standing(page)).toHaveText("Typst set the paper, with 1 warning.");
  await expect(sheets(page).first()).not.toHaveClass(/stale/);
  // One press writes the nearest name in its place.
  await press(said(page).getByRole("button", { name: "Use running-head", exact: true }));
  expect(await shownText(page)).toBe("title: A study\nrunning-head: In short\n");
  await expect(said(page)).toHaveCount(0);
  await expect(standing(page)).toHaveCount(0);
  await expect(foot(page)).toHaveText(SET);
  // The press is an edit as any other: undone, the name is as it was typed, and marked again.
  await settings(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  expect(await shownText(page)).toBe("title: A study\nrunning-hed: In short\n");
  await expect(said(page)).toHaveText(`warning ${words} Use running-head`);
  // From the keyboard, with the cursor on the line: ⌘. (Ctrl+. elsewhere).
  await press(told(page).getByRole("button", { name: "line 2", exact: true }));
  await page.keyboard.press("ControlOrMeta+.");
  expect(await shownText(page)).toBe("title: A study\nrunning-head: In short\n");
  await expect(said(page)).toHaveCount(0);
  // What an author holds, mistyped, is mended among what an author holds.
  await set(page, press, "title: A study\nauthor:\n  - name: A. Researcher\n    emial: a@b.org\n");
  await expect(said(page)).toHaveText(
    "warning `emial` is not a setting an author holds. The nearest is `email`. Use email",
  );
  await press(said(page).getByRole("button", { name: "Use email", exact: true }));
  expect(await shownText(page)).toBe(
    "title: A study\nauthor:\n  - name: A. Researcher\n    email: a@b.org\n",
  );
  await expect(said(page)).toHaveCount(0);
  // A setting #401 names that no release reads yet is said to be one, and nothing is offered;
  // a name near none is said to be not read.
  await set(page, press, "title: A study\ndigits: 3\nwatermark: draft\n");
  await expect(said(page)).toHaveText([
    "warning `digits` is a setting of a later release. This one does not read it yet.",
    "warning `watermark` is not a setting of the Article template. It is not read.",
  ]);
  await expect(said(page).getByRole("button")).toHaveCount(0);
  await expect(standing(page)).toHaveText("Typst set the paper, with 2 warnings.");
  // A face Zemp Lite does not carry, said plainly at the setting that names it.
  await set(page, press, "title: A study\nheading-font: EB Garamond\n");
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 2 heading-font: Zemp Lite has no face named `EB Garamond`, and no file of `font-files` gives one. Its faces are Libertinus Serif, Libertinus Math and DejaVu Sans Mono.",
  ]);
  await expect(standing(page)).toHaveText("Typst set the paper, with 1 warning.");
});

test("a font file of the project's own, named in `font-files`, is read once the project holds it", async ({
  page,
  press,
}) => {
  test.slow();
  await made(page, press, "study");
  // Named, and not in the project: said at the setting's line, in Typst's words.
  await set(page, press, "title: A study\nfont-files: Mono.ttf\ncode-font: DejaVu Sans Mono\n");
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 2 font-files: file not found (searched at paper/Mono.ttf)",
  ]);
  // The file added to the paper's folder, from the computer.
  await openFiles(page, press);
  const choosing = page.waitForEvent("filechooser");
  await filesWindow(page).getByRole("button", { name: "Actions for paper", exact: true }).focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Actions for paper", exact: true });
  await press(menu.getByRole("menuitem", { name: "Add files" }));
  const chooser = await choosing;
  await chooser.setFiles([
    {
      name: "Mono.ttf",
      mimeType: "font/ttf",
      buffer: readFileSync("paper/fonts/DejaVuSansMono.ttf"),
    },
  ]);
  await expect(
    filesWindow(page).getByRole("button", { name: "Actions for paper/Mono.ttf" }),
  ).toBeVisible();
  await closeFiles(page, press);
  // Set again, the paper reads it: nothing is said.
  await set(page, press, "title: A study\nfont-files: [Mono.ttf]\ncode-font: DejaVu Sans Mono\n");
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
  await expect(told(page)).toHaveCount(0);
  // A file that is no font, by its name, is refused in a sentence.
  await set(page, press, "title: A study\nfont-files: study.typ\n");
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 2 font-files: this setting names a font file of the project, as `fonts/Inter.otf`, or a list of such files",
  ]);
});
