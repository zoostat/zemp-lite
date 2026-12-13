// The Paper module fetched ahead (release 0.4, step 19; open decision #384, point 1): once the
// app has started and the browser has done keeping it, the module and its nine fonts are
// fetched quietly, each checked against the build's digest, and kept with the release's other
// files, so that Paper opens at once, with no bar, and with no network; nothing is fetched
// ahead where the browser is saving data, and Paper then shows its bar as before; and nothing
// of it is asked for before the app's own start is done, so that the start is no slower.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
/** What the page's pane says at its foot once Typst is here and has set the paper. */
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;
type Press = (target: Locator) => Promise<void>;

/** The addresses of the Paper module's files: its WebAssembly and its fonts. */
const OF_PAPER = /\/assets\/(zemp_paper_bg-[\w-]+\.wasm|paper-[\w.-]+\.(otf|ttf))$/;

/**
 * The Paper module's files as the page was answered them, from a given moment: by its path,
 * whether the answer came from what the keeper keeps (each such answer carries the digest it
 * was checked against), or from the host.
 */
function answersOfPaper(page: Page): { path: string; kept: boolean }[] {
  const all: { path: string; kept: boolean }[] = [];
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (OF_PAPER.test(path)) {
      all.push({ path, kept: response.headers()["x-zemp-sha256"] !== undefined });
    }
  });
  return all;
}

/** Every request the page makes, by its path, with when it was made. */
function requests(page: Page): { at: number; path: string }[] {
  const all: { at: number; path: string }[] = [];
  page.on("request", (request) =>
    all.push({ at: Date.now(), path: new URL(request.url()).pathname }),
  );
  return all;
}

/**
 * Note, in the page, whether the bar of Typst's fetching or its words were ever shown: each
 * page of the context watches from its first moment.
 */
async function watchTheBar(page: Page): Promise<() => Promise<boolean>> {
  await page.addInitScript(() => {
    const seen = window as unknown as { zempBarShown: boolean };
    seen.zempBarShown = false;
    new MutationObserver(() => {
      if (
        document.querySelector('progress[aria-label="How much of Typst has been fetched"]') !==
          null ||
        /Fetching Typst/.test(
          document.querySelector('[data-testid="paper-typst"]')?.textContent ?? "",
        )
      ) {
        seen.zempBarShown = true;
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  return () => page.evaluate(() => (window as unknown as { zempBarShown: boolean }).zempBarShown);
}

/** The addresses of the Paper module the keeper keeps with this page's release, each with its digest. */
function keptOfPaper(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const id = document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "";
    const name = `zemp-lite-kept-${id}`;
    if (!(await caches.has(name))) return [];
    const cache = await caches.open(name);
    const found: string[] = [];
    for (const request of await cache.keys()) {
      const path = new URL(request.url).pathname;
      const answer = await cache.match(request);
      if (/zemp_paper_bg|\/paper-/.test(path) && answer?.headers.get("X-Zemp-Sha256")) {
        found.push(path);
      }
    }
    return found.sort();
  });
}

/** Open the Scratch project and make a paper in Paper: its page is set by Typst. */
async function aPaper(page: Page, press: Press, name: string): Promise<void> {
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Paper" }),
  );
  await press(
    page
      .getByRole("toolbar", { name: "Paper: its panes and its controls" })
      .getByRole("button", { name: "New paper" }),
  );
  const field = page.getByRole("textbox", { name: "The new paper's name" });
  await field.fill(name);
  await field.press("Enter");
  await expect(page.getByTestId("paper-typst")).toHaveText(SET, { timeout: 60_000 });
}

test.describe("a first visit", () => {
  test.use({ firstVisit: true });

  test("after the start the module and its fonts are fetched ahead and kept, and Paper then opens with no bar, also with the network cut", async ({
    page,
    context,
    press,
  }) => {
    test.slow();
    const asked = requests(page);
    const barShown = await watchTheBar(page);
    await page.goto("/");
    const open = page.getByRole("button", { name: "Start", exact: true });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    // Nothing of Paper while the Start screen fetches and starts the engine.
    expect(asked.filter((one) => OF_PAPER.test(one.path))).toEqual([]);
    await press(open);
    await expect(page.getByRole("button", { name: /^Scratch project/ })).toBeVisible();
    // Fetched ahead and kept with the release: the module and its nine fonts.
    await expect.poll(() => keptOfPaper(page), { timeout: 30_000 }).toHaveLength(10);
    const paperAsked = asked.filter((one) => OF_PAPER.test(one.path));
    expect(new Set(paperAsked.map((one) => one.path)).size).toBe(10);
    expect(await keptOfPaper(page)).toEqual([...new Set(paperAsked.map((one) => one.path))].sort());
    // A paper: Typst is started from what the browser keeps, and nothing more travels. (The
    // module reads its files again as it starts, and each is answered from what is kept.)
    const answered = answersOfPaper(page);
    await aPaper(page, press, "first");
    expect(answered.length).toBeGreaterThanOrEqual(10);
    expect(answered.filter((one) => !one.kept)).toEqual([]);
    expect(await barShown()).toBe(false);
    // The network cut and the address opened again: Paper opens at once, before this window
    // has fetched anything ahead, its page is set, and there is no bar: the files are found
    // where the browser keeps them.
    await context.setOffline(true);
    await page.goto("/");
    await expect(page.getByTestId("no-network")).toHaveText("No network");
    await aPaper(page, press, "second");
    expect(await barShown()).toBe(false);
  });

  test("the start is no slower: nothing of Paper is asked for until the engine is ready and the browser has kept the app", async ({
    page,
    press,
  }) => {
    test.slow();
    const asked = requests(page);
    await page.goto("/");
    const open = page.getByRole("button", { name: "Start", exact: true });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    await press(open);
    await press(page.getByRole("button", { name: /^Scratch project/ }));
    await expect(page.getByRole("status")).toHaveText(READY);
    const opened = Date.now();
    await expect.poll(() => keptOfPaper(page), { timeout: 30_000 }).toHaveLength(10);
    // The first file of Paper's was asked for after the Scratch project's engine was ready,
    // and after every file the browser keeps for the app's start had been asked for.
    const first = asked.find((one) => OF_PAPER.test(one.path))!;
    expect(first.at).toBeGreaterThanOrEqual(opened);
    const starting = asked.filter(
      (one) => !OF_PAPER.test(one.path) && one.path !== "/sw.js" && one.at > 0,
    );
    const lastOfStart = Math.max(
      ...starting.filter((one) => one.at <= first.at).map((one) => one.at),
    );
    expect(lastOfStart).toBeLessThanOrEqual(first.at);
    const kept = await page.evaluate(async () => {
      const id = document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "";
      return (await caches.keys()).includes(`zemp-lite-kept-${id}`);
    });
    expect(kept).toBe(true);
  });
});

test.describe("a browser saving data", () => {
  test.use({ saveData: true });

  test("nothing is fetched ahead, and Paper shows its bar as before", async ({ page, press }) => {
    test.slow();
    const asked = requests(page);
    const barShown = await watchTheBar(page);
    await page.goto("/");
    await press(page.getByRole("button", { name: /^Scratch project/ }));
    await expect(page.getByRole("status")).toHaveText(READY);
    // The browser has kept the app, and has been at rest a while: nothing of Paper.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const id =
              document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "";
            return (await caches.keys()).includes(`zemp-lite-kept-${id}`);
          }),
        { timeout: 30_000 },
      )
      .toBe(true);
    await page.waitForTimeout(4000);
    expect(asked.filter((one) => OF_PAPER.test(one.path))).toEqual([]);
    expect(await keptOfPaper(page)).toEqual([]);
    // Paper opened: Typst is fetched then, with its bar and its words.
    await press(
      page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Paper" }),
    );
    await press(
      page
        .getByRole("toolbar", { name: "Paper: its panes and its controls" })
        .getByRole("button", { name: "New paper" }),
    );
    await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
    await expect(page.getByTestId("paper-typst")).toHaveText(SET, { timeout: 60_000 });
    expect(await barShown()).toBe(true);
    expect(
      new Set(asked.filter((one) => OF_PAPER.test(one.path)).map((one) => one.path)).size,
    ).toBe(10);
  });
});
