// A settings file coloured in the editor (release 0.4.1, step 13; open decision #402): a
// setting's name, its value (text, a number or a size, `true`, `false` and `none`), a note
// and the signs of lists and groups, each in the colour code has, in both themes; the file
// itself unchanged. The reader that finds the pieces is held piece by piece in
// `src/editor/yaml.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { expect, filesWindow, openFiles, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const settings = (page: Page) => page.getByRole("textbox", { name: "The paper's settings" });
const standing = (page: Page) => page.getByTestId("paper-standing");
const dark = (page: Page) => page.getByRole("banner").getByRole("switch", { name: "Dark" });

/** The colour, the weight and the slant the piece of a line that reads `text` is drawn in. */
const drawn = (within: Locator, text: string) =>
  within
    .locator(".cm-line span")
    .filter({ hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) })
    .first()
    .evaluate((span) => {
      const style = getComputedStyle(span);
      return `${style.color} ${style.fontWeight} ${style.fontStyle}`;
    });

/** The colour a kind of code has in the theme shown. */
const token = (page: Page, name: string) =>
  page.evaluate((kind) => {
    const probe = document.createElement("span");
    probe.style.color = `var(--code-${kind})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);

const TEXT = [
  "# The settings of a study",
  "title: Returns to schooling",
  "author:",
  "  - name: A. Researcher",
  "    corresponding: true",
  "abstract: |",
  "  What it finds: seven per cent.",
  "keywords: [wages, panel data]",
  "margin: {top: 2.5cm, sides: 30mm}   # in cm or mm",
  "font-size: 12pt",
  "columns: 2",
  "pdf-standard: none",
  "",
].join("\n");

/** Each piece of `TEXT` with the kind of code it is coloured as. */
const PIECES: [string, string][] = [
  ["title", "option"],
  ["Returns to schooling", "text"],
  ["name", "option"],
  ["A. Researcher", "text"],
  ["corresponding", "option"],
  ["true", "keyword"],
  ["|", "operator"],
  ["What it finds: seven per cent.", "text"],
  ["[", "operator"],
  ["wages", "text"],
  ["panel data", "text"],
  ["{", "operator"],
  ["top", "option"],
  ["2.5cm", "number"],
  ["30mm", "number"],
  ["12pt", "number"],
  ["2", "number"],
  ["none", "keyword"],
];

/** The pieces drawn as they should be, in the theme shown; the colours they were drawn in. */
async function coloured(page: Page, within: Locator, theme: string): Promise<string[]> {
  const colours: string[] = [];
  for (const [text, kind] of PIECES) {
    const colour = await token(page, kind);
    expect(await drawn(within, text), `${theme}: ${text}`).toBe(`${colour} 400 normal`);
    colours.push(colour);
  }
  // A note is slanted, on a line of its own and after a setting.
  const comment = await token(page, "comment");
  expect(await drawn(within, "# The settings of a study"), theme).toBe(`${comment} 400 italic`);
  expect(await drawn(within, "# in cm or mm"), theme).toBe(`${comment} 400 italic`);
  // The dash of a list and the colon after a name are signs.
  const operator = await token(page, "operator");
  expect(await drawn(within, "-"), theme).toBe(`${operator} 400 normal`);
  expect(await drawn(within, ":"), theme).toBe(`${operator} 400 normal`);
  return [...colours, comment];
}

test("a paper's settings file is coloured as code is, in both themes, and the file is what was typed", async ({
  page,
  press,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await press(bar(page).getByRole("button", { name: "New paper" }));
  const field = page.getByRole("textbox", { name: "The new paper's name" });
  await field.fill("study");
  await field.press("Enter");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  await press(bar(page).getByRole("button", { name: "Settings", exact: true }));
  const source = page.getByRole("region", { name: "The paper's source" });
  // A new paper's file as it is made: the settings written are coloured, and a line not yet
  // put to use is a note whole.
  const comment = await token(page, "comment");
  expect(await drawn(source, "title")).toBe(`${await token(page, "option")} 400 normal`);
  expect(await drawn(source, "Study")).toBe(`${await token(page, "text")} 400 normal`);
  expect(await drawn(source, "# subtitle: A second line under the title")).toBe(
    `${comment} 400 italic`,
  );
  expect(await drawn(source, "# a4 | us-letter")).toBe(`${comment} 400 italic`);
  // Every kind of piece, typed.
  await settings(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(TEXT);
  await expect(foot(page)).toHaveText(SET);
  const light = await coloured(page, source, "light");
  await press(dark(page));
  const night = await coloured(page, source, "dark");
  // The two themes have their own colours, and in each the six kinds are six colours.
  for (const [index, colour] of light.entries()) expect(night[index]).not.toBe(colour);
  expect(new Set(light).size).toBe(6);
  expect(new Set(night).size).toBe(6);
  await press(dark(page));
  // The colouring is the editor's alone: the file is what was typed, Typst reads it as
  // before (two columns, at 12 points, with nothing said), and it is saved as it is.
  expect(
    (
      await source
        .locator(".cm-content .cm-line")
        .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
    ).join("\n"),
  ).toBe(TEXT);
  await expect(standing(page)).toHaveCount(0);
  await expect(page.locator("header .file")).toHaveText("/ study.yml · saved");
});

test("a YAML file that is no paper's settings is coloured the same where Script shows it", async ({
  page,
  press,
}) => {
  test.slow();
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  // A file from the computer, into `scripts/`.
  const window = await openFiles(page, press);
  const choosing = page.waitForEvent("filechooser");
  await window.getByRole("button", { name: "Actions for scripts", exact: true }).focus();
  await page.keyboard.press("Enter");
  await press(
    page
      .getByRole("menu", { name: "Actions for scripts", exact: true })
      .getByRole("menuitem", { name: "Add files" }),
  );
  await (
    await choosing
  ).setFiles([{ name: "plan.yml", mimeType: "text/yaml", buffer: Buffer.from(TEXT) }]);
  await press(filesWindow(page).locator('[data-row="scripts/plan.yml"] .row'));
  await expect(filesWindow(page)).toHaveCount(0);
  await expect(page.locator("header .file")).toHaveText("/ plan.yml · saved");
  const script = page.getByRole("region", { name: "Script with its notes and output" });
  await coloured(page, script, "light");
  await press(dark(page));
  await coloured(page, script, "dark");
});
