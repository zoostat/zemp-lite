// The engine's help pages and its sample datasets after the start (release 0.5, step 4; open
// decision #384, point 2). The engine is ready as it travels, with its messages, one lines,
// usages and names; its full help pages and its sample datasets are two files of the same
// build, fetched quietly once the app has started and the page is at rest, held to the
// build's digests, and kept for work with no network. A page of Help asked for before its
// file has come says that the rest is on its way and opens whole when it comes; a script
// that uses a sample dataset before its file has come waits for it and is run once; with no
// network before a file ever came, the app says so plainly; and nothing is fetched ahead
// where the browser says its user is saving data.
import type { Locator, Page, Request, Route } from "@playwright/test";
import {
  countAsked,
  errorsOnLines,
  expect,
  ownProject,
  printed,
  scriptText,
  test,
  wholeScript,
  write,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const HELP = /^\/assets\/zeff-help-0\.11\.0-[0-9a-f]{16}\.txt$/;
const DATA = /^\/assets\/zeff-data-0\.11\.0-[0-9a-f]{16}\.bin$/;

const ON_ITS_WAY = "The rest of this page is on its way: it opens here when it has come.";
const NO_ANSWER =
  "The rest of this page could not be fetched, because nothing answered. Check the network, then try again.";
const FETCHING = "Running, fetching the sample datasets, which this script uses (0.3 MB, once)";
const DATASETS_NOT_FETCHED =
  "The sample datasets could not be fetched, because nothing answered. Check the network, then try again";
const WAGES = "print(dataset(wages).n_rows())\n";

/** Every request the page makes for a file, by its path, with when it was made. */
function asking(page: Page): (file: RegExp) => number[] {
  const all: { at: number; path: string }[] = [];
  page.on("request", (request: Request) =>
    all.push({ at: Date.now(), path: new URL(request.url()).pathname }),
  );
  return (file) => all.filter((one) => file.test(one.path)).map((one) => one.at);
}

/** Hold a file back at the host until the gate is opened. */
async function heldBack(page: Page, file: RegExp): Promise<() => void> {
  let open: () => void = () => {};
  const opened = new Promise<void>((done) => (open = done));
  await page.route(
    (url) => file.test(url.pathname),
    async (route: Route) => {
      await opened;
      await route.continue();
    },
  );
  return open;
}

/** Answer for a file as a browser with no network is answered, until `back` is called. */
async function cutOff(page: Page, file: RegExp): Promise<() => Promise<void>> {
  const matches = (url: URL) => file.test(url.pathname);
  const cut = (route: Route) => route.abort("internetdisconnected");
  await page.route(matches, cut);
  return () => page.unroute(matches, cut);
}

const rest = (page: Page) => page.getByTestId("help-rest");
const title = (page: Page) => page.getByTestId("help-title");
const section = (page: Page, name: string) =>
  page.getByTestId("help").getByRole("heading", { name, exact: true, level: 4 });
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });
const foot = (page: Page) => page.getByTestId("foot-run");

/** A function's page as it is whole: its title, its sections from In brief to More examples, no line about the rest. */
async function whole(page: Page, name: string): Promise<void> {
  await expect(title(page)).toHaveText(name, { timeout: 30_000 });
  await expect(section(page, "In brief")).toBeVisible({ timeout: 30_000 });
  await expect(section(page, "More examples")).toBeVisible();
  await expect(section(page, "The rest of this page")).toHaveCount(0);
  await expect(rest(page)).toHaveCount(0);
}

/** The same page without the rest of it: the engine's usage and options, and its closing section. */
async function short(page: Page, name: string): Promise<void> {
  await expect(title(page)).toHaveText(name, { timeout: 30_000 });
  await expect(section(page, "Usage")).toBeVisible();
  await expect(section(page, "Options")).toBeVisible();
  await expect(section(page, "The rest of this page")).toBeVisible();
  await expect(section(page, "In brief")).toHaveCount(0);
  await expect(section(page, "Example")).toHaveCount(0);
  await expect(section(page, "More examples")).toHaveCount(0);
}

/** The tests' own project open, its engine ready, the script made `text`. */
async function projectWith(page: Page, press: Press, text: string): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await expect(page.getByText("saving")).toHaveCount(0);
}

const helpPlace = (page: Page) =>
  page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" });
const scriptPlace = (page: Page) =>
  page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" });

/** The files the browser's keeper keeps of the two, by which. */
function keptOfEngine(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const id = document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "";
    const name = `zemp-lite-kept-${id}`;
    if (!(await caches.has(name))) return [];
    const cache = await caches.open(name);
    const found: string[] = [];
    for (const request of await cache.keys()) {
      const path = new URL(request.url).pathname;
      const answer = await cache.match(request);
      if (!answer?.headers.get("X-Zemp-Sha256")) continue;
      if (/\/zeff-help-[^/]+\.txt$/.test(path)) found.push("help");
      if (/\/zeff-data-[^/]+\.bin$/.test(path)) found.push("data");
    }
    return found.sort();
  });
}

test.describe("with the host's answers in the test's hands", () => {
  // What the page asks for is held back or cut here, which is done on the page's own
  // requests: with no keeper between, every one of them is the page's.
  test.use({ serviceWorkers: "block" });

  test("a page opened in the first second says the rest is on its way, and opens whole when it comes", async ({
    page,
  }) => {
    const open = await heldBack(page, HELP);
    await page.goto("/#/help/name/reg");
    // The engine's own page, as it travels: its first line, usage and arguments, and the
    // app's line over it.
    await short(page, "reg");
    await expect(rest(page)).toHaveText(ON_ITS_WAY);
    await expect(page.getByTestId("help")).toContainText(
      "The rest of this page is in the help file of this build, which the engine has not been given yet.",
    );
    // Another function's page meanwhile is the same, with nothing fetched twice.
    const asked = asking(page);
    await page.goto("/#/help/name/mean");
    await short(page, "mean");
    await expect(rest(page)).toHaveText(ON_ITS_WAY);
    expect(asked(HELP)).toEqual([]);
    // A page that is not a function's is whole without the file, and says nothing of it.
    await page.goto("/#/help/code/Z0401");
    await expect(title(page)).toHaveText("Z0401");
    await expect(rest(page)).toHaveCount(0);
    await page.goto("/#/help/name/reg");
    await short(page, "reg");
    await expect(rest(page)).toHaveText(ON_ITS_WAY);
    // The file comes: the page opens whole where it stands, and the line is gone.
    open();
    await whole(page, "reg");
    await page.goto("/#/help/name/mean");
    await whole(page, "mean");
  });

  test("a function's page opened as the app starts is shown whole, without first being shown short", async ({
    page,
  }) => {
    // Note, in the page, whether the line about the rest or the engine's closing section was
    // ever shown.
    await page.addInitScript(() => {
      const seen = window as unknown as { zempRestShown: boolean };
      seen.zempRestShown = false;
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="help-rest"]') !== null) seen.zempRestShown = true;
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto("/#/help/name/reg");
    await whole(page, "reg");
    expect(
      await page.evaluate(() => (window as unknown as { zempRestShown: boolean }).zempRestShown),
    ).toBe(false);
  });

  test("the names of R and Stata that only the pages give are found once the file has come", async ({
    page,
    press,
  }) => {
    const open = await heldBack(page, HELP);
    await page.goto("/");
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(helpPlace(page));
    await expect(page.getByTestId("help-reference")).toBeVisible();
    const topics = page.getByTestId("help");
    const field = topics.getByRole("combobox", { name: /^Search Help/ });
    const options = topics.getByRole("listbox", { name: "What was found" }).getByRole("option");
    // `lm` is `reg`'s and `anova`'s in the engine's catalogue, which travels with it.
    await field.pressSequentially("lm");
    await expect(options).toHaveCount(2);
    await expect(options.first()).toContainText("reg");
    await expect(options.nth(1)).toContainText("anova");
    await field.press("Escape");
    open();
    // With the pages, the two more whose pages write theirs in R with `lm` too (`summary` of
    // a result and `posthoc`).
    await expect(async () => {
      await field.fill("");
      await field.pressSequentially("lm");
      await expect(options).toHaveCount(4, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  });

  test("the search's preview says an example is still to come, and gives it once the file has come", async ({
    page,
    press,
  }) => {
    // Release 0.5, step 14 (open decision #387, point 2).
    const open = await heldBack(page, HELP);
    await page.goto("/");
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(helpPlace(page));
    await expect(page.getByTestId("help-reference")).toBeVisible();
    await page
      .getByTestId("help")
      .getByRole("combobox", { name: /^Search Help/ })
      .fill("lm");
    const preview = page.getByTestId("found-preview");
    await expect(preview.getByTestId("preview-name")).toHaveText("reg");
    await expect(preview.getByTestId("preview-usage")).toContainText("data.reg(formula");
    await expect(preview).toContainText("Its example comes with its page.");
    // The second of the two is chosen: `anova`, which is the third once the file has come.
    await page.keyboard.press("ArrowDown");
    await expect(preview.getByTestId("preview-name")).toHaveText("anova");
    await expect(preview).toContainText("Its example comes with its page.");
    // The file comes: the list grows, the one chosen is the same, and the preview has its
    // example with no key pressed.
    open();
    await expect(preview.getByTestId("preview-example")).toContainText("anova(", {
      timeout: 30_000,
    });
    await expect(preview).not.toContainText("Its example comes with its page.");
    const options = page.getByRole("listbox", { name: "What was found" }).getByRole("option");
    await expect(options).toHaveCount(4);
    await expect(preview.getByTestId("preview-name")).toHaveText("anova");
    await expect(options.nth(2)).toHaveAttribute("aria-selected", "true");
  });

  test("a script that uses a sample dataset before its file has come waits for it, says what is fetched and why, and is run once", async ({
    page,
    press,
  }) => {
    const open = await heldBack(page, DATA);
    const asked = asking(page);
    const ofWorker = await countAsked(page);
    await projectWith(page, press, WAGES);
    await press(run(page));
    // One line in the foot: what is being fetched, why, and its size, which travels once.
    await expect(foot(page)).toHaveText(FETCHING, { timeout: 30_000 });
    expect(asked(DATA).length).toBeGreaterThan(0);
    open();
    await expect(foot(page)).toHaveText(/^\s*Run 1\b/, { timeout: 60_000 });
    await expect(page.getByRole("status")).toHaveText("done");
    await wholeScript(page);
    // Its reader sees one run: the count printed once, and nothing of the wait.
    expect(await printed(page)).toBe("18412\n");
    await expect(page.getByText("has not arrived yet")).toHaveCount(0);
    // The file was fetched once, for the run and for the window together; and the script's
    // text having named a dataset, the run was asked of the engine once, when the file had come.
    expect(asked(DATA)).toHaveLength(1);
    expect(await ofWorker("run")).toBe(1);
    // A second run over the first's results, the script changed: nothing more is waited for.
    await write(page, `${WAGES}print(1)\n`);
    await expect.poll(() => scriptText(page)).toBe(`${WAGES}print(1)\n`);
    await press(run(page));
    await expect(foot(page)).toHaveText(/^\s*Run 2\b/, { timeout: 60_000 });
    expect(asked(DATA)).toHaveLength(1);
    expect(await ofWorker("run")).toBe(2);
  });

  test("a reader who goes on to another page while the rest is on its way is not brought back when it comes", async ({
    page,
    press,
  }) => {
    const open = await heldBack(page, HELP);
    await page.goto("/#/help/name/reg");
    await short(page, "reg");
    await expect(rest(page)).toHaveText(ON_ITS_WAY);
    // On to a code's page, which is whole, and back by the bar's button.
    await page.goto("/#/help/code/Z0401");
    await expect(title(page)).toHaveText("Z0401");
    await expect(rest(page)).toHaveCount(0);
    open();
    // The file comes while the code's page is shown: it stays.
    await page.waitForTimeout(1_500);
    await expect(title(page)).toHaveText("Z0401");
    await expect(rest(page)).toHaveCount(0);
    await press(page.getByRole("button", { name: "Back", exact: true }));
    await whole(page, "reg");
  });

  test("with the network cut before the files came, a page and a run say so plainly, and both go once it is back", async ({
    page,
    press,
  }) => {
    test.slow();
    const helpBack = await cutOff(page, HELP);
    const dataBack = await cutOff(page, DATA);
    await projectWith(page, press, WAGES);
    // A run: it ends as the engine stopped it, in the engine's words, and the bar says why
    // the datasets did not come and what to do.
    await press(run(page));
    await expect(page.getByRole("status")).toHaveText(DATASETS_NOT_FETCHED, { timeout: 30_000 });
    await expect(foot(page)).toHaveText(/^\s*Run 1 at .*, stopped at line 1$/);
    expect(await errorsOnLines(page, press)).toContain(
      "the sample dataset `wages` has not arrived yet",
    );
    // A page: the engine's own, without the rest of it, with why and a way to ask again.
    await press(helpPlace(page));
    await page.goto("/#/help/name/reg");
    await short(page, "reg");
    await expect(rest(page)).toContainText(NO_ANSWER);
    const again = rest(page).getByRole("button", { name: "Try again", exact: true });
    // Asked again with the network still cut, it says the same.
    await press(again);
    await expect(rest(page)).toContainText(NO_ANSWER);
    // The network is back: asked again, the page opens whole.
    await helpBack();
    await dataBack();
    await press(rest(page).getByRole("button", { name: "Try again", exact: true }));
    await whole(page, "reg");
    // And the script, run again as the engine said to, goes.
    await press(scriptPlace(page));
    await press(run(page));
    await expect(foot(page)).toHaveText(/^\s*Run 2\b/, { timeout: 60_000 });
    await expect(page.getByRole("status")).toHaveText("done");
    await wholeScript(page);
    expect(await printed(page)).toBe("18412\n");
  });

  test("with the network cut after the files came, pages open whole and a script uses a dataset", async ({
    page,
    context,
    press,
  }) => {
    const asked = asking(page);
    await projectWith(page, press, WAGES);
    // Fetched quietly, with nothing asking for them: the window holds both.
    await expect.poll(() => asked(HELP).length + asked(DATA).length, { timeout: 30_000 }).toBe(2);
    await press(helpPlace(page));
    await page.goto("/#/help/name/reg");
    await whole(page, "reg");
    await context.setOffline(true);
    await page.goto("/#/help/name/mean");
    await whole(page, "mean");
    await press(scriptPlace(page));
    await press(run(page));
    await expect(foot(page)).toHaveText(/^\s*Run 1\b/, { timeout: 60_000 });
    await wholeScript(page);
    expect(await printed(page)).toBe("18412\n");
    // Nothing more was asked of the host for either.
    expect(asked(HELP)).toHaveLength(1);
    expect(asked(DATA)).toHaveLength(1);
  });
});

test.describe("a first visit", () => {
  test.use({ firstVisit: true });

  test("the two files are not asked for while the engine starts, are fetched after it and kept, and a visit with no network then has both", async ({
    page,
    context,
    press,
  }) => {
    test.slow();
    const asked = asking(page);
    await page.goto("/");
    const open = page.getByRole("button", { name: "Start", exact: true });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    // The engine is ready as it travels: neither file was asked for to start it.
    expect(asked(HELP)).toEqual([]);
    expect(asked(DATA)).toEqual([]);
    const ready = Date.now();
    await press(open);
    await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
    // Fetched quietly after the start, and kept by the browser with the release.
    await expect.poll(() => keptOfEngine(page), { timeout: 30_000 }).toEqual(["data", "help"]);
    expect(Math.min(...asked(HELP), ...asked(DATA))).toBeGreaterThanOrEqual(ready);
    // The network cut and the address opened again: a function's page is whole, and a script
    // uses a sample dataset, from what the browser keeps.
    await context.setOffline(true);
    await page.goto("/#/help/name/reg");
    await whole(page, "reg");
    await page.goto("/");
    await expect(page.getByTestId("no-network")).toHaveText("No network");
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await write(page, WAGES);
    await expect.poll(() => scriptText(page)).toBe(WAGES);
    await expect(page.getByText("saving")).toHaveCount(0);
    await press(run(page));
    await expect(foot(page)).toHaveText(/^\s*Run 1\b/, { timeout: 60_000 });
    await wholeScript(page);
    expect(await printed(page)).toBe("18412\n");
  });
});

test.describe("a browser saving data", () => {
  test.use({ saveData: true });

  test("nothing is fetched ahead: each file is fetched when a page or a script first wants it", async ({
    page,
    press,
  }) => {
    test.slow();
    const asked = asking(page);
    await projectWith(page, press, WAGES);
    // At rest for longer than the app waits before it fetches ahead: nothing was asked for.
    await page.waitForTimeout(6_000);
    expect(asked(HELP)).toEqual([]);
    expect(asked(DATA)).toEqual([]);
    // A script that uses a dataset has the datasets fetched, and no help pages.
    await press(run(page));
    await expect(foot(page)).toHaveText(/^\s*Run 1\b/, { timeout: 60_000 });
    await wholeScript(page);
    expect(await printed(page)).toBe("18412\n");
    expect(asked(DATA).length).toBeGreaterThan(0);
    expect(asked(HELP)).toEqual([]);
    // A function's page has the help pages fetched.
    await press(helpPlace(page));
    await page.goto("/#/help/name/reg");
    await whole(page, "reg");
    expect(asked(HELP).length).toBeGreaterThan(0);
  });
});
