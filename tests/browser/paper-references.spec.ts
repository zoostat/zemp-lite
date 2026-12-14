// Citations and cross-references in a paper (release 0.4, step 21; open decision #124): the
// works a paper cites are in a file of references its settings name, `refs.bib`; `@key` in
// the writing cites one, and the works cited are listed at the paper's end; `@tbl-main` and
// `@fig-main` refer to a table and a figure by their labels. A name that is not there is
// marked at its place as one types, with the nearest name there is one press away. What
// Typst does with each is held with Typst itself in `src/paper/references.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;
const REFUSED =
  "Typst refuses the text as it stands (1 error). The page is of the text as it last set, not of the present text.";
const MINCER = [
  "@book{mincer1974,",
  "  author = {Mincer, Jacob},",
  "  title = {Schooling, Experience, {and} Earnings},",
  "  publisher = {National Bureau of Economic Research},",
  "  year = {1974}",
  "}",
  "",
].join("\n");

type Press = (target: Locator) => Promise<void>;
type Shown = "Writing" | "Settings" | "References";

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const left = (page: Page) => page.getByRole("complementary", { name: "Paper: the left pane" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const sheets = (page: Page) => page.getByTestId("paper-page");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const boxes: Record<Shown, string> = {
  Writing: "The paper's source",
  Settings: "The paper's settings",
  References: "The paper's references",
};
const box = (page: Page, shown: Shown) => page.getByRole("textbox", { name: boxes[shown] });
const shows = (page: Page, name: Shown) => bar(page).getByRole("button", { name, exact: true });
const standing = (page: Page) => page.getByTestId("paper-standing");
const told = (page: Page) =>
  page
    .getByRole("region", { name: "The page" })
    .getByRole("list", { name: "What Typst says of the paper" });
const said = (page: Page) => source(page).getByTestId("said");
const unknown = (page: Page) => source(page).locator(".cm-zemp-unknown");
const file = (page: Page) => page.locator("header .file");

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

/** Show one of the paper's files as the source, and replace all of it by `text`, as typing would. */
async function type(page: Page, press: Press, shown: Shown, text: string): Promise<void> {
  if ((await shows(page, shown).getAttribute("aria-pressed")) !== "true") {
    await press(shows(page, shown));
  }
  await box(page, shown).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** The text of the source shown. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

async function saved(page: Page, ask: () => Promise<void>): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent("download"), ask()]);
  return readFileSync(await download.path());
}
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
/** The PDF of the paper as it stands, as **Export PDF** saves it. */
const pdf = async (page: Page, press: Press): Promise<string> =>
  (await saved(page, () => press(bar(page).getByRole("button", { name: "Export PDF" })))).toString(
    "latin1",
  );

/** A paper `wages` whose settings name `refs.bib`, the file made by the pane's offer and holding one work. */
async function withReferences(page: Page, press: Press): Promise<void> {
  await scratch(page, press);
  await made(page, press, "wages");
  await type(page, press, "Settings", "title: Wages\nbibliography: ../refs.bib\n");
  await press(page.getByRole("button", { name: "Make refs.bib", exact: true }));
  await expect(box(page, "References")).toBeVisible();
  await type(page, press, "References", MINCER);
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
}

test("a file of references the settings name is made by one press and typed in beside the page; a work cited is set, and listed at the paper's end", async ({
  page,
  press,
}) => {
  test.slow();
  await scratch(page, press);
  await made(page, press, "wages");
  // A new paper's settings say how a file of references is named, on lines not yet read;
  // with none named, the paper has no References to show.
  await press(shows(page, "Settings"));
  expect(await shownText(page)).toContain(
    "\n# bibliography: ../refs.bib\n# citation-style: chicago-author-date\n",
  );
  await expect(shows(page, "References")).toHaveCount(0);
  // Named, and not in the project: said in the page's pane, with the offer to make it.
  await type(page, press, "Settings", "title: Wages\nbibliography: ../refs.bib\n");
  const lacked = page.getByTestId("paper-no-references");
  await expect(lacked).toContainText(
    "The settings name refs.bib as the paper's file of references, and the project holds no such file.",
  );
  await expect(told(page).getByRole("listitem")).toHaveText([
    "line 2 bibliography: file not found (searched at refs.bib)",
  ]);
  await press(lacked.getByRole("button", { name: "Make refs.bib", exact: true }));
  // Made, it is shown beside the page: lines that say what it is for, and no entry; the
  // paper is set with it, and the file is named in the bar and in the Project pane.
  await expect(box(page, "References")).toBeVisible();
  await expect(shows(page, "References")).toHaveAttribute("aria-pressed", "true");
  await expect(lacked).toHaveCount(0);
  await expect(standing(page)).toHaveCount(0);
  await expect(foot(page)).toHaveText(SET);
  await expect(file(page)).toHaveText("/ refs.bib · saved");
  expect(await shownText(page)).toContain("% The works this paper cites, one entry each");
  await press(bar(page).getByRole("button", { name: "Project", exact: true }));
  const pane = left(page).getByRole("region", { name: "Project" });
  await expect(pane.getByRole("button", { name: /^refs\.bib/ })).toBeVisible();
  // A work typed into it; cited nowhere yet, the paper has no list of references.
  await type(page, press, "References", MINCER);
  await expect(foot(page)).toHaveText(SET);
  await expect(file(page)).toHaveText("/ refs.bib · saved");
  const before = await pdf(page, press);
  expect(before).not.toContain("/Title(References)");
  // Cited in the writing: set as one types, and the list is at the paper's end, under its
  // heading (which the PDF's own list of headings names).
  await type(page, press, "Writing", "= Introduction\n\nSchooling pays @mincer1974.\n");
  await expect(foot(page)).toHaveText(SET);
  await expect(standing(page)).toHaveCount(0);
  await expect(told(page)).toHaveCount(0);
  const after = await pdf(page, press);
  expect(after).toContain("/Title(References)");
  expect(digest(Buffer.from(await pdf(page, press), "latin1"))).toBe(
    digest(Buffer.from(after, "latin1")),
  );
  // The file pressed in the Project pane is shown beside the page, not in a tab of Script.
  await press(pane.getByRole("button", { name: /^refs\.bib/ }));
  await expect(box(page, "References")).toBeVisible();
  await expect(shows(page, "References")).toHaveAttribute("aria-pressed", "true");
  // An entry Typst cannot read is said at its line of the file, in Typst's words, and the
  // page of before stays; from the writing, the place is one press away.
  await type(page, press, "References", MINCER.replace("{1974}\n}", "{1974\n"));
  await expect(standing(page)).toHaveText(REFUSED);
  await expect(sheets(page).first()).toHaveClass(/stale/);
  await expect(said(page)).toHaveText(/^error failed to parse BibLaTeX/);
  await expect(told(page).getByRole("listitem")).toHaveText([/^line \d failed to parse BibLaTeX/]);
  await press(shows(page, "Writing"));
  await expect(told(page).getByRole("listitem")).toHaveText([
    /^refs\.bib, line \d failed to parse BibLaTeX/,
  ]);
  await press(told(page).getByRole("button", { name: /^refs\.bib, line \d$/ }));
  await expect(box(page, "References")).toBeVisible();
  await type(page, press, "References", MINCER);
  await expect(standing(page)).toHaveCount(0);
  await expect(told(page)).toHaveCount(0);
  await expect(sheets(page).first()).not.toHaveClass(/stale/);
});

test("a key that is not in the references is marked at its place as one types, and mended by its nearest match in one press; the press is undone as typing is", async ({
  page,
  press,
}) => {
  test.slow();
  await withReferences(page, press);
  await type(page, press, "Writing", "= Introduction\n\nSchooling pays @mincr1974, it is said.\n");
  // Under its line, in the reader's words, with the nearest entry and whose it is; the name
  // itself underlined; the page of before kept.
  const words = "No entry mincr1974 in refs.bib. The nearest is mincer1974, Mincer (1974).";
  await expect(said(page)).toHaveText(`error ${words} Use mincer1974`);
  await expect(unknown(page)).toHaveText(["mincr1974"]);
  await expect(told(page).getByRole("listitem")).toHaveText([`line 3 ${words}`]);
  await expect(standing(page)).toHaveText(REFUSED);
  // One press writes the nearest name in its place, and the paper is set.
  await press(said(page).getByRole("button", { name: "Use mincer1974", exact: true }));
  expect(await shownText(page)).toBe("= Introduction\n\nSchooling pays @mincer1974, it is said.\n");
  await expect(said(page)).toHaveCount(0);
  await expect(unknown(page)).toHaveCount(0);
  await expect(standing(page)).toHaveCount(0);
  await expect(foot(page)).toHaveText(SET);
  expect(await pdf(page, press)).toContain("/Title(References)");
  // The press is an edit as any other: undone, the name is as it was typed, and marked again.
  await box(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+z");
  expect(await shownText(page)).toBe("= Introduction\n\nSchooling pays @mincr1974, it is said.\n");
  await expect(said(page)).toHaveText(`error ${words} Use mincer1974`);
  // From the keyboard, with the cursor on the line: ⌘. (Ctrl+. elsewhere).
  await press(told(page).getByRole("button", { name: "line 3", exact: true }));
  await page.keyboard.press("ControlOrMeta+.");
  expect(await shownText(page)).toBe("= Introduction\n\nSchooling pays @mincer1974, it is said.\n");
  await expect(said(page)).toHaveCount(0);
  await expect(standing(page)).toHaveCount(0);
  // A name near nothing is said, and nothing is offered.
  await type(page, press, "Writing", "= Introduction\n\nSchooling pays @becker1964.\n");
  await expect(said(page)).toHaveText(
    "error Nothing in the paper is labelled becker1964, and refs.bib has no entry of that name.",
  );
  await expect(said(page).getByRole("button")).toHaveCount(0);
  // The work added to the file of references, beside the page, and the paper is set.
  await type(
    page,
    press,
    "References",
    `${MINCER}\n@book{becker1964,\n  author = {Becker, Gary S.},\n  title = {Human Capital},\n  year = {1964}\n}\n`,
  );
  await expect(standing(page)).toHaveCount(0);
  await expect(foot(page)).toHaveText(SET);
  await press(shows(page, "Writing"));
  await expect(said(page)).toHaveCount(0);
});

test.describe("the sample paper", () => {
  test.use({ samplePaper: true });

  test("cites two works from refs.bib and refers to the table and the figure the script writes; a label mistyped is mended by its nearest match", async ({
    page,
    press,
  }) => {
    test.slow();
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Paper" }));
    await expect(page.getByTestId("paper-path")).toContainText("paper/paper.typ");
    await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
    await expect(standing(page)).toHaveCount(0);
    await expect(told(page)).toHaveCount(0);
    // Its writing, its settings and its references, each one press away.
    await expect(
      bar(page)
        .getByRole("group", { name: "The source shown beside the page" })
        .getByRole("button"),
    ).toHaveText(["Writing", "Settings", "References"]);
    const text = await shownText(page);
    expect(text).toContain("@mincer1974 @card2001");
    expect(text).toContain("@fig-schooling shows");
    expect(text).toContain("@tbl-returns gives");
    await press(shows(page, "Settings"));
    expect(await shownText(page)).toContain("\nbibliography: ../refs.bib\n");
    await press(shows(page, "References"));
    await expect(box(page, "References")).toBeVisible();
    await expect(file(page)).toHaveText("/ refs.bib · saved");
    const works = await shownText(page);
    expect(works).toContain("@book{mincer1974,");
    expect(works).toContain("@article{card2001,");
    expect(await pdf(page, press)).toContain("/Title(References)");
    // A reference to the table by a label mistyped, and to the figure by its own: the first
    // is marked, with the label nearest to it, and one press mends it.
    await press(shows(page, "Writing"));
    await box(page, "Writing").focus();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText("\nSee @tbl-retrns and @fig-schooling again.\n");
    await expect(said(page)).toHaveText(
      "error Nothing in the paper is labelled tbl-retrns, and refs.bib has no entry of that name. The nearest is the label tbl-returns. Use tbl-returns",
    );
    await expect(unknown(page)).toHaveText(["tbl-retrns"]);
    await expect(standing(page)).toHaveText(REFUSED.replace("page is", "pages are"));
    await press(said(page).getByRole("button", { name: "Use tbl-returns", exact: true }));
    await expect(said(page)).toHaveCount(0);
    await expect(standing(page)).toHaveCount(0);
    await expect(foot(page)).toHaveText(SET);
    expect((await shownText(page)).endsWith("\nSee @tbl-returns and @fig-schooling again.\n")).toBe(
      true,
    );
    await expect(page.getByTestId("paper-pages")).toHaveText("2 pages");
  });
});
