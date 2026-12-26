// Spelling in a paper (release 0.4, step 23; open decision #303, point 5): with **Spelling**
// on, the misspelt words of the text are underlined in the source, and never a word of code,
// a label, a file's name or an equation; the language is the one the paper names, British
// English where it names none; the choice is kept with the settings; and the word list is
// fetched when Spelling first wants it, never before. Which words are text is held in
// `paper/tests/spelling.rs`, and how a word is judged in `paper/js/spelling.test.mjs`.
import type { Locator, Page } from "@playwright/test";
import {
  expect,
  paperChoose,
  paperMenu,
  paperSays,
  paperTicked,
  test,
  ownPaper,
  ownProject,
} from "./support";

// The tests' own project is brought with the sample paper in it.
test.use({ samplePaper: true });

const READY = "engine Zeff 0.11.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const box = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const marks = (page: Page) => source(page).locator(".cm-zemp-misspelt");
/** The words underlined, in the order of the text. */
const underlined = (page: Page) => marks(page).allTextContents();

/** The tests' own project, in Paper with the sample paper set. */
async function sample(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await ownPaper(page, press);
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect(page.getByTestId("paper-typst")).toHaveText(SET, { timeout: 60_000 });
}

/** Replace all of the writing by `text`, as typing would. */
async function typed(page: Page, text: string): Promise<void> {
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** The word lists the page has asked the host for, by the names of their files. */
function listsAsked(page: Page): string[] {
  const asked: string[] = [];
  page.on("request", (request) => {
    const name = /\/assets\/(paper-words-(?:en-gb|en-us|statistics))-[^/]+\.js$/.exec(
      request.url(),
    )?.[1];
    if (name !== undefined) asked.push(name);
  });
  return asked;
}

const TEXT =
  "= Returns to schoolng <sec-retrns>\n\n" +
  "This page estimtes what a year adds, as @tbl-retrns shows for `lwge` in refs.bib.\n\n" +
  "$ y = alhpa + beeta x $\n\n" +
  '#figure(image("output/schoolng.svg"), caption: [Wages by yeer]) <fig-wge>\n\n' +
  "The covariates, the colour and the heteroskedasticity are right.\n";

test("Spelling underlines the misspelt words of the text, and never code, a label, a file's name or an equation", async ({
  page,
  press,
}) => {
  test.slow();
  const asked = listsAsked(page);
  await sample(page, press);
  // Off until it is pressed: nothing underlined, and no word list fetched.
  await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(false);
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe(
      "Underline the misspelt words of the text. Code, labels, file names and equations are never underlined",
    );
  await typed(page, TEXT);
  await expect(marks(page)).toHaveCount(0);
  expect(asked).toEqual([]);
  // On: the three misspelt words of the heading, the paragraph and the caption.
  await paperChoose(page, press, "View", "Spelling");
  await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(true);
  await expect.poll(() => underlined(page)).toEqual(["schoolng", "estimtes", "yeer"]);
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe("Misspelt words of the text are underlined, in British English. Choose to stop");
  await expect.poll(() => paperSays(page, press, "View", "Spelling", "data-fact")).toBe("en-GB");
  // The British list and the words of statistics were fetched now, and the American not.
  expect([...asked].sort()).toEqual(["paper-words-en-gb", "paper-words-statistics"]);
  // A wavy line in the colour of an error.
  const line = await marks(page)
    .first()
    .evaluate((mark) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--error)";
      mark.append(probe);
      const error = getComputedStyle(probe).color;
      probe.remove();
      const style = getComputedStyle(mark);
      return {
        line: style.textDecorationLine,
        style: style.textDecorationStyle,
        error: style.textDecorationColor === error,
      };
    });
  expect(line).toEqual({ line: "underline", style: "wavy", error: true });
  // A word is not judged while it is being typed: once the cursor has left it, it is. (The
  // press left the focus on the control in Chromium; the writer goes back to the text.)
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("A nw");
  await page.waitForTimeout(900);
  expect(await underlined(page)).toEqual(["schoolng", "estimtes", "yeer"]);
  await page.keyboard.type(" word");
  await expect.poll(() => underlined(page)).toEqual(["schoolng", "estimtes", "yeer", "nw"]);
  // Put right, it is underlined no longer.
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(TEXT.replace("estimtes", "estimates"));
  await expect.poll(() => underlined(page)).toEqual(["schoolng", "yeer"]);
  // Off: nothing is underlined.
  await paperChoose(page, press, "View", "Spelling");
  await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(false);
  await expect(marks(page)).toHaveCount(0);
});

test("the sample paper has no misspelt word, and its settings are not spelt at all", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  await paperChoose(page, press, "View", "Spelling");
  await expect.poll(() => paperSays(page, press, "View", "Spelling", "data-fact")).toBe("en-GB");
  await expect(marks(page)).toHaveCount(0);
});

test("the language is the one the paper names: American English, and no list for another language", async ({
  page,
  press,
}) => {
  test.slow();
  const asked = listsAsked(page);
  await sample(page, press);
  await paperChoose(page, press, "View", "Spelling");
  // British English where the paper names none: `color` is misspelt, `colour` is not.
  const words = "The colour and the color of a centre, organized and organised.\n";
  await typed(page, words);
  await expect.poll(() => underlined(page)).toEqual(["color"]);
  // English of the United States: the reverse, and `-ise` is no longer right.
  await typed(page, `#set text(lang: "en", region: "us")\n${words}`);
  await expect.poll(() => underlined(page)).toEqual(["colour", "centre", "organised"]);
  await expect.poll(() => paperSays(page, press, "View", "Spelling", "data-fact")).toBe("en-US");
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe("Misspelt words of the text are underlined, in American English. Choose to stop");
  expect(asked).toContain("paper-words-en-us");
  // A language the app has no word list for: nothing is underlined, and the foot says why.
  await typed(page, `#set text(lang: "de")\nEin Wort und noch ein Wort.\n`);
  await expect
    .poll(() => paperSays(page, press, "View", "Spelling"))
    .toBe(
      "Zemp Lite has no word list for German, the language this paper names: nothing is underlined",
    );
  await expect(marks(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(
    "no word list for German: spelling is not checked",
  );
  await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(true);
  // Back in English, the words are judged again, and the foot no longer says they are not.
  await typed(page, "A wrng word here.\n");
  await expect.poll(() => underlined(page)).toEqual(["wrng"]);
  await expect(page.getByRole("status")).toHaveText(
    "spelling is checked again, in British English",
  );
  // Put off while a paper in German is open, the line does not stay behind either.
  await typed(page, `#set text(lang: "de")\nEin Wort.\n`);
  await expect(page.getByRole("status")).toHaveText(
    "no word list for German: spelling is not checked",
  );
  await paperChoose(page, press, "View", "Spelling");
  await expect(page.getByRole("status")).toHaveText("spelling is off");
});

// Where the word list cannot be fetched. The keeper is left out, as in `paper.spec.ts`: a file
// it fetches is not the page's to refuse here.
test.describe("with the host not answering for the word lists", () => {
  test.use({ serviceWorkers: "block" });

  test("Spelling says that the word list could not be fetched, and asks again as one types", async ({
    page,
    press,
  }) => {
    test.slow();
    await sample(page, press);
    // The host does not answer for the word lists: as with no network, on a browser that has
    // never fetched them.
    const lists = /\/assets\/paper-words-[^/]+\.js$/;
    await page.route(lists, (route) => route.abort());
    await typed(page, "A wrng word here.\n");
    await paperChoose(page, press, "View", "Spelling");
    await expect
      .poll(() => paperSays(page, press, "View", "Spelling"))
      .toBe(
        "The word list could not be fetched, so nothing is underlined. It is asked for again as you type",
      );
    await expect(page.getByRole("status")).toHaveText(
      "the word list could not be fetched: spelling is not checked",
    );
    await expect(marks(page)).toHaveCount(0);
    await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(true);
    // The host answers again: the next thing typed has the list fetched, and the text judged.
    await page.unroute(lists);
    await typed(page, "A wrng word there.\n");
    await expect.poll(() => underlined(page)).toEqual(["wrng"]);
    await expect
      .poll(() => paperSays(page, press, "View", "Spelling"))
      .toBe("Misspelt words of the text are underlined, in British English. Choose to stop");
    await expect(page.getByRole("status")).toHaveText(
      "spelling is checked again, in British English",
    );
  });
});

test("Spelling is kept with the settings, and Settings has the same switch", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  const toggle = page.getByRole("switch", { name: "Check a paper's spelling" });
  const kept = () => page.evaluate(() => localStorage.getItem("zemp-paper-spelling"));
  expect(await kept()).toBe(null);
  await typed(page, "A wrng word here.\n");
  await paperChoose(page, press, "View", "Spelling");
  await expect.poll(() => underlined(page)).toEqual(["wrng"]);
  expect(await kept()).toBe("underlined");
  // The same choice in Settings, under Editing: switched off there, nothing is underlined.
  await press(places(page).getByRole("button", { name: "Settings" }));
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await press(toggle);
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(await kept()).toBe("off");
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(false);
  await expect(marks(page)).toHaveCount(0);
  // On again from Settings, and the paper is spelt as soon as it is shown.
  await press(places(page).getByRole("button", { name: "Settings" }));
  await press(toggle);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect.poll(() => paperTicked(page, press, "View", "Spelling")).toBe(true);
  await expect.poll(() => underlined(page)).toEqual(["wrng"]);
  // Kept after a reload. (The paper's own file is not needed for this: the choice is kept
  // with the settings, and Settings shows it.)
  await page.reload();
  const scratchRow = page.getByRole("button", { name: /^New project/ });
  const status = page.getByRole("status").filter({ hasText: READY });
  await expect(scratchRow.or(status).first()).toBeVisible();
  if (await scratchRow.isVisible()) await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  expect(await kept()).toBe("underlined");
  await press(places(page).getByRole("button", { name: "Settings" }));
  await expect(toggle).toHaveAttribute("aria-checked", "true");
});

test("Settings names the word lists under About, and shows the notice they carry", async ({
  page,
  press,
}) => {
  const asked = listsAsked(page);
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Settings" }));
  const row = page.locator('[data-setting="word-lists"]');
  await expect(row).toContainText(
    "British and American English, for Spelling in a paper: the lists of SCOWL, by Kevin Atkinson and others, with the words of statistics added.",
  );
  const show = row.getByRole("button", { name: "Their notice ›" });
  const notice = page.getByLabel("The notice of the word lists");
  await expect(show).toHaveAttribute("aria-expanded", "false");
  await expect(notice).toHaveCount(0);
  expect(asked).toEqual([]);
  // Pressed until it has opened. The space the projects use is said a moment after Settings
  // is drawn, once the keeper has answered, and its row moves everything under it down: a
  // press made as the row arrives finds the button gone from under it, and is lost (GitHub's
  // WebKit, 26 December 2026; made to happen in both engines). What is asked of the notice
  // is unchanged.
  await expect(async () => {
    if ((await show.getAttribute("aria-expanded")) !== "true") await press(show);
    await expect(show).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  // The dictionary's own notice, whole: its name, its licence, and the American list's lines.
  await expect(notice).toContainText("en_GB-ise Hunspell Dictionary");
  await expect(notice).toContainText("Copyright 2000-2018 by Kevin Atkinson");
  await expect(notice).toContainText("Copyright 1993, Geoff Kuenning, Granada Hills, CA");
  await expect(notice).toContainText("en_US Hunspell Dictionary");
  expect(
    await notice.evaluate((text) => parseFloat(getComputedStyle(text).fontSize)),
  ).toBeGreaterThanOrEqual(12.5);
  // Only the notice was fetched for it, never a word list.
  expect(asked).toEqual([]);
  await press(show);
  await expect(notice).toHaveCount(0);
});
