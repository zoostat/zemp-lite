// The landing page (release 0.4.1, step 5; open decision #425, point 7, which revises #220,
// #225 and #245): the one centred screen. The mark, the name Zemp Lite, "Reproducible
// Statistical Analysis", "On your Browser", a thin bar with one line under it saying what is
// happening, and **Start**, quiet until the engine is ready and filled when it is; a failure
// with its message and **Try again** in the same place; a foot with the versions, the licence
// and What is counted. What the page does is as it was built at 0.2.4 (#220, items 3 and 10)
// and 0.4 (step 24a): the bar glides however fast the steps finish, the button opens when the
// bar is full, the first step says how the engine came, and an engine the host has not got
// yet is asked for again.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Page, Route } from "@playwright/test";
import { SHOWN } from "./release-host";
import { expect, faintText, smallestText, test } from "./support";

test.use({ firstVisit: true });

const start = (page: Page) => page.getByTestId("start");
const open = (page: Page) => page.getByRole("button", { name: "Start", exact: true });
const bar = (page: Page) => page.getByRole("progressbar", { name: "Starting the engine" });
/** The steps of the engine's start that are drawn: one at a time. */
const said = (page: Page) => page.getByTestId("start-steps").locator("li:visible");

/** The fact the build took from the engine (`tools/facts.mjs`), asked for as the build asks. */
function facts(): { travels: number } {
  const tool = fileURLToPath(new URL("../../tools/facts.mjs", import.meta.url));
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  if (ran.status !== 0) throw new Error(ran.stderr);
  return JSON.parse(ran.stdout) as ReturnType<typeof facts>;
}

/** The engine's file held back until the test lets it go. */
async function held(page: Page): Promise<() => void> {
  let release: () => void = () => {};
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/*.wasm", async (route: Route) => {
    await waiting;
    await route.continue();
  });
  return release;
}

/** A colour of the theme, as the browser writes a colour. */
async function token(page: Page, name: string): Promise<string> {
  return page.evaluate((of) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${of})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);
}

test("the page: the mark, the name, the two lines, the bar with its line, Start, and the foot, all centred", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  // The name is the page's one heading, in Newsreader, with the mark over it.
  const name = start(page).getByRole("heading", { level: 1 });
  await expect(name).toHaveText("Zemp Lite");
  await expect(page.getByRole("heading")).toHaveCount(1);
  expect(await name.evaluate((node) => getComputedStyle(node).fontFamily.split(",")[0])).toContain(
    "Newsreader",
  );
  const mark = start(page).locator("svg").first();
  await expect(mark).toBeVisible();
  // The owner's two lines, each on a line of its own, as he wrote them.
  const lines = start(page).locator(".lede span");
  await expect(lines).toHaveText(["Reproducible Statistical Analysis", "On your Browser"]);
  const tops = await lines.evaluateAll((every) =>
    every.map((one) => Math.round(one.getBoundingClientRect().top)),
  );
  expect(tops[1]).toBeGreaterThan(tops[0]!);
  // Centred: the mark, the name, the lines, the bar, its line and Start share one middle, the
  // window's; and they stand one under another in that order.
  const boxes = await page.evaluate(() => {
    const main = document.querySelector('[data-testid="start"]') as HTMLElement;
    const parts = [
      main.querySelector("svg"),
      main.querySelector("h1 [data-name]"),
      main.querySelector(".lede span"),
      main.querySelector('[role="progressbar"]'),
      main.querySelector('[data-testid="start-steps"] li.now'),
      main.querySelector("button.open"),
    ] as Element[];
    return parts.map((one) => {
      const box = one.getBoundingClientRect();
      return { middle: box.left + box.width / 2, top: box.top };
    });
  });
  for (const box of boxes) expect(Math.abs(box.middle - 720)).toBeLessThanOrEqual(1);
  for (let at = 1; at < boxes.length; at++) {
    expect(boxes[at]!.top).toBeGreaterThan(boxes[at - 1]!.top);
  }
  // The bar is thin, and no box stands round it or round anything else of the page.
  expect((await bar(page).boundingBox())!.height).toBe(2);
  const boxed = await start(page).evaluate(
    (main) =>
      [...main.querySelectorAll("section, ol, li, p, h1")].filter((one) => {
        const style = getComputedStyle(one);
        return (
          parseFloat(style.borderTopWidth) > 0 ||
          style.boxShadow !== "none" ||
          style.backgroundColor !== "rgba(0, 0, 0, 0)"
        );
      }).length,
  );
  expect(boxed).toBe(0);
  // The foot: the versions with alpha, the licence and what is counted, centred.
  const foot = page.getByRole("contentinfo");
  await expect(page.getByTestId("start-versions")).toHaveText(
    `Zemp Lite ${SHOWN} alpha · engine Zeff 0.10.0`,
  );
  await expect(foot).toContainText("Apache 2.0 licence");
  await expect(foot.getByRole("link", { name: "What is counted" })).toHaveAttribute(
    "href",
    "/counted.html",
  );
  const footBox = await foot.evaluate((one) => {
    const kids = [...one.children].map((kid) => kid.getBoundingClientRect());
    return (kids[0]!.left + kids.at(-1)!.right) / 2;
  });
  expect(Math.abs(footBox - 720)).toBeLessThanOrEqual(1);
  // What the page was is nowhere on it: the headline, the promises, the card of three steps,
  // the example run, the line on reporting a problem, the watermark, the hint under Start.
  for (const old of [
    "Reproducible empirical research",
    "Runs here",
    "Stays here",
    "No account",
    "Starting the engine",
    "What a run looks like",
    "Report a problem",
    "Step 1 of 3",
    "press Return",
  ]) {
    await expect(page.getByText(old)).toHaveCount(0);
  }
  await expect(page.locator(".watermark")).toHaveCount(0);
  await expect(page.getByTestId("start-example")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "What Zemp Lite promises" })).toHaveCount(0);
  // The top holds the theme's word alone: the name is not said twice.
  await expect(page.locator("[data-name]")).toHaveCount(2);
  await expect(page.getByRole("switch", { name: "Dark theme" })).toBeVisible();
});

test("the three steps are said one at a time under the bar, and then that the engine is ready", async ({
  page,
}) => {
  // Every line the screen shows is noted as the page is made, from its first moment.
  await page.addInitScript(() => {
    const lines: string[] = [];
    (window as unknown as { lines: string[] }).lines = lines;
    new MutationObserver(() => {
      const shown = [
        ...document.querySelectorAll<HTMLElement>('[data-testid="start-steps"] li'),
      ].filter((one) => one.getClientRects().length > 0);
      // Never two at once.
      if (shown.length > 1) lines.push(`TWO: ${shown.map((one) => one.dataset["testid"])}`);
      const words = (shown[0]?.textContent ?? "").replace(/\s+/g, " ").trim();
      // (The size the first step gives changes once the engine has come, and its share as
      // it comes: the step is noted by its words alone.)
      const plain = words.replace(/ \d+ %$/, "").replace(/^(Fetching the engine), .*$/, "$1");
      if (plain !== "" && lines.at(-1) !== plain) lines.push(plain);
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const release = await held(page);
  const { travels } = facts();
  await page.goto("/");
  // While the engine comes: the first step alone, with the size, and Start quiet.
  await expect(said(page)).toHaveCount(1);
  await expect(said(page)).toHaveText(
    new RegExp(`^Fetching the engine, ${(travels / 1_000_000).toFixed(1)} MB, once( \\d+ %)?$`),
  );
  await expect(page.getByTestId("step-fetch")).toHaveClass(/going/);
  await expect(page.getByTestId("step-check")).toBeHidden();
  await expect(page.getByTestId("step-start")).toBeHidden();
  await expect(bar(page)).toHaveAttribute("aria-valuenow", "0");
  await expect(open(page)).toBeDisabled();
  release();
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  // Ready: the last line, and the bar full.
  await expect(said(page)).toHaveText("Zeff 0.10.0 is ready");
  await expect(bar(page)).toHaveAttribute("aria-valuenow", "100");
  await expect(start(page).locator("[data-engine]")).toHaveAttribute("data-engine", "done");
  // In turn, one at a time, and none said twice.
  const lines = await page.evaluate(() => (window as unknown as { lines: string[] }).lines);
  expect(lines.filter((line) => line.startsWith("TWO"))).toEqual([]);
  expect(lines).toEqual([
    "Fetching the engine",
    "Checking that it is the engine of this release",
    "Starting the engine in this browser",
    "Zeff 0.10.0 is ready",
  ]);
});

test("Start is quiet and says why until the engine is ready, then filled, and Return or Space starts", async ({
  page,
}) => {
  const release = await held(page);
  await page.goto("/");
  const button = start(page).getByRole("button");
  await expect(button).toHaveCount(1);
  await expect(button).toHaveText("Start");
  await expect(button).toHaveAccessibleName("Start");
  await expect(button).toBeDisabled();
  // Quiet: no ground of its own, a hairline, grey words; and its tooltip says why.
  await expect(button).toHaveAttribute("title", "The engine is still starting");
  const quiet = await button.evaluate((one) => {
    const style = getComputedStyle(one);
    return {
      ground: style.backgroundColor,
      words: style.color,
      height: Math.round(one.getBoundingClientRect().height),
    };
  });
  expect(quiet.ground).toBe(await token(page, "--window"));
  expect(quiet.words).toBe(await token(page, "--ink-3"));
  expect(quiet.height).toBe(30);
  release();
  await expect(button).toBeEnabled({ timeout: 30_000 });
  // Filled, with the same word and nothing added to it.
  await expect(button).toHaveText("Start");
  expect(await button.locator("*").count()).toBe(0);
  expect(await button.evaluate((one) => getComputedStyle(one).backgroundColor)).toBe(
    await token(page, "--button"),
  );
  expect(await button.evaluate((one) => Math.round(one.getBoundingClientRect().height))).toBe(30);
  await expect(button).toHaveAttribute("title", "Return starts too");
  // The cursor is on the button once the engine runs: Return opens the app.
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
});

test("Start is reached by Tab and pressed by Space", async ({ page, browserName }) => {
  await page.goto("/");
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  // From the theme's word, the first control of the page, Tab comes to Start.
  await page.getByRole("switch", { name: "Dark theme" }).focus();
  // (WebKit, as Safari does, moves to a button by Option and Tab.)
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(open(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
});

test("the first step says how the engine came: the bytes that travelled, or that it was already in this browser", async ({
  page,
}) => {
  // While it comes, the step gives the size the build reckons the host sends.
  const release = await held(page);
  const { travels } = facts();
  await page.goto("/");
  const how = page.getByTestId("step-fetch-how");
  await expect(how).toHaveText(`${(travels / 1_000_000).toFixed(1)} MB, once`);
  await expect(how).toHaveAttribute("data-reckoned", `${(travels / 1_000_000).toFixed(1)} MB`);
  expect(travels).toBeLessThan(5_000_000);
  release();
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  await page.unroute("**/*.wasm");
  // Once it has come, the step gives the bytes that did travel, as the browser's own record
  // of the fetch has them; the line has moved on, and the step keeps the figure for the check
  // made after a deployment. (The server of these tests sends the engine packed tight to a
  // browser that asks for brotli, as the host does, and whole to one that does not; at the
  // address the check after a deployment holds the screen to the bytes sent there.)
  const travelled = await page.evaluate(() => {
    const entry = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((one) => one.name.endsWith(".wasm"))
      .at(-1);
    return entry === undefined ? null : entry.encodedBodySize;
  });
  expect(travelled).not.toBeNull();
  await expect(how).toHaveText(`${((travelled ?? 0) / 1_000_000).toFixed(1)} MB, once`);

  // The same screen again, the engine now kept by the browser. A test browser does not keep
  // a file of this size between two visits, as a reader's browser does; so the browser's
  // record of the fetch is given as it stands for a kept file (a body, and nothing that
  // travelled), and the step must say so instead of a size.
  await page.evaluate(() => localStorage.removeItem("zemp-started"));
  await page.addInitScript(() => {
    const read = performance.getEntriesByName.bind(performance);
    performance.getEntriesByName = (name: string, type?: string) =>
      name.endsWith(".wasm")
        ? ([{ transferSize: 0, encodedBodySize: 4_080_713 }] as unknown as PerformanceEntryList)
        : read(name, type);
  });
  await page.goto("/");
  await page.goto("/");
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  await expect(how).toHaveText("already in this browser");
  await expect(page.getByTestId("step-fetch")).not.toContainText("MB, once");
});

/** What the screen showed at one change: when, the bar, the button grey, the first step done. */
type Shown = [at: number, bar: number, grey: boolean, firstDone: boolean];

// The bar glides, at two paces of frame: this machine's own, and frames 160 ms apart, which is
// what a busy machine makes of them (six in the bar's second were seen on GitHub's machines).
for (const [pace, apart] of [
  ["at the machine's own frames", null],
  ["with few frames, as a busy machine draws", 160],
] as const) {
  test(`the bar glides ${pace}: a start done at once still fills it over about a second, and the button opens only when it is full`, async ({
    page,
  }) => {
    // Here the engine comes from this computer in a fraction of a second, and its three steps
    // are done long before a second has passed.
    if (apart !== null) {
      await page.addInitScript((ms: number) => {
        window.requestAnimationFrame = (frame: FrameRequestCallback) =>
          window.setTimeout(() => frame(performance.now()), ms);
        window.cancelAnimationFrame = (id: number) => window.clearTimeout(id);
      }, apart);
    }
    // The bar, the button and the first step are noted at each change of the page, as it is
    // made: so the record is of what the screen showed, whole, and when. (Noted frame by frame
    // instead, the record ran a frame behind the screen, and a test that read it as soon as
    // the button opened found the last frame missing where frames are far apart.)
    await page.addInitScript(() => {
      const shown: [number, number, boolean, boolean][] = [];
      (window as unknown as { shown: typeof shown }).shown = shown;
      const look = () => {
        const bar = document.querySelector('[role="progressbar"]');
        const button = document.querySelector<HTMLButtonElement>("button.open");
        const first = document.querySelector('[data-testid="step-fetch"]');
        if (bar === null || button === null || first === null) return;
        const now: (typeof shown)[number] = [
          performance.now(),
          Number(bar.getAttribute("aria-valuenow")),
          button.disabled,
          first.className.includes("done"),
        ];
        const last = shown.at(-1);
        if (last?.[1] !== now[1] || last[2] !== now[2] || last[3] !== now[3]) shown.push(now);
      };
      new MutationObserver(look).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
    await page.goto("/");
    // Until the record itself has the button open.
    await page.waitForFunction(
      () =>
        (window as unknown as { shown: [number, number, boolean, boolean][] }).shown.at(-1)?.[2] ===
        false,
      null,
      { timeout: 30_000 },
    );
    await expect(open(page)).toBeEnabled();
    const shown = await page.evaluate(() => (window as unknown as { shown: Shown[] }).shown);
    // It was seen, more than twice, however few the frames.
    expect(shown.length).toBeGreaterThan(2);
    const [began] = shown;
    const ended = shown.at(-1);
    if (began === undefined || ended === undefined) throw new Error("the bar was not seen");
    // It began short of full and ended full, with the button open.
    expect(began[1]).toBeLessThan(100);
    expect(ended.slice(1)).toEqual([100, false, true]);
    for (const [, bar, grey, firstDone] of shown.slice(0, -1)) {
      // The button is grey for as long as the bar is short of full, and the bar says 100 only
      // when it is full.
      expect(grey, `the button at ${bar} %`).toBe(true);
      expect(bar).toBeLessThan(100);
      // A step is marked done only once the bar has passed it.
      if (bar < 70) expect(firstDone, `the first step at ${bar} %`).toBe(false);
    }
    // It never goes back.
    for (let at = 1; at < shown.length; at++) {
      const [, bar] = shown[at] as Shown;
      const [, last] = shown[at - 1] as Shown;
      expect(bar).toBeGreaterThanOrEqual(last);
    }
    // And it took its time: the bar is paced by the clock, the whole of it in a second, so
    // from where it began to full is about that share of a second, however few the frames.
    const took = ended[0] - began[0];
    expect(took).toBeGreaterThanOrEqual(((100 - began[1]) / 100) * 1000 * 0.85);
    expect(took).toBeLessThan(8000);
    // The engine itself was running well before the bar was full: the bar was gliding, not waiting.
    await expect(start(page).locator("[data-engine]")).toHaveAttribute("data-engine", "done");
  });
}

test("a fetching that fails says so where the line stood, and Try again starts it afresh", async ({
  page,
}) => {
  // A fault of the host's own: not its "not yet", which is asked for again (the next test).
  let failing = true;
  await page.route("**/*.wasm", async (route: Route) => {
    if (failing) await route.fulfill({ status: 500, body: "a fault of the host" });
    else await route.continue();
  });
  await page.goto("/");
  const problem = start(page).getByRole("alert");
  // In plain words, with no status in the sentence (release 0.4, step 24a); what the server
  // answered is kept under Details, closed until it is opened.
  await expect(problem).toHaveText("The engine could not be fetched. Try again");
  // In the same place: the step's own line is not drawn beside it, and the message stands
  // under the bar, over Start, in the middle of the page.
  await expect(said(page)).toHaveCount(0);
  await expect(page.getByTestId("step-fetch")).toHaveClass(/failed/);
  const place = await page.evaluate(() => {
    const box = (which: string) =>
      (document.querySelector(which) as Element).getBoundingClientRect();
    const alert = box('[data-testid="start"] [role="alert"]');
    return {
      under: alert.top >= box('[role="progressbar"]').bottom,
      over: alert.bottom <= box("button.open").top,
      middle: Math.abs(alert.left + alert.width / 2 - innerWidth / 2),
    };
  });
  expect(place.under).toBe(true);
  expect(place.over).toBe(true);
  expect(place.middle).toBeLessThanOrEqual(1);
  const details = page.getByTestId("start-fetch-details");
  await expect(details.locator("p")).toBeHidden();
  await details.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(details.locator("p")).toHaveText("the engine: the server answered 500");
  await expect(open(page)).toBeDisabled();
  await expect(open(page)).toHaveAttribute("title", "The engine has not started");
  // The control is reached by the keyboard.
  const again = problem.getByRole("button", { name: "Try again" });
  await again.focus();
  failing = false;
  await page.keyboard.press("Enter");
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  await expect(problem).toHaveCount(0);
  await expect(details).toHaveCount(0);
  await expect(page.getByTestId("step-fetch")).toHaveClass(/done/);
  await expect(said(page)).toHaveText("Zeff 0.10.0 is ready");
});

test("an engine that the host says is not there yet is asked for again: the screen says so meanwhile, the engine starts, and no failure is shown", async ({
  page,
}) => {
  // As the host's function answers for some seconds after a deployment: "not yet", not to be
  // kept, to be asked for again in a second. Three times; then the file.
  let asked = 0;
  await page.route("**/zemp_worker_bg*.wasm", async (route: Route) => {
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
  // Whether the screen ever shows a problem is noted from the page's first moment.
  await page.addInitScript(() => {
    const seen = { alerts: 0 };
    (window as unknown as { seenAtStart: typeof seen }).seenAtStart = seen;
    new MutationObserver(() => {
      seen.alerts += document.querySelectorAll('[data-testid="start"] [role="alert"]').length;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  const asking = page.getByTestId("start-asking-again");
  await expect(asking).toHaveText(
    "The server did not send the engine just now. Asking again, for up to half a minute.",
  );
  await expect(asking).toHaveAttribute("role", "status");
  // In the place of the step's line, not beside it.
  await expect(said(page)).toHaveCount(0);
  await expect(open(page)).toBeDisabled();
  await expect(open(page)).toBeEnabled({ timeout: 30_000 });
  expect(asked).toBeGreaterThanOrEqual(4);
  await expect(asking).toHaveCount(0);
  await expect(start(page).getByRole("alert")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { seenAtStart: { alerts: number } }).seenAtStart.alerts,
    ),
  ).toBe(0);
  await expect(page.getByTestId("step-fetch")).toHaveClass(/done/);
});

for (const theme of ["light", "dark"] as const) {
  test(`the screen holds 12.5 pixels and 4.5 to 1, and never scrolls, from a desk's width to 1,024 by 768 (${theme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    // (Until release 0.3.1 a phone's width was held here too: open decision #243.)
    for (const [width, height] of [
      [1440, 900],
      [1280, 800],
      [1024, 768],
      [1000, 700],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(open(page)).toBeEnabled({ timeout: 30_000 });
      expect(await smallestText(page), `the smallest text at ${width}`).toBeGreaterThanOrEqual(
        12.5,
      );
      expect(await faintText(page.locator("body")), `faint text at ${width}`).toEqual([]);
      // Nothing is cut off, across or down: the page is one screen, with no scrolling.
      const over = await page.evaluate(() => {
        const screen = document.querySelector(".screen") as HTMLElement;
        return {
          down: screen.scrollHeight - screen.clientHeight,
          across: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          page: document.documentElement.scrollHeight - document.documentElement.clientHeight,
        };
      });
      expect(over, `the page at ${width} by ${height}`).toEqual({ down: 0, across: 0, page: 0 });
      // Start and the foot are in the window.
      const low = await page.evaluate(() =>
        Math.max(
          (document.querySelector("button.open") as Element).getBoundingClientRect().bottom,
          (document.querySelector("footer") as Element).getBoundingClientRect().bottom,
        ),
      );
      expect(low).toBeLessThanOrEqual(height);
    }
  });
}

test("a failure too keeps to one screen at 1,024 by 768, its details open", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.route("**/*.wasm", (route: Route) =>
    route.fulfill({ status: 500, body: "a fault of the host" }),
  );
  await page.goto("/");
  await expect(start(page).getByRole("alert")).toBeVisible();
  await page.getByTestId("start-fetch-details").locator("summary").click();
  const over = await page.evaluate(() => {
    const screen = document.querySelector(".screen") as HTMLElement;
    return screen.scrollHeight - screen.clientHeight;
  });
  expect(over).toBe(0);
  expect(await faintText(page.locator("body"))).toEqual([]);
});
