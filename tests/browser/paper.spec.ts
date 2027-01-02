// The Paper place (release 0.3, step 12; the Zemp Specification, sections 5 and 8; open
// decisions #172 and #203): **Paper** in the top bar after Plots; the frame of three panes,
// **Project** and **Outline** at the left and the page at the right of the source; a place
// with no paper that says what Paper is and offers one; **New paper**, made in the folder
// `paper`; a paper saved as it is typed and found again; and Typst fetched the first time a
// paper is opened, with its size said and how far the fetching has gone.
import type { Locator, Page } from "@playwright/test";
import {
  beginPaper,
  expect,
  faintText,
  openFiles,
  paperChoose,
  paperMenu,
  scriptText,
  smallestText,
  test,
  ownProject,
} from "./support";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

const READY = "engine Zeff 0.11.0 ready";
/** What the page's pane says at its foot once Typst is here and has set the paper. */
const SET = /^Typst 0\.15\.1, set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
const leftPane = (page: Page) => page.getByRole("complementary", { name: "Paper: the left pane" });
const none = (page: Page) => page.getByRole("region", { name: "No paper is open" });
const source = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const thePage = (page: Page) => page.getByRole("region", { name: "The page" });
const typst = (page: Page) => page.getByTestId("paper-typst");
const naming = (page: Page) => page.getByRole("form", { name: "A new paper" });
const field = (page: Page) => page.getByRole("textbox", { name: "The new paper's name" });
// The sentence of a fetching stands in the page's pane, and the line at the window's foot
// says it in a few words (release 0.4.1, step 14; open decision #403, point 5).
const fetching = (page: Page) => page.getByTestId("paper-fetching");

/** The text the paper's editor holds. (These papers are short: every line is drawn.) */
const sourceText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** Go to Paper and make a paper of this name, by the keyboard in the field. */
async function make(page: Page, press: Press, name: string | null = null): Promise<void> {
  await press(places(page).getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  await expect(field(page)).toBeFocused();
  if (name !== null) await field(page).fill(name);
  await field(page).press("Enter");
  await expect(naming(page)).toHaveCount(0);
  await expect(source(page)).toBeVisible();
}

/** The addresses the page asks for that are of the Paper module: its WebAssembly and its fonts. */
function askedOfTypst(page: Page): string[] {
  const asked: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/zemp_paper_bg.*\.wasm$|\.(otf|ttf)$/.test(path)) asked.push(path);
  });
  return asked;
}

test.describe("in a browser saving data", () => {
  // In a browser saving data, where nothing of Paper is fetched until a paper is opened, as
  // before release 0.4, step 19; the fetching ahead is held in `paper-ahead.spec.ts`.
  test.use({ saveData: true });

  test("Paper stands after Plots in the side menu; with no paper the place says what Paper is, and fetches nothing", async ({
    page,
    press,
  }) => {
    const asked = askedOfTypst(page);
    await scratch(page, press);
    // The side menu's entries are icons, each with its name for a screen reader (open decision
    // #245; #33 amended for this menu alone).
    expect(
      await places(page)
        .getByRole("button")
        .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label"))),
    ).toEqual(["Script", "Data", "Plots", "Paper", "Help", "Settings", "All projects"]);
    const word = places(page).getByRole("button", { name: "Paper" });
    await expect(word).not.toHaveAttribute("aria-current", "page");
    await press(word);
    await expect(word).toHaveAttribute("aria-current", "page");
    // Laid out as the projects screen (release 0.5, step 10; open decision #476, point 4):
    // the offer of a paper at the left, and at the right that the project has none.
    const heading = none(page).getByRole("heading", { name: "Imported from the project" });
    await expect(heading).toBeVisible();
    await expect(page.getByTestId("papers-count")).toHaveText("None yet. New paper makes one.");
    await expect(none(page).getByRole("table")).toHaveCount(0);
    // What a paper is, is the tooltip of **New paper**, and Help's.
    await expect(none(page).getByRole("button", { name: "New paper" })).toHaveAttribute(
      "title",
      /^A paper is a Typst file, written beside its page\./,
    );
    await expect(none(page).getByRole("button", { name: "New paper" })).toBeVisible();
    await expect(source(page)).toHaveCount(0);
    // With no paper the place has no bar (release 0.4.1, step 14; open decision #403, point
    // 5): the bar over the source and the bar over the page are a paper's.
    await expect(page.locator('.frame[data-place="Paper"]').getByRole("toolbar")).toHaveCount(0);
    await expect(page.locator('.frame[data-place="Paper"]').getByRole("button")).toHaveText([
      /^New paper\s*An empty paper on the Article template, in the folder paper$/,
    ]);
    // The top bar names no file, and Typst is not fetched until a paper is open.
    await expect(page.getByTestId("shown-file")).toHaveCount(0);
    expect(asked).toEqual([]);
    // Back to the script, as it was.
    await press(places(page).getByRole("button", { name: "Script" }));
    await expect.poll(() => scriptText(page)).toMatch(/wages/);
  });
});

test("New paper asks a name, makes the paper in the folder paper with its first lines, and refuses a name taken", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await press(none(page).getByRole("button", { name: "New paper" }));
  // The name is asked in a line of the place: the first is offered, and where it will be is said.
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("paper");
  await expect(naming(page).getByRole("note")).toHaveText("It will be paper/paper.typ.");
  await field(page).fill("returns to schooling");
  await expect(naming(page).getByRole("note")).toHaveText(
    "It will be paper/returns to schooling.typ.",
  );
  await press(naming(page).getByRole("button", { name: "Make" }));
  await expect(naming(page)).toHaveCount(0);
  // The paper is open: its path in the bar, its name in the top bar, its first lines in the
  // editor. From release 0.4, step 20, it holds only its writing, a heading to write under:
  // its title is in its settings file (`paper-settings.spec.ts`).
  await expect(paperMenu(page, "Paper")).toHaveAttribute(
    "data-paper",
    "paper/returns to schooling.typ",
  );
  await expect(page.getByTestId("shown-file")).toHaveText("returns to schooling.typ saved");
  await expect.poll(() => sourceText(page)).toBe("= Introduction\n\n");
  // A second: the first name of the folder is still free, and a name taken is refused in words,
  // capitals apart; Escape leaves the paper open as it was.
  await beginPaper(page, press);
  await expect(field(page)).toHaveValue("paper");
  await field(page).fill("Returns To Schooling");
  await field(page).press("Enter");
  await expect(naming(page).getByRole("note")).toContainText(
    "`paper/returns to schooling.typ` is already in this project, and differs from that name only in capitals",
  );
  await field(page).fill("a/b");
  await field(page).press("Enter");
  await expect(naming(page).getByRole("note")).toContainText("A name is one part of a path");
  await field(page).press("Escape");
  await expect(naming(page)).toHaveCount(0);
  await expect(paperMenu(page, "Paper")).toHaveAttribute(
    "data-paper",
    "paper/returns to schooling.typ",
  );
  // And one made by its offered name, by the keyboard alone.
  await make(page, press);
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect.poll(() => sourceText(page)).toContain("= Introduction");
});

// The next three tests answer for the host themselves: one holds the module's file back, one
// answers a fault of the host in its place, and one the host's "not yet" and then the file
// (release 0.4, step 24a). A test can do that only for what the page itself asks of
// the host, and from release 0.4, step 18, the page's requests pass through the keeper, which
// asks the host in its turn, out of the test's reach. So these two run in a browser that
// has no keeper, as a private window may be; that a paper's files arrive through the keeper,
// are kept, and set a paper with the network cut is held in `offline.spec.ts`.
test.describe("in a browser with no keeper", () => {
  test.use({ serviceWorkers: "block" });
  // In a browser saving data, where nothing of Paper is fetched until a paper is opened, as
  // before release 0.4, step 19; the fetching ahead is held in `paper-ahead.spec.ts`.
  test.use({ saveData: true });

  test("Typst is fetched the first time a paper is opened, its size said and how far it has come, and once in a visit", async ({
    page,
    press,
  }) => {
    test.slow();
    const asked = askedOfTypst(page);
    // The module's file is held back, so that the fetching can be seen.
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/zemp_paper_bg.*\.wasm$/, async (route) => {
      await held;
      await route.continue();
    });
    await scratch(page, press);
    await make(page, press);
    // (7.6 MB from release 0.4.1, step 16a: the module learnt to try a change on the page,
    // and is 7,551 kB as it travels with its fonts, where it was 7,545.)
    await expect(fetching(page)).toHaveText(
      /^Fetching Typst, 7\.6 MB: 0%\. This browser keeps it afterwards\.$/,
    );
    await expect(typst(page)).toHaveText("Fetching Typst: 0%");
    const progress = thePage(page).getByRole("progressbar", {
      name: "How much of Typst has been fetched",
    });
    await expect(progress).toHaveAttribute("value", "0");
    // The paper can be written while Typst comes.
    await source(page).focus();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText("Written while Typst was being fetched.");
    await expect.poll(() => sourceText(page)).toContain("Written while Typst was being fetched.");
    release();
    await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
    await expect(progress).toHaveCount(0);
    // The module and each of the nine fonts were asked for, the fonts once each; a browser is
    // told to keep each as never changing.
    const fonts = asked.filter((path) => /\.(otf|ttf)$/.test(path));
    expect(fonts).toHaveLength(9);
    expect(new Set(fonts).size).toBe(9);
    expect(asked.filter((path) => path.endsWith(".wasm")).length).toBeGreaterThan(0);
    const kept = await page.request.get(fonts[0] as string);
    expect(kept.headers()["cache-control"]).toBe("private, max-age=31536000, immutable");
    // A second paper, and the first opened again: nothing more is fetched.
    const before = asked.length;
    await make(page, press, "second");
    await expect(typst(page)).toHaveText(SET);
    await paperChoose(page, press, "Paper", "Close paper");
    await press(none(page).getByRole("button", { name: "paper/paper.typ" }));
    await expect(typst(page)).toHaveText(SET);
    expect(asked.length).toBe(before);
  });

  test("where Typst cannot be fetched the page's pane says so, and Try again fetches it", async ({
    page,
    press,
  }) => {
    test.slow();
    // A fault of the host's own: not its "not yet", which is asked for again (the next test).
    let failing = true;
    let asked = 0;
    await page.route(/zemp_paper_bg.*\.wasm$/, async (route) => {
      asked += 1;
      if (failing) await route.fulfill({ status: 500, body: "a fault of the host" });
      else await route.continue();
    });
    await scratch(page, press);
    await make(page, press);
    // In plain words, with no status in the sentence (release 0.4, step 24a); what the server
    // answered is kept under Details, closed until it is opened.
    await expect(fetching(page)).toHaveText("Typst could not be fetched. Try again.");
    await expect(typst(page)).toHaveText("Typst could not be fetched");
    expect(asked).toBe(1);
    const details = page.getByTestId("paper-fetch-details");
    await expect(details).not.toHaveAttribute("open");
    await expect(details.locator("p")).toBeHidden();
    await details.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(details.locator("p")).toHaveText("zemp_paper_bg.wasm: the server answered 500");
    // The paper is written and saved all the same.
    await expect(page.getByTestId("shown-file")).toHaveText("paper.typ saved");
    failing = false;
    await press(thePage(page).getByRole("button", { name: "Try again" }));
    await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
    await expect(details).toHaveCount(0);
  });

  test("Typst that the host says is not there yet is asked for again: the pane says so meanwhile, the paper is set, and no failure is shown", async ({
    page,
    press,
  }) => {
    test.slow();
    // As the host's function answers for some seconds after a deployment: "not yet", not to be
    // kept, to be asked for again in a second. Three times; then the file.
    let asked = 0;
    await page.route(/zemp_paper_bg.*\.wasm$/, async (route) => {
      asked += 1;
      if (asked <= 3) {
        await route.fulfill({
          status: 503,
          headers: { "retry-after": "1", "cache-control": "no-store" },
          contentType: "text/plain; charset=utf-8",
          body: "This file is not at this place of the host yet.\n",
        });
      } else await route.continue();
    });
    await scratch(page, press);
    await make(page, press);
    // Everything the pane says from here on is noted.
    await fetching(page).evaluate((note) => {
      const said = [note.textContent?.trim() ?? ""];
      (window as unknown as { saidOfTypst: string[] }).saidOfTypst = said;
      new MutationObserver(() => {
        const now = note.textContent?.trim() ?? "";
        if (now !== said.at(-1)) said.push(now);
      }).observe(note, { childList: true, characterData: true, subtree: true });
    });
    await expect(fetching(page)).toHaveText(
      "The server did not send Typst just now. Asking again, for up to half a minute.",
    );
    // No control to try again while it is asked for again of itself; the bar stands.
    await expect(thePage(page).getByRole("button", { name: /again/i })).toHaveCount(0);
    await expect(
      thePage(page).getByRole("progressbar", { name: "How much of Typst has been fetched" }),
    ).toBeVisible();
    await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
    expect(asked).toBeGreaterThanOrEqual(4);
    const said = await page.evaluate(
      () => (window as unknown as { saidOfTypst: string[] }).saidOfTypst,
    );
    expect(said.some((one) => one.startsWith("The server did not send Typst just now."))).toBe(
      true,
    );
    expect(said.filter((one) => /could not/.test(one))).toEqual([]);
    await expect(page.getByTestId("paper-fetch-details")).toHaveCount(0);
  });
});

test("the window of the files lists a paper and marks the one open; a paper pressed there opens in Paper, a script in Script", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await make(page, press);
  const pane = await openFiles(page, press);
  const paper = pane.getByRole("button", { name: /^paper\.typ/ });
  await expect(paper).toHaveAttribute("data-on", "");
  // A script pressed here is shown in the Script place.
  await press(pane.getByRole("button", { name: /^instruments\.zeff/ }));
  await expect(places(page).getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect.poll(() => scriptText(page)).toMatch(/staff/);
  // And the paper pressed there from the Script place is shown in Paper. In Script the file
  // marked is the script shown, not the paper.
  await openFiles(page, press);
  await expect(paper).not.toHaveAttribute("data-on");
  await expect(pane.getByRole("button", { name: /^instruments\.zeff/ })).toHaveAttribute(
    "data-on",
    "",
  );
  await press(paper);
  await expect(places(page).getByRole("button", { name: "Paper" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect.poll(() => sourceText(page)).toContain("= Introduction");
  // The Outline pane is there, and lists the paper's one heading once its page is set (what
  // it does is held in `paper-places.spec.ts`).
  await press(bar(page).getByRole("button", { name: "Outline", exact: true }));
  await expect(
    leftPane(page).getByRole("region", { name: "Outline" }).getByTestId("paper-outline"),
  ).toHaveText("Introduction 1", { timeout: 60_000 });
});

test("the source is coloured as Typst, in the app's colours", async ({ page, press }) => {
  await scratch(page, press);
  await make(page, press);
  await source(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    '= Returns\n#set page(paper: "a4")\nWith *weight*, _stress_ and $x^2$. // said\n',
  );
  /** The colour, the weight and the slant a piece of the source is drawn in. */
  const drawn = (text: string) =>
    source(page)
      .locator(".cm-line span", { hasText: text })
      .last()
      .evaluate((span) => {
        const style = getComputedStyle(span);
        return `${style.color} ${style.fontWeight} ${style.fontStyle}`;
      });
  const token = (name: string) =>
    page.evaluate((token) => {
      const probe = document.createElement("span");
      probe.style.color = `var(--code-${token})`;
      document.body.append(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    }, name);
  expect(await drawn("= Returns")).toMatch(/ 700 normal$/);
  expect(await drawn("set")).toBe(`${await token("keyword")} 400 normal`);
  expect(await drawn("page")).toBe(`${await token("function")} 400 normal`);
  expect(await drawn("paper")).toBe(`${await token("option")} 400 normal`);
  expect(await drawn('"a4"')).toBe(`${await token("text")} 400 normal`);
  expect(await drawn("weight")).toMatch(/ 700 normal$/);
  expect(await drawn("stress")).toMatch(/ 400 italic$/);
  expect(await drawn("x^2")).toBe(`${await token("number")} 400 normal`);
  expect(await drawn("// said")).toBe(`${await token("comment")} 400 italic`);
});

test("by the keyboard: ⌘K goes to Paper, asks a new paper's name and closes it; the page's edge moves with the arrows", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const command = async (typed: string, named: string) => {
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.getByRole("combobox", { name: "Type a command" });
    await box.fill(typed);
    await expect(
      page.getByRole("dialog", { name: "Commands" }).getByRole("option").first(),
    ).toContainText(named);
    await box.press("Enter");
  };
  await command("place paper", "Place: Paper");
  await expect(none(page)).toBeVisible();
  // A new paper, from wherever the reader is: the place is shown and asks its name.
  await press(places(page).getByRole("button", { name: "Data" }));
  await command("new paper", "Paper: new paper");
  await expect(field(page)).toBeFocused();
  // The name offered is selected, so that a name typed takes its place; an arrow keeps it.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("-of-mine");
  await page.keyboard.press("Enter");
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper-of-mine.typ");
  // The edge between the source and the page: its place said, moved by the arrows, within limits.
  const edge = page.getByRole("separator", { name: "The width of the page" });
  await expect(edge).toHaveAttribute("aria-valuenow", "50");
  const wide = async () => Math.round((await thePage(page).boundingBox())!.width);
  const before = await wide();
  await edge.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(edge).toHaveAttribute("aria-valuenow", "54");
  expect(await wide()).toBeGreaterThan(before);
  for (let step = 0; step < 20; step += 1) await page.keyboard.press("ArrowRight");
  await expect(edge).toHaveAttribute("aria-valuenow", "25");
  // The page's pane is closed and opened from ⌘K, the source taking its width.
  await command("paper hide page", "Paper: hide Page");
  await expect(thePage(page)).toHaveCount(0);
  await expect(edge).toHaveCount(0);
  await command("paper show page", "Paper: show Page");
  await expect(thePage(page)).toBeVisible();
  // The paper is opened by its name from ⌘K, and closed from it.
  await command("close paper-of-mine", "Paper: close paper-of-mine.typ");
  await expect(none(page).getByRole("button", { name: "paper/paper-of-mine.typ" })).toBeVisible();
  await command("open file paper-of-mine", "Open file: paper/paper-of-mine.typ");
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper-of-mine.typ");
});

for (const theme of ["light", "dark"] as const) {
  test(`the place keeps to the sizes and the contrast, with no paper and with one, in the ${theme} theme`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await scratch(page, press);
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    await press(places(page).getByRole("button", { name: "Paper" }));
    const frame = page.locator('.frame[data-place="Paper"]');
    await expect(none(page)).toBeVisible();
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(frame)).toEqual([]);
    // The line that asks a name, with a refusal in it.
    await beginPaper(page, press);
    await field(page).fill("a/b");
    await field(page).press("Enter");
    await expect(naming(page).getByRole("note")).toContainText("one part of a path");
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(frame)).toEqual([]);
    await field(page).fill("paper");
    await field(page).press("Enter");
    await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
    await press(bar(page).getByRole("button", { name: "Outline", exact: true }));
    await expect(leftPane(page).getByRole("region", { name: "Outline" })).toBeVisible();
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(frame)).toEqual([]);
    // Nothing of the place reaches past the window.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1280,
    );
  });
}

// Until release 0.3.1 a test here held the page under the source at a phone's width. Zemp
// Lite is not laid out for a phone (open decision #243), and the narrowest window it is laid
// out for is a tablet's held sideways: there the page stands beside the source, as on a desk.
test("at a tablet's width the page stands beside the source, and nothing reaches past the window", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  await make(page, press);
  await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
  const editor = (await page.getByRole("region", { name: "The paper's source" }).boundingBox())!;
  const pane = (await thePage(page).boundingBox())!;
  expect(pane.x).toBeGreaterThanOrEqual(editor.x + editor.width - 1);
  expect(Math.abs(pane.y - editor.y)).toBeLessThan(2);
  expect(editor.width).toBeGreaterThan(300);
  expect(pane.width).toBeGreaterThan(300);
  expect(pane.x + pane.width).toBeLessThanOrEqual(1024);
  await expect(page.getByRole("separator", { name: "The width of the page" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

// That a paper is found again after the page is loaded anew, with the place's panes, is held
// in `kept.spec.ts`, with the other tests that keep a browser's profile.

test("with no paper open, the papers a person wrote are a table: title, file, template, size and change; a press on a row, its name or Open opens one", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press, true);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  const rows = none(page).getByTestId("paper-row");
  // The project has a table its script exported as a Typst file: it is no paper, and is not listed.
  await expect(page.getByTestId("papers-count")).toHaveText("1 paper. Press its row to open it.");
  await expect(rows).toHaveCount(1);
  // The side menu counts what the table lists, and not every Typst file of the project
  // (release 0.5, step 43: it said "2 papers" here, and "9 papers" of a study with one).
  await expect(page.locator("#side-paper")).toHaveText(/^Paper\s*1 paper\b/);
  await expect(none(page).getByRole("columnheader")).toHaveText([
    "Paper",
    "Template",
    "Size",
    "Changed",
    "What can be done",
  ]);
  await expect(rows.getByRole("rowheader")).toHaveText(
    /^\s*What a year of schooling adds to the wage\s*paper\/paper\.typ\s*$/,
  );
  await expect(rows.getByRole("cell").nth(0)).toHaveText("Article, A4");
  await expect(rows.getByRole("cell").nth(1)).toHaveText(/^[\d.]+ kB$/);
  await expect(rows.getByRole("cell").nth(2)).toHaveText(/^\d+:\d\d$/);
  await expect(none(page)).not.toContainText("output/returns.typ");
  await expect(page.getByTestId("papers-others")).toHaveCount(0);

  // The two columns stand as the projects screen has them: Start at the left, the table beside it.
  const start = (await none(page).getByRole("region", { name: "Start" }).boundingBox())!;
  const table = (await none(page).getByRole("table").boundingBox())!;
  expect(start.width).toBe(260);
  expect(table.x).toBeGreaterThan(start.x + start.width);

  // By its name, by Open, and by the row itself, away from both; each time Close comes back.
  const ways = [
    rows.getByRole("button", { name: /paper\/paper\.typ/ }),
    rows.getByRole("button", { name: "Open What a year of schooling adds to the wage" }),
    rows.getByRole("cell").nth(0),
  ];
  for (const way of ways) {
    await press(way);
    await expect(source(page)).toBeVisible();
    await expect(none(page)).toHaveCount(0);
    await paperChoose(page, press, "Paper", "Close paper");
    await expect(rows).toHaveCount(1);
  }

  // New paper asks its name in the Start column, and the paper made is the first listed.
  await press(none(page).getByRole("button", { name: "New paper" }));
  await expect(field(page)).toBeFocused();
  const asked = (await naming(page).boundingBox())!;
  expect(asked.x + asked.width).toBeLessThanOrEqual(start.x + start.width);
  await field(page).fill("reply");
  await field(page).press("Enter");
  await expect(page.getByTestId("shown-file")).toHaveText("reply.typ saved");
  await paperChoose(page, press, "Paper", "Close paper");
  await expect(page.getByTestId("papers-count")).toHaveText(
    "2 papers, the one changed last first. Press a row to open it.",
  );
  await expect(rows.first().getByRole("rowheader")).toHaveText(/^\s*Reply\s*paper\/reply\.typ/);
});
