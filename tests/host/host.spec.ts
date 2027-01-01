// After each deployment (release 0.2, step 17): the page at the address is cross-origin
// isolated, so that a run can be cancelled; the engine of the release starts and runs the
// example; and the first start, from a browser that has never seen the page to the engine
// ready, is measured against the Zemp Specification's 2 seconds (section 14).
import { readdirSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { expect, test, type Page } from "@playwright/test";
import { readZip } from "../../src/project/zip";

const READY = "engine Zeff 0.11.0 ready";
/**
 * The example project the checks open (release 0.4.1, step 20c; until then they opened the
 * Scratch project, which Zemp Lite no longer has): the smallest of the studies, whose first
 * script draws two figures and whose paper sets a table and three figures.
 */
const STUDY = { name: "orings", title: "The O-rings of the Challenger" };
/**
 * The line of the study's paper that holds its first heading, which is on its first page. (A
 * paper's title is in its settings file, from release 0.4, step 20.)
 */
const TITLE = "= The question";

/**
 * Whether a file of a study's folder travels to its reader (`travels` of
 * `tools/studies-lib.mjs`): all but the prints the routine holds it to, and the list's own
 * note of it.
 */
const travels = (path: string): boolean => !path.startsWith("expected/") && path !== "about.json";

/**
 * Download the study from the address and open it, as a reader does who has no project yet:
 * **More**, **Download** in the study's row, then **Open** there. The study is a file of the
 * address, fetched only now and checked against the digest the build lists for it.
 */
async function study(page: Page): Promise<void> {
  await page.getByRole("button", { name: "More", exact: true }).click();
  const row = page.locator(`tbody tr.study[data-study="${STUDY.name}"]`);
  await row.getByRole("button", { name: /^Download / }).click();
  await row.getByRole("button", { name: /^Open / }).click({ timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(STUDY.title);
}

// What a try that failed leaves to be read (release 0.4, step 28). A check that fails at its
// first try and passes at its second fails no deployment, and until now left only the line it
// stopped at: the Help check did so in four of six deployments on 16 December 2026, always in
// Chromium, its Home not shown within the test's thirty seconds, and nothing said why. So each
// try now keeps, at no cost to a try that passes, what it asked of the address and was not
// answered, what failed, what the page said on its console, and when it last got on; a try
// that fails prints them with the page's own words, and the deployment keeps the picture.
const tries = new WeakMap<
  object,
  { from: number; open: Map<object, string>; said: string[]; reached: string[]; counting: number }
>();
// The host's own counting of visits (a script the host adds to each page, and what it sends):
// not the app's, and refused by the browser at some addresses, so it is counted and not listed.
const COUNTING = "cloudflareinsights.com";
/** Note that a check has got as far as this, with the time since its try began. */
function reached(page: object, what: string): void {
  const kept = tries.get(page);
  kept?.reached.push(`${what} at ${Date.now() - kept.from} ms`);
}
test.beforeEach(({ page }) => {
  const kept = {
    from: Date.now(),
    open: new Map<object, string>(),
    said: [] as string[],
    reached: [] as string[],
    counting: 0,
  };
  tries.set(page, kept);
  const since = () => `${Date.now() - kept.from} ms`;
  // The context hears the keeper's own requests too, where the browser tells of them.
  const context = page.context();
  context.on("request", (request) =>
    kept.open.set(request, `${request.url()} (asked at ${since()})`),
  );
  context.on("requestfinished", (request) => kept.open.delete(request));
  context.on("requestfailed", (request) => {
    kept.open.delete(request);
    if (request.url().includes(COUNTING)) return void kept.counting++;
    kept.said.push(
      `failed at ${since()}: ${request.url()} (${request.failure()?.errorText ?? "no reason given"})`,
    );
  });
  page.on("pageerror", (error) => kept.said.push(`page error at ${since()}: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (`${message.text()} ${message.location().url}`.includes(COUNTING)) return;
    kept.said.push(`console at ${since()}: ${message.text()}`);
  });
});
test.afterEach(async ({ page }, info) => {
  const kept = tries.get(page);
  if (kept === undefined || info.status === info.expectedStatus) return;
  const words = await page
    .locator("body")
    .innerText({ timeout: 2000 })
    .then((text) => text.replace(/\s+/g, " ").slice(0, 600))
    .catch(() => "(the page could not be read)");
  const keeper = await page
    .evaluate(async () => {
      const registration = await navigator.serviceWorker?.getRegistration("/");
      return registration === undefined
        ? "no keeper"
        : `keeper ${registration.active?.state ?? "not active"}${registration.installing ? ", one arriving" : ""}${registration.waiting ? ", one waiting" : ""}; this page ${navigator.serviceWorker.controller ? "answered by it" : "not answered by it"}`;
    })
    .catch(() => "(the keeper could not be asked)");
  console.log(
    [
      `a try that failed: "${info.title}" (${info.project.name}, try ${info.retry + 1}, ${info.status ?? "no status"} after ${Date.now() - kept.from} ms), at ${page.url()}`,
      `  it had got to: ${kept.reached.length === 0 ? "nothing it notes" : kept.reached.join("; ")}`,
      `  the keeper: ${keeper}`,
      `  asked and not answered (${kept.open.size}): ${[...kept.open.values()].slice(0, 12).join("; ") || "nothing"}`,
      `  said: ${kept.said.slice(0, 12).join("; ") || "nothing"}${kept.counting > 0 ? ` (and ${kept.counting} of the host's counting refused, left out)` : ""}`,
      `  the page reads: ${words}`,
    ].join("\n"),
  );
});

test("the page is isolated, and the engine starts and runs the example", async ({ page }) => {
  // The engine is waited for as long as before, 30 seconds, which is also as long as the app
  // asks again for a file the host does not have yet (release 0.4, step 24a). The test as a
  // whole is given longer than that wait: with the two equal, a start that did not come left
  // no time to read what the loading screen said of it (seen at the public address on 15
  // December 2026, in Chromium, once: it started in 1.4 seconds at the second try).
  test.setTimeout(60_000);
  const said: string[] = [];
  page.on("console", (message) => said.push(message.text()));
  const from = Date.now();
  await page.goto("/");
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
  // A first visit: the Start screen fetches, checks and starts the engine. The start is timed
  // to the engine running, which the card says of itself; the bar glides on to its end for a
  // moment after that (open decision #220, item 10), and the button opens then.
  const open = page.getByRole("button", { name: "Start", exact: true });
  // Where the engine does not start, what the loading screen says of it is printed: the
  // sentence of a failure, or the step it stands at.
  await expect(page.locator('[data-engine="done"]'))
    .toBeVisible({ timeout: 30_000 })
    .catch(async (error: unknown) => {
      const card = await page
        .getByTestId("start")
        .innerText()
        .catch(() => "(the loading screen could not be read)");
      console.log(
        `the engine did not start; the loading screen says: ${card.replace(/\s+/g, " ")}`,
      );
      throw error;
    });
  const started = Date.now() - from;
  await expect(open).toBeEnabled({ timeout: 30_000 });
  test.info().annotations.push({
    type: "first start",
    description: `${started} ms from the first request to the engine ready (the goal: 2,000 ms)`,
  });
  console.log(`first start: ${started} ms (the goal: 2,000 ms)`);
  await expect(page.getByTestId("step-check")).toHaveClass(/done/);
  await open.click();
  await study(page);
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  // The engine, sent packed tight by the host's function (open decision #224), was compiled as
  // it arrived: the binding says so on the console when it had to wait for the whole file.
  expect(said.filter((text) => /instantiateStreaming/.test(text))).toEqual([]);
});

test("the root is the app; an address of 0.2.4, with /app/ in it, goes on to the same place at the root, and a link into Help opens its page", async ({
  page,
}) => {
  // Release 0.2.5, step 2 (open decision #225): the app at the root, as before 0.2.4; and
  // `/app/`, where it stood in 0.2.4 alone, a page that goes on.
  await page.goto("/");
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  // Nothing of the landing page of 0.2.4 is here.
  await expect(page.getByRole("link", { name: "Open Zemp Lite" })).toHaveCount(0);
  await open.click();
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  // The page at `/app/` is isolated too, and goes on: with nothing after it, with a project,
  // and with a page of Help.
  await page.goto("about:blank");
  await page.goto("/app/");
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  await page.goto("/app/#/p/not-here");
  await expect(page).toHaveURL(/\/#?$/);
  expect(new URL(page.url()).pathname).toBe("/");
  await page.goto("/app/#/help/using/finding-help");
  await expect(page.getByTestId("help-title")).toHaveText("Finding help", { timeout: 30_000 });
  expect(new URL(page.url()).pathname).toBe("/");
  // And the address of a page of Help at the root itself.
  await page.goto("about:blank");
  await page.goto("/#/help/name/reg");
  await expect(page.getByTestId("help-title")).toHaveText("reg", { timeout: 30_000 });
});

test("the size the loading screen gives for the engine is the size this address sends, and a kept engine is said to be kept", async ({
  page,
}) => {
  // Release 0.2.4, step 6b. The build cannot ask the host how it compresses a file, so it
  // reckons the engine's travelling size (`tools/facts-lib.mjs`), and the loading screen gives
  // that figure until the engine has come; here the reckoning is held to the bytes this address
  // really sends, as the browser's own record of the fetch has them.
  await page.goto("/");
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  const how = page.getByTestId("step-fetch-how");
  const said = Number(((await how.getAttribute("data-reckoned")) ?? "").replace(" MB", ""));
  expect(said).toBeGreaterThan(0);
  const record = () =>
    page.evaluate(() => {
      const entry = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter((one) => one.name.endsWith(".wasm"))
        .at(-1);
      return entry === undefined ? null : { sent: entry.transferSize, body: entry.encodedBodySize };
    });
  const first = await record();
  expect(first).not.toBeNull();
  if (first !== null && first.sent >= first.body / 2) {
    // Fetched: the step gives the bytes that travelled, and the build's figure is within a
    // tenth of a megabyte of them, and under the limit of risk R4.
    const travelled = first.body / 1_000_000;
    await expect(how).toHaveText(`${travelled.toFixed(1)} MB, once`);
    expect(Math.abs(said - travelled)).toBeLessThanOrEqual(0.1);
    expect(first.body).toBeLessThan(5_000_000);
    // And it travelled packed tight: brotli's highest setting brings the engine under a fifth
    // of itself, which the host's own packing as it sends does not reach (open decision #224).
    const unpacked = await page.evaluate(
      () =>
        (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
          .filter((one) => one.name.endsWith(".wasm"))
          .at(-1)?.decodedBodySize ?? 0,
    );
    expect(unpacked).toBeGreaterThan(first.body);
    expect(first.body).toBeLessThan(unpacked / 4.5);
    test.info().annotations.push({
      type: "engine as it travels",
      description: `${first.body} bytes from this address; the build reckons ${said.toFixed(1)} MB`,
    });
    console.log(`engine as it travels: ${first.body} bytes; the build reckons ${said} MB`);
  }
  // The same screen again in the same browser. Where the browser kept the engine, nothing
  // travels and the step says so; where it fetched it again, the step gives the bytes.
  await page.evaluate(() => localStorage.removeItem("zemp-started"));
  await page.goto("about:blank");
  await page.goto("/");
  await expect(open).toBeEnabled({ timeout: 30_000 });
  const again = await record();
  expect(again).not.toBeNull();
  if (again !== null && again.sent < again.body / 2) {
    await expect(how).toHaveText("already in this browser");
  } else if (again !== null) {
    await expect(how).toHaveText(`${(again.body / 1_000_000).toFixed(1)} MB, once`);
  }
});

test("Help opens on Home, the search finds reg by R's lm, and a page of the app has its picture", async ({
  page,
}) => {
  // Release 0.2.3 (step 10): the Help place at the address, on the engine it carries.
  await page.goto("/");
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  reached(page, "Start open");
  await open.click();
  // Help opens with no project open, from the screen of projects (release 0.4.1, step 20b).
  await page
    .getByRole("navigation", { name: "Help and Settings" })
    .getByRole("link", { name: "Help", exact: true })
    .click();
  reached(page, "Help pressed");
  await expect(page.getByTestId("no-project-foot")).toContainText("No project open");
  // The front of Help, with the engine's counts, read from the engine at the address.
  const shown = page.getByTestId("help-page");
  await expect(shown.getByRole("heading", { level: 3 })).toHaveText("Help", { timeout: 30_000 });
  await expect(page.getByTestId("help-reference").getByRole("listitem")).toHaveText([
    "Functions 286, in 14 packages",
    "Messages 175 codes, each with its fix",
    "The language 18 pages",
    "Using Zemp Lite the places, step by step, in 23 pages",
  ]);
  // The search, by a name of R: `lm` finds `reg`, and its page opens.
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  await field.fill("lm");
  const first = page.getByRole("listbox", { name: "What was found" }).getByRole("option").first();
  await expect(first).toContainText("reg");
  await expect(first).toContainText("matched R lm()");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("reg");
  await expect(shown).toContainText("Linear regression by least squares");
  // A page of the app's own: its text and its picture are files of the address.
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByTestId("help-reference")
    .getByRole("button", { name: "Using Zemp Lite", exact: true })
    .click();
  await expect(page.getByTestId("help-title")).toHaveText("Using Zemp Lite");
  await shown.getByRole("button", { name: "Finding help" }).click();
  await expect(page.getByTestId("help-title")).toHaveText("Finding help");
  const picture = shown.getByRole("img").first();
  await expect(picture).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() => picture.evaluate((node) => (node as HTMLImageElement).naturalWidth), {
      timeout: 30_000,
    })
    .toBe(1200);
});

test("what is counted, and what is never collected, is said on a page of its own", async ({
  page,
}) => {
  await page.goto("/counted.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What is counted");
  await expect(page.getByText("No cookie", { exact: false }).first()).toBeVisible();
});

test("a statement run alone and a plot drawn afresh are timed at the address", async ({ page }) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  await open.click();
  await study(page);
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  // ⌘↵ on the last statement of the script: it runs with what it needs, from the top. Run
  // has unfolded every output, and the editor draws only the lines near its window: folded,
  // the whole script is drawn, and its last line is the script's last, which is held.
  await page.getByRole("button", { name: "Fold all", exact: true }).click();
  // (By the keyboard: the study's script is longer than the window, and the editor draws
  // only the lines near it, so the last line drawn is not the script's last.)
  await page.locator(".cm-content .cm-line").last().click();
  await page.keyboard.press("ControlOrMeta+End");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("48");
  // Timed in the page: from the key to the status saying "done" again after it changed, and
  // of that, how long before the status first changed (the run had not begun until then).
  const timed = page.evaluate(
    () =>
      new Promise<{ whole: number; before: number; busy: number[] }>((resolve) => {
        const status = document.querySelector('[role="status"]')!;
        let from = 0;
        let left = 0;
        // The stretches for which the page itself was busy and could answer no key (the
        // browser's long tasks, where it reports them: Chromium does, WebKit does not).
        const long: { start: number; end: number }[] = [];
        try {
          new PerformanceObserver((list) => {
            for (const one of list.getEntries()) {
              long.push({ start: one.startTime, end: one.startTime + one.duration });
            }
          }).observe({ type: "longtask", buffered: true });
        } catch {
          // No long tasks are reported here.
        }
        document.addEventListener("keydown", () => (from = performance.now()), {
          capture: true,
          once: true,
        });
        new MutationObserver(() => {
          const now = status.textContent ?? "";
          const at = performance.now();
          if (now !== "done") {
            if (left === 0) left = at;
          } else if (left !== 0) {
            resolve({
              whole: Math.round(at - from),
              before: Math.round(left - from),
              // Those that ran between the key and the start of the run.
              busy: long
                .filter((one) => one.end > from && one.start < left)
                .map((one) => Math.round(one.end - one.start)),
            });
          }
        }).observe(status, { childList: true, characterData: true, subtree: true });
      }),
  );
  await page.keyboard.press("ControlOrMeta+Enter");
  const statement = await timed;
  // Where the time before the run went, as the app noted it (release 0.3, step 3: on
  // GitHub's Chromium 3.4 s passed before the run began, which no other machine showed).
  const phases = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("measure")
        .filter((one) => one.name.startsWith("zemp one statement: "))
        .map((one) => `${one.name.slice(20)} ${Math.round(one.duration)} ms`)
        .join(", "),
    );
  const first = await phases();
  // And once more, to tell what is paid once from what is paid at every statement.
  await page.evaluate(() => performance.clearMeasures());
  const again = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const status = document.querySelector('[role="status"]')!;
        const from = performance.now();
        let left = false;
        new MutationObserver(() => {
          if ((status.textContent ?? "") !== "done") left = true;
          else if (left) resolve(Math.round(performance.now() - from));
        }).observe(status, { childList: true, characterData: true, subtree: true });
      }),
  );
  await page.keyboard.press("ControlOrMeta+Enter");
  const second = await again;
  const secondPhases = await phases();
  // That the runs were made (the third is the statement pressed again), and how long the
  // engine took over the last, as the run's own facts
  // say: the time from the key to "done" holds more than the run (the check before it, and
  // the page drawn after it), so both are reported.
  const facts = page.getByTestId("foot-run");
  await expect(facts).toHaveText(/^Run 3 at .* in [\d.,]+ m?s$/);
  const ran = (await facts.textContent()) ?? "";
  // A plot drawn afresh for a new place: the interface reports how long the run took.
  await page
    .getByRole("navigation", { name: "Places" })
    .getByRole("button", { name: "Plots", exact: true })
    .click();
  const drawn = page.getByTestId("draw-time");
  await expect(drawn).toHaveText(/drawn by a run of the script in \d/, { timeout: 30_000 });
  const redraw = (await drawn.textContent()) ?? "";
  for (const [type, description] of [
    [
      "one statement",
      `${statement.whole} ms for ⌘↵ on the last statement, from the key to done, ${statement.before} ms of it before the run began (${ran})`,
    ],
    [
      "one statement, by phase",
      `${first}; the page itself busy meanwhile for ${statement.busy.length === 0 ? "no stretch it reports" : `${statement.busy.join(" and ")} ms`}; pressed again, ${second} ms in all (${secondPhases})`,
    ],
    ["redraw", redraw],
  ] as const) {
    test.info().annotations.push({ type, description });
    console.log(`${type}: ${description}`);
  }
});

test("the first drawing of a run's figures is timed at the address", async ({ page }) => {
  // The engine does one thing at a time: a statement asked for while the figures of the run
  // before are being drawn waits its turn. So how long that first drawing takes, on a machine
  // that has drawn no figure yet, is what a ⌘↵ pressed just after Run may wait (the check
  // above has shown 2.5 to 3.2 s before its run began, at some deployments in Chromium).
  // The window is tall, so that the editor draws every line and each figure is asked for.
  await page.setViewportSize({ width: 1280, height: 3000 });
  await page.goto("/");
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  await open.click();
  await study(page);
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  // Timed in the page: from the status saying "done" to the first figure standing on it.
  const timed = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const status = document.querySelector('[role="status"]')!;
        let done = 0;
        const look = () => {
          if (done === 0 && status.textContent === "done") done = performance.now();
          if (done !== 0 && document.querySelector('[data-testid="figure"] img') !== null) {
            watch.disconnect();
            resolve(Math.round(performance.now() - done));
          }
        };
        const watch = new MutationObserver(look);
        watch.observe(document.body, { childList: true, characterData: true, subtree: true });
      }),
  );
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await expect(page.locator('[data-testid="figure"] img').first()).toBeVisible({
    timeout: 30_000,
  });
  const description = `the run's figures first drawn ${await timed} ms after done`;
  test.info().annotations.push({ type: "first drawing", description });
  console.log(`first drawing: ${description}`);
});

/**
 * The bytes of a file as this address sends it to a browser: asked for again, from here, with
 * the packings a browser takes, and counted as they arrive, still packed. For a file whose
 * answer gives no length, which is how a host answers a file of text it packs as it sends it
 * (the pictures of the notation, from release 0.4.1, step 16b): the keeper passes such an
 * answer on, and the browser then counts its body as nothing.
 */
function packedBytes(address: string): Promise<number> {
  const get = address.startsWith("https:") ? https.get : http.get;
  return new Promise((resolve, reject) => {
    get(address, { headers: { "accept-encoding": "gzip, deflate, br" } }, (answer) => {
      let bytes = 0;
      answer.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
      });
      answer.on("end", () => resolve(bytes));
      answer.on("error", reject);
    }).on("error", reject);
  });
}

test("Paper is opened for the first time at the address: Typst as it travels, the first paper, and a keystroke to its page", async ({
  page,
}) => {
  // Release 0.3, step 22. A visitor who has never opened Paper: the place fetches Typst, its
  // nine fonts and, from release 0.4.1, step 16b, the pictures of the notation (one file of
  // text, which the host packs as it sends it), and sets the paper of the example project
  // when it is opened from the place's list. Measured here: the
  // bytes that travelled, against the limit the module is built under (8,500 kB packed); the
  // time from the place being pressed to the first page drawn; and, the paper once set, the
  // time from a key to the page drawn anew (of which 200 ms is the pause the page waits for
  // the typing to rest, and the rest Typst's setting and the drawing).
  test.slow();
  const travelled: Record<string, number> = {};
  // Each file's bytes as the host sent them: the length its answer gives, or, where it gives
  // none, the body the browser counted. (The module is asked for a second time when it is
  // started, and that answer comes from the browser's own store: the larger figure is kept.)
  page.on("requestfinished", (request) => {
    const path = new URL(request.url()).pathname;
    if (!/zemp_paper_bg|\.otf$|\.ttf$|\/paper-math-[^/]+\.json$/.test(path)) return;
    void (async () => {
      const headers = await (await request.response())?.allHeaders();
      // An answer from what the keeper keeps did not travel: it bears the keeper's mark, and
      // its length is the file's unpacked. Where Typst was being fetched ahead as the place
      // was pressed (release 0.4, step 19), every file is asked for a second time and answered
      // so; counted, those answers failed this check on a local server (release 0.4, step 28).
      if (headers?.["x-zemp-sha256"] !== undefined) return;
      const length = Number(headers?.["content-length"]);
      const counted = Number.isFinite(length) ? length : (await request.sizes()).responseBodySize;
      const sent = counted > 0 ? counted : await packedBytes(request.url());
      travelled[path] = Math.max(travelled[path] ?? 0, sent);
    })().catch(() => {});
  });
  // The browser of this check says that its user is saving data. The app then fetches nothing
  // of Typst ahead (release 0.4, step 19), and the place fetches it when it is opened, so the
  // first opening is measured whole at every try. Until release 0.4.1, step 20c, the check
  // reached the place before the fetching ahead began, by its speed alone, and downloading
  // the study now leaves time for it to begin.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { saveData: true, type: "wifi" },
    });
  });
  await page.goto("/");
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  await open.click();
  await study(page);
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  // Nothing of Typst has been asked for until the place is opened.
  expect(Object.keys(travelled)).toEqual([]);
  const from = Date.now();
  await page
    .getByRole("navigation", { name: "Places" })
    .getByRole("button", { name: "Paper", exact: true })
    .click();
  // The place lists the project's paper, which a press opens.
  await page
    .getByRole("region", { name: "No paper is open" })
    .getByRole("button", { name: "paper/paper.typ" })
    .click();
  const foot = page.getByTestId("paper-typst");
  await expect(foot).toHaveText(/^Typst 0\.15\.1, set in [\d,]+ ms$/, { timeout: 120_000 });
  await expect(page.getByTestId("paper-page").first().locator("img")).toBeVisible();
  const first = Date.now() - from;
  const firstSet = ((await foot.textContent()) ?? "").replace(/^.*, /, "");
  // The paper is named in the first of the two menus over it, and the line at the window's
  // foot says, with its length, where its table and figures come from (release 0.4.1, step
  // 14; until then both stood in a row of the place).
  await expect(page.getByRole("button", { name: "Paper ▾", exact: true })).toHaveAttribute(
    "data-paper",
    "paper/paper.typ",
  );
  await expect(page.getByTestId("paper-length")).toHaveAttribute(
    "title",
    /\. Its table and figures from scripts\/1_the_flights\.zeff, scripts\/2_the_model\.zeff and scripts\/3_the_launch\.zeff$/,
  );
  // Set without a word from Typst: no error, no warning, and no file it lacks.
  await expect(page.getByRole("list", { name: "What Typst says of the paper" })).toHaveCount(0);
  await expect(page.getByTestId("paper-lacking")).toHaveCount(0);
  // The module, the nine fonts and the pictures of the notation: under the limit, all told.
  await expect.poll(() => Object.keys(travelled).length, { timeout: 30_000 }).toBe(11);
  const bytes = Object.values(travelled).reduce((sum, one) => sum + one, 0);
  expect(bytes).toBeGreaterThan(5_000_000);
  expect(bytes).toBeLessThan(8_500_000);
  // A keystroke: a letter at the end of the paper's first heading, on its first page, timed
  // in the page from the key to that page drawn anew.
  const source = page.getByRole("textbox", { name: "The paper's source" });
  await source.focus();
  await page.keyboard.press("ControlOrMeta+Home");
  const title = page.locator(".cm-activeLine");
  for (let line = 1; line < 40 && (await title.textContent()) !== TITLE; line += 1) {
    await page.keyboard.press("ArrowDown");
  }
  await expect(title).toHaveText(TITLE);
  await page.keyboard.press("End");
  // From the letter typed to another picture of the first page drawn by the browser.
  const keyed = (): Promise<number> =>
    page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const first = () =>
            document.querySelector<HTMLImageElement>('[data-testid="paper-page"] img');
          const was = first()?.src ?? "";
          const began = performance.now();
          const look = () => {
            const now = first();
            if (now !== null && now.src !== was && now.complete && now.naturalWidth > 0) {
              resolve(Math.round(performance.now() - began));
            } else {
              requestAnimationFrame(look);
            }
          };
          document.execCommand("insertText", false, "x");
          look();
        }),
    );
  const key = await keyed();
  await expect(foot).toHaveText(/set in [\d,]+ ms$/);
  const keySet = ((await foot.textContent()) ?? "").replace(/^.*, /, "");
  const again = await keyed();
  for (const [type, description] of [
    [
      "Typst as it travels",
      `${bytes} bytes from this address for the module, its nine fonts and the pictures of the notation (the limit: 8,500,000)`,
    ],
    [
      "first paper",
      `${first} ms from Paper being pressed to the first page of the study's paper drawn, Typst fetched on the way (${firstSet})`,
    ],
    [
      "a keystroke to its page",
      `${key} ms from the key to the page drawn anew, 200 ms of it the pause for the typing to rest (${keySet}); a second key, ${again} ms`,
    ],
  ] as const) {
    test.info().annotations.push({ type, description });
    console.log(`${type}: ${description}`);
  }
});

test("a project is exported at the address as a zip, and the zip opened there again", async ({
  page,
}) => {
  // A reader's way out of the browser, and back (open decision #208): what the hosted alpha
  // gives the computer is read here by the reader of this repository, and then opened at the
  // address as a new project that runs.
  await page.goto("/");
  const open = page.getByRole("button", { name: "Start", exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  await open.click();
  await study(page);
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("Project: export");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press("Enter"),
  ]);
  // (WebKit on Linux hands the name on with each space as an underscore, which is that
  // browser's doing: an underscore is read as the space it stands for.)
  expect(download.suggestedFilename().replace(/_/g, " ")).toBe(`${STUDY.title}.zip`);
  const path = await download.path();
  const zip = await readZip(new Uint8Array(readFileSync(path)), {
    whole: 50_000_000,
    entries: 1_000,
  });
  // Every file of the study as this repository keeps it, under the project's name, and none
  // besides: each to the byte, but for the manifest, which names the reader's project.
  const kept = new URL(`../../examples/studies/${STUDY.name}/`, import.meta.url);
  const under = (folder: string): string[] =>
    readdirSync(new URL(folder, kept), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? under(`${folder}${entry.name}/`) : [`${folder}${entry.name}`],
    );
  // With them the first page of its author's replication package, which is a file of the
  // project (release 0.5, step 41). The records of the author's runs lie in the engine's own
  // folder, which Export project leaves out.
  const FIRST_PAGE = "REPLICATION.md";
  const paths = zip.files.map((file) => file.path.replace(`${STUDY.title}/`, "")).sort();
  expect(paths).toEqual([...under("").filter(travels), FIRST_PAGE].sort());
  for (const file of zip.files) {
    const path = file.path.replace(`${STUDY.title}/`, "");
    if (path === "zeff.toml") {
      expect(Buffer.from(file.bytes).toString("utf8")).toContain(
        `name = ${JSON.stringify(STUDY.title)}`,
      );
    } else if (path === FIRST_PAGE) {
      expect(Buffer.from(file.bytes).toString("utf8")).toContain(
        `# Replication package of \`${STUDY.name}\``,
      );
    } else {
      expect(Buffer.from(file.bytes).equals(readFileSync(new URL(path, kept))), path).toBe(true);
    }
  }
  // Opened again from the start screen: a project of its own name, which runs.
  await page.getByRole("button", { name: "All projects" }).click();
  await page.getByLabel("A project's zip to open").setInputFiles(path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${STUDY.title} 2`);
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
});

test("with the network cut the address opens from what the browser keeps: the app is isolated, a project is made and runs, and Help is read", async ({
  page,
  context,
}) => {
  test.slow();
  // A first visit, with the network: the app starts, and the browser keeps the release
  // (release 0.4, step 18; open decision #247, K2). The keeper answers for the site with the
  // release the page is of, and nothing more of it is arriving. The engine's help pages and
  // its sample datasets come a moment after the start and are kept as they pass (release
  // 0.5, step 4): the script and the pages below want both, so they are waited for too.
  const from = Date.now();
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).click({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  const standing = () =>
    page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const mine =
        document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "";
      const arriving = (registration?.installing ?? registration?.waiting ?? null) !== null;
      const kept = (await caches.keys()).includes(`zemp-lite-kept-${mine}`);
      // (A store is opened only where the browser holds it: opened under a name it does not
      // hold, the browser would make one.)
      const two = !kept
        ? 0
        : (await (await caches.open(`zemp-lite-kept-${mine}`)).keys()).filter((request) =>
            /^\/assets\/zeff-(help|data)-[^/]+\.(txt|bin)$/.test(new URL(request.url).pathname),
          ).length;
      return `${registration?.active?.state ?? "no keeper"}, ${arriving ? "arriving" : "at rest"}, ${
        navigator.serviceWorker.controller === null ? "not answered by it" : "answered by it"
      }, ${kept && mine !== "" ? "this release kept" : "this release not kept"}, ${two} of the engine's two files kept`;
    });
  await expect
    .poll(standing, { timeout: 90_000 })
    .toBe(
      "activated, at rest, answered by it, this release kept, 2 of the engine's two files kept",
    );
  const kept = Date.now() - from;
  test.info().annotations.push({
    type: "kept",
    description: `${kept} ms from the first request to the release kept in the browser`,
  });
  console.log(`kept for a visit with no network: ${kept} ms after the first request`);
  // The network is cut, and the address visited again.
  await context.setOffline(true);
  await page.goto("/");
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  // A new project needs no network. (An example project downloaded before the cut is kept
  // where the browser keeps projects, which the browser of these checks does not always do.)
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("The name of the new project").fill("With no network");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("status")).toHaveText(READY, { timeout: 30_000 });
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("let d = dataset(wages)\nd.variables()\n");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await expect(page.locator(".cm-zemp-output").first()).toBeVisible();
  // Help: a function's page, from the engine, and a page of the app with its picture.
  await page
    .getByRole("navigation", { name: "Places" })
    .getByRole("button", { name: "Help" })
    .click();
  await page.getByTestId("help-start").getByRole("button", { name: "Getting started" }).click();
  await expect(page.getByTestId("help-title")).toHaveText("Getting started");
  const picture = page.getByTestId("help-page").getByRole("img");
  await picture.scrollIntoViewIfNeeded();
  await expect
    .poll(() => picture.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBe(1200);
  await page.getByRole("combobox", { name: /^Search Help/ }).pressSequentially("lm");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("reg");
  // What is counted, a page of its own, opens too.
  await page.goto("/counted.html");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("counted");
});
