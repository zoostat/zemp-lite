// What the browser tests share.
//
// One fault of a test browser is worked round here. On macOS, the headless WebKit that
// Playwright ships can deliver the mouse to the wrong place on the page (seen on an empty
// page, with this project's code nowhere in it: a click at 120, 110 arrives far outside the
// window). A test would then fail for a reason that is not the interface's. So each worker
// first tries the mouse on an empty page. Where it lands, tests use it; where it does not,
// `press` sends the click to the element itself, and a test that needs a real drag is
// skipped. On GitHub the mouse must work: there the fallback is refused, so that the tests
// of record are always made with the real mouse.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { writeZip } from "../../src/project/zip";

/** Empty this origin's private file system and its kept settings, from a page with nothing on it. */
async function empty(page: Page): Promise<void> {
  await page.route("**/empty-the-storage", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>empty</title>" }),
  );
  await page.goto("/empty-the-storage");
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const names: string[] = [];
    for await (const name of root.keys()) names.push(name);
    for (const name of names) await root.removeEntry(name, { recursive: true });
    localStorage.clear();
    // And what the browser keeps of the app itself (release 0.4, step 18): a profile on disk
    // would otherwise open the next test on the build an earlier run had kept.
    for (const keeper of (await navigator.serviceWorker?.getRegistrations()) ?? []) {
      await keeper.unregister();
    }
    for (const name of await caches.keys()) await caches.delete(name);
  });
  await page.unroute("**/empty-the-storage");
}

/**
 * What a returning visitor's browser holds: the note that the Start screen of a first visit
 * was opened for this build's engine (`App.svelte`), by the version and the digest of the
 * engine's file the build was made from.
 */
const engineFile = new URL("../../worker/pkg/web/zemp_worker_bg.wasm", import.meta.url);
const VERSION = (
  JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;
const STARTED = `${VERSION} ${
  existsSync(engineFile) ? createHash("sha256").update(readFileSync(engineFile)).digest("hex") : ""
}`;

interface Shared {
  /** Whether a click of the mouse lands where it is aimed, in this browser on this machine. */
  mouseWorks: boolean;
}

interface Each {
  /** Whether the test needs a browser profile that keeps a page's private file system. */
  keptProfile: boolean;
  /**
   * Whether the browser is a first visitor's, which opens on the Start screen; every other
   * test's browser has opened it before, and opens on the welcome screen.
   */
  firstVisit: boolean;
  /**
   * Whether the tests' own project is brought with the sample paper's files in it
   * (`ownProject`); every other test's project has no paper, so that Paper opens with none.
   * (Until release 0.4.1, step 20c, the app gave the sample to the Scratch project.)
   */
  samplePaper: boolean;
  /**
   * Whether the browser says that its user is saving data (`navigator.connection.saveData`):
   * the Paper module is then not fetched ahead, and is fetched when a paper is first opened, as
   * before release 0.4, step 19.
   */
  saveData: boolean;
  /**
   * Whether the reader has switched the **Outline** buttons on in Settings → Bars. They are
   * off in Script's bar and in Paper's as Zemp Lite starts (release 0.4.1, step 15; open
   * decision #403, point 8), and every test runs so but those of the button itself and of
   * what is done by pressing it, which ask for this. What is kept is what the switches keep.
   */
  outlineButtons: boolean;
  /** Press a button or a control: with the mouse where it works, by its click event where not. */
  press: (target: Locator) => Promise<void>;
}

/**
 * The browsers of the tests that ask for `samplePaper`: there the tests' own project is
 * brought with the sample paper's files in it (`ownProject`).
 */
const withPaper = new WeakSet<BrowserContext>();

export const test = base.extend<Each, Shared>({
  keptProfile: [false, { option: true }],
  firstVisit: [false, { option: true }],
  samplePaper: [false, { option: true }],
  saveData: [false, { option: true }],
  outlineButtons: [false, { option: true }],
  // WebKit gives a page no private file system in the short-lived profile a test normally
  // gets, which behaves as a private window does: there the interface keeps projects for the
  // life of the tab, and most tests run so. A test of projects that are kept asks for
  // `keptProfile`, and in WebKit gets a profile on disk, as a person's browser has. WebKit's
  // test browser keeps the private file system of every such profile in one place on the
  // machine, shared by all of them and by later runs, so those tests are in one file, run one
  // after another, and the storage is emptied before and after each (`kept.spec.ts`).
  context: async (
    {
      browser,
      browserName,
      playwright,
      contextOptions,
      baseURL,
      keptProfile,
      firstVisit,
      samplePaper,
      saveData,
      outlineButtons,
    },
    use,
    testInfo,
  ) => {
    // A returning visitor: the note is put back before every page of the context, the
    // storage being emptied between tests of kept profiles.
    const returning = async (context: BrowserContext) => {
      if (samplePaper) withPaper.add(context);
      if (!firstVisit) {
        await context.addInitScript((started: string) => {
          try {
            if (location.pathname !== "/empty-the-storage") {
              localStorage.setItem("zemp-started", started);
            }
          } catch {
            // A page that is given no storage opens on the Start screen.
          }
        }, STARTED);
      }
      // A reader who has switched the Outline buttons on, where nothing else is kept of
      // the bars: a choice the test makes in Settings → Bars afterwards is left as made.
      if (outlineButtons) {
        await context.addInitScript(() => {
          try {
            if (
              location.pathname !== "/empty-the-storage" &&
              localStorage.getItem("zemp-bars") === null
            ) {
              localStorage.setItem(
                "zemp-bars",
                '{"script":{"outline":true},"paper":{"outline":true}}',
              );
            }
          } catch {
            // A page that is given no storage has the bars as Zemp Lite starts.
          }
        });
      }
      // A slow line for the engine's help pages and its sample datasets, which come after the
      // start (release 0.5, step 4), where a run of the tests asks for one: `ZEMP_SLOW_FILES`,
      // in milliseconds. It is how a test that reads a help page before the page is whole is
      // found on a fast machine: run so, such a test fails every time, not once in many runs
      // on a slower one. No run of the routine sets it.
      const slow = Number(process.env["ZEMP_SLOW_FILES"] ?? 0);
      if (slow > 0) {
        await context.route(/\/assets\/zeff-(help|data)-[^/]+\.(txt|bin)$/, async (route) => {
          await new Promise((done) => setTimeout(done, slow));
          await route.continue();
        });
      }
      // A browser saving data, as a person may set theirs.
      if (saveData) {
        await context.addInitScript(() => {
          Object.defineProperty(navigator, "connection", {
            configurable: true,
            value: { saveData: true, type: "wifi" },
          });
        });
      }
    };
    if (browserName !== "webkit" || !keptProfile) {
      const context = await browser.newContext({ ...contextOptions, baseURL });
      await returning(context);
      await use(context);
      await context.close();
      return;
    }
    const context = await playwright.webkit.launchPersistentContext(
      testInfo.outputPath("webkit-profile"),
      { ...contextOptions, baseURL },
    );
    await returning(context);
    const page = context.pages()[0] ?? (await context.newPage());
    await empty(page);
    await use(context);
    await empty(page);
    await context.close();
  },
  page: async ({ context }, use) => {
    const page = context.pages()[0] ?? (await context.newPage());
    // A file chooser is heard from the page's start. The browser is told to give its choosers
    // to the test when the first listener is set, and is not waited for: a test that set one
    // as it pressed Return lost the chooser on GitHub's machine, where the press came first
    // (release 0.5, step 31, `package.spec.ts`).
    page.on("filechooser", () => {});
    // The WebKit of GitHub's Linux machines at times never ends the load of a page it has
    // only just been given (seen at 0.1, at 0.2 and twice in one run at 0.2.1; never on a
    // Mac, never in Chromium): the test then waits out its thirty seconds on a page that is
    // not coming. So a load that has not ended in twelve seconds is asked for once more. Only
    // the load is tried again, never the test: whatever the page does after it has loaded is
    // held as before.
    const load = page.goto.bind(page);
    page.goto = async (url, options) => {
      try {
        return await load(url, { timeout: 12_000, ...options });
      } catch (error) {
        if (!/Timeout .* exceeded/.test(String(error))) throw error;
        return load(url, options);
      }
    };
    await use(page);
  },
  mouseWorks: [
    async ({ browser }, use) => {
      const page = await browser.newPage();
      await page.setContent("<button style='margin: 100px'>x</button>");
      await page.evaluate(() => {
        const state = window as unknown as { hit: string };
        state.hit = "";
        document.addEventListener(
          "mousedown",
          (event) => (state.hit = (event.target as Element).tagName),
          true,
        );
      });
      const box = await page.locator("button").boundingBox();
      if (box === null) throw new Error("the probe's button has no place on the page");
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const works =
        (await page.evaluate(() => (window as unknown as { hit: string }).hit)) === "BUTTON";
      await page.close();
      if (!works && process.env["CI"]) {
        throw new Error("the mouse does not land where it is aimed, and on CI it must");
      }
      await use(works);
    },
    { scope: "worker" },
  ],
  press: async ({ mouseWorks }, use) => {
    await use(async (target) => {
      if (mouseWorks) {
        await target.click();
      } else {
        await expect(target).toBeEnabled();
        await target.dispatchEvent("click");
      }
    });
  },
});

export { expect };

/**
 * The answer of **Verify** on a package's first page, as the command line prints it: the
 * verdict, then each line under its word (release 0.5, step 31).
 */
export async function verdictAsPrinted(shown: Locator): Promise<string> {
  const answer = shown.getByTestId("verdict");
  await expect(answer).toBeVisible({ timeout: 150_000 });
  return answer.evaluate((shown) => {
    // What the page sets as code is what the engine wrote between backticks.
    const node = shown.cloneNode(true) as Element;
    for (const code of node.querySelectorAll("code")) code.textContent = `\`${code.textContent}\``;
    const words = (one: Element | null) => (one?.textContent ?? "").replace(/\s+/g, " ").trim();
    const lines = [words(node.querySelector("[data-testid=verdict-words]"))];
    for (const entry of node.querySelectorAll(".lines > li")) {
      const word = words(entry.querySelector(".word"));
      lines.push(`  ${word.padEnd(9)}${words(entry.querySelector(".said"))}`);
      for (const under of entry.querySelectorAll(".under > li")) lines.push(`    ${words(under)}`);
    }
    return `${lines.join("\n")}\n`;
  });
}

/** The pointer is moved to the middle of a thing and lies still there: its place, for `toldOf`. */
export async function restOn(page: Page, target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox();
  if (box === null) throw new Error("nothing is drawn there");
  const [x, y] = [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)];
  await page.mouse.move(x - 4, y);
  await page.mouse.move(x, y);
  return { x, y };
}

/**
 * A browser tells a thing that comes to lie under a pointer at rest that the pointer came. It
 * does so in its own time, and not always, so the time is given and the word is then given for
 * certain, at the place the pointer already has (release 0.5, step 40).
 */
export async function toldOf(target: Locator, at: { x: number; y: number }): Promise<void> {
  await target.page().waitForTimeout(400);
  await target.evaluate((one, place) => {
    one.dispatchEvent(new PointerEvent("pointerenter", { clientX: place.x, clientY: place.y }));
  }, at);
}

/**
 * Data's row has come to rest. The row first names the frame alone, and gains the frame's
 * size (`18,412 rows × 11 variables`) when its first rows arrive, which moves every word
 * after it. A press aimed at one of those words between the two is lost now and then in
 * WebKit under the whole suite's load (3 and 13 December 2026; on GitHub's machine at release
 * 0.4.1, step 3, in `data.spec.ts`). So a test waits for the size before it presses.
 */
export async function frameShown(page: Page): Promise<void> {
  await expect(page.getByTestId("frame-line")).toBeVisible();
  await expect(page.getByTestId("data-foot")).toContainText(" rows");
}

/**
 * Count the runs asked of the engine from here on, by the messages to its worker: every run,
 * whether a reader began it or the interface made it for itself. To be called before the page
 * is loaded; gives what reads the count.
 */
export async function countRuns(page: Page): Promise<() => Promise<number>> {
  const asked = await countAsked(page);
  return () => asked("run");
}

/**
 * Count the messages sent to the engine's worker from here on, by their type (`run`, a run of
 * the reader's; `example`, an example of Help). To be called before the page is loaded; gives
 * what reads the count of a type.
 */
export async function countAsked(page: Page): Promise<(type: string) => Promise<number>> {
  await page.addInitScript(() => {
    const counted = window as unknown as { zempAsked: Record<string, number> };
    counted.zempAsked = {};
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...given: unknown[]) {
      const type = (given[0] as { type?: string } | null)?.type;
      if (type !== undefined) counted.zempAsked[type] = (counted.zempAsked[type] ?? 0) + 1;
      return (post as (...all: unknown[]) => void).apply(this, given);
    } as typeof Worker.prototype.postMessage;
  });
  return (type) =>
    page.evaluate(
      (of) => (window as unknown as { zempAsked: Record<string, number> }).zempAsked[of] ?? 0,
      type,
    );
}

/** The editor of the script shown. */
export const editor = (page: Page) =>
  page.getByRole("textbox", { name: "The script", exact: true });

/**
 * Put the cursor at the start of a line of the script (counted from 1), however the lines
 * before it wrap: an arrow key moves by the rows drawn, not by the lines of the script. The
 * editor takes the selection from the page a moment after it is set there, and once, in WebKit
 * on a slow machine, did not take it: it is set again until the editor holds it, from nothing
 * each time.
 */
export async function cursorTo(page: Page, line: number): Promise<void> {
  await expect(async () => {
    await editor(page).focus();
    await editor(page).evaluate((content, at) => {
      const row = content.querySelectorAll(":scope > .cm-line")[at - 1];
      if (row === undefined) throw new Error(`the script shows no line ${at}`);
      // Taken away first, so that each try is a change the editor hears: once it had missed
      // one, a selection set again where it already stood told it nothing (seen at step 13).
      getSelection()!.removeAllRanges();
      getSelection()!.collapse(row, 0);
    }, line);
    await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText(String(line), {
      timeout: 1_000,
    });
  }).toPass({ timeout: 15_000 });
}

/**
 * Give the window the width at which the script's place is `columns` characters wide, which
 * is the width the engine prints at there. A character of the print's font is not as wide in
 * every browser and on every machine (a pixel's fraction decides it), so the width is found
 * by measuring: the place's width and a character's, as the page itself measures them.
 */
export async function placeOf(page: Page, columns: number): Promise<void> {
  const sheet = page.locator(".sheet");
  for (let tries = 0; tries < 10; tries += 1) {
    const now = Number(await sheet.getAttribute("data-width"));
    if (now === columns) return;
    const delta = await sheet.evaluate((at, wanted) => {
      const content = at.querySelector<HTMLElement>(".cm-content")!;
      const char = at.querySelector(".probe")!.getBoundingClientRect().width / 100;
      // The place's width in characters is the whole of (its pixels less 50) over a character.
      return Math.round(50 + (wanted + 0.5) * char - content.clientWidth);
    }, columns);
    const size = page.viewportSize()!;
    await page.setViewportSize({
      width: size.width + (delta === 0 ? 1 : delta),
      height: size.height,
    });
    // The place is measured again as the window settles.
    await page.waitForTimeout(150);
  }
  await expect(sheet).toHaveAttribute("data-width", String(columns));
}

/**
 * Give the window the height at which the whole script is on the page with its outputs. The
 * editor draws the lines near the window and reckons the height of the rest, so a test that
 * reads every output of a long script first makes the window as tall as the page, and again
 * as the outputs then drawn are measured, until nothing is left to scroll to and the editor
 * has drawn every line: where it has not, it holds a gap in the lines' place, and a window
 * just made taller holds one until the editor has measured again, however long that takes.
 */
export async function wholeScript(page: Page): Promise<void> {
  const pane = page.getByRole("region", { name: "Script with its notes and output" });
  let held = 0;
  for (let tries = 0; tries < 60 && held < 2; tries += 1) {
    const { over, gaps } = await pane.evaluate((node) => ({
      over: node.scrollHeight - node.clientHeight,
      gaps: node.querySelectorAll(".cm-content .cm-gap").length,
    }));
    if (over > 0) {
      held = 0;
      const size = page.viewportSize()!;
      await page.setViewportSize({ width: size.width, height: size.height + over + 200 });
    } else if (gaps > 0) {
      held = 0;
    } else {
      held += 1;
    }
    // The page is measured again as the window settles.
    await page.waitForTimeout(150);
  }
  expect(held, "the window holds the whole script, every line drawn").toBe(2);
}

/** The text the editor holds. (The editor draws the lines near the window; these scripts are short.) */
export async function scriptText(page: Page): Promise<string> {
  // Each line's code, without the margin's note that stands in it. The function runs in the
  // page, so it holds nothing from outside itself.
  const lines = await editor(page)
    .locator(".cm-line")
    .evaluateAll((all) =>
      all.map((line) => {
        const copy = line.cloneNode(true) as Element;
        // The link of an error or a warning on the line stands there too.
        for (const note of copy.querySelectorAll(
          '[data-testid="note"], [data-testid="note-go"], .cm-zemp-error-link',
        ))
          note.remove();
        return copy.textContent ?? "";
      }),
    );
  return lines.join("\n");
}

/** The console closed: its part of the foot, one line that opens its pane. */
export const consoleClosed = (page: Page) => page.getByTestId("foot-console");

/**
 * The console's line, with its pane opened first where it is closed (release 0.5, step 32).
 * It is an editor of lines, so what it holds is read with `consoleText`.
 */
export async function toConsole(page: Page): Promise<Locator> {
  if ((await page.getByTestId("console").count()) === 0) await consoleClosed(page).click();
  const line = page.getByRole("textbox", { name: /^Console: a statement/ });
  await expect(line).toBeVisible();
  return line;
}

/** The statements asked in the console, each with its answer. */
export const consoleEntries = (page: Page) =>
  page.getByRole("log", { name: "Console output" }).getByTestId("entry");

/** What stands on the console's line, without the words it shows while it is empty. */
export const consoleText = (page: Page): Promise<string> =>
  page
    .getByRole("textbox", { name: /^Console: a statement/ })
    .locator(".cm-line")
    .evaluateAll((all) =>
      all
        .map((line) => {
          const copy = line.cloneNode(true) as Element;
          for (const words of copy.querySelectorAll(".cm-placeholder")) words.remove();
          return copy.textContent ?? "";
        })
        .join("\n"),
    );

/** Replace all the editor holds by `text`, as typing it would. */
export async function write(page: Page, text: string): Promise<void> {
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  // Inserting no text does not always take the selection away: an empty script is deleted.
  if (text === "") await page.keyboard.press("Backspace");
  else await page.keyboard.insertText(text);
}

/**
 * The example the browser tests are written on: the Scratch project's example of release
 * 0.1, kept in `tests/scripts/example/` with what `zeff run` prints for it. The tests' own
 * project holds other scripts (`tests/sandbox/`), with tests of their own.
 */
export const EXAMPLE = readFileSync(
  new URL("../scripts/example/scripts/main.zeff", import.meta.url),
  "utf8",
);

/** Put the tests' example in the script shown, in place of what it holds, and wait until it is kept. */
export async function useExample(page: Page): Promise<void> {
  await write(page, EXAMPLE);
  await expect.poll(() => scriptText(page)).toBe(EXAMPLE);
  // The cursor back at the start and the editor left, as a script just opened is.
  await page.keyboard.press("ControlOrMeta+Home");
  await editor(page).blur();
  await expect(page.getByText("saving")).toHaveCount(0);
}

/**
 * What the page shows as printed, the statements' output one after another: the outputs
 * unfolded under their statements, which are those the editor has drawn.
 */
export async function printed(page: Page): Promise<string> {
  return (await page.getByTestId("printed").allTextContents()).join("");
}

/**
 * What the page shows as said, each card written back as the engine writes a message:
 * its kind, its code and its sentence, then the line it speaks of or, for an error, the
 * excerpt of the script, then its advice.
 */
export async function saidAsWritten(page: Page): Promise<string> {
  return page.getByTestId("block").evaluateAll((blocks) =>
    blocks
      .flatMap((block) =>
        [...block.querySelectorAll('[data-testid="said"]')].map((card) => {
          const kind = card.querySelector(".kind")?.textContent ?? "";
          const code = card.querySelector(".code")?.textContent;
          const sentence = card.querySelector(".sentence")?.textContent ?? "";
          const detail = card.querySelector(".detail")?.textContent ?? "";
          // The engine sets its advice under the rule of the excerpt, which stands further in
          // where the line's number has more digits.
          const rule = /^( +)\|$/m.exec(detail)?.[1] ?? "  ";
          const help = [...card.querySelectorAll(".help")].map(
            (one) => `${rule}= help: ${one.textContent}\n`,
          );
          const line = detail === "" ? ` (line ${block.getAttribute("data-line")})` : "";
          return (
            `${kind}${code ? `[${code}]` : ""}: ${sentence}${line}\n` +
            (detail === "" ? "" : `${detail}\n`) +
            help.join("")
          );
        }),
      )
      .join(""),
  );
}

/** One record of what the engine wrote: an error, a warning or a note, with what follows it. */
const RECORD = /^(?=(?:error|warning|note)(?:\[\w+\])?: )/m;

/**
 * The line a record the engine wrote is shown on, or `null` where it stays in its block: an
 * error at a place it names (of the check, or the one that stopped a run), and a run's warning
 * at the line it names (open decision #377, rules 1 and 4; release 0.4, steps 12 and 13).
 */
function lineOfRecord(one: string): number | null {
  const place = /^\s*--> .*:(\d+):\d+$/m.exec(one);
  if (one.startsWith("error")) return place === null ? null : Number(place[1]);
  if (!one.startsWith("warning")) return null;
  if (place !== null) return Number(place[1]);
  const named = /\(line (\d+)\)$/m.exec(one.split("\n")[0] ?? "");
  return named === null ? null : Number(named[1]);
}

/**
 * What the engine wrote (`zeff check`, `zeff run`), less what the page shows on the lines: the
 * part the blocks under the statements still say, as `saidAsWritten` reads it.
 */
export function offLinesPart(written: string): string {
  return written
    .split(RECORD)
    .filter((one) => lineOfRecord(one) === null)
    .join("");
}

/**
 * What the engine wrote of the errors and warnings (`zeff check`, `zeff run`), as the page
 * shows them on the lines (open decision #377, rules 2 and 4): for each line, its number and
 * what the engine's carets stand under; then each error's kind, code and sentence, what the
 * engine writes at the place, and its advice; then each warning's, which has no carets. The
 * copy of the line and its marks are not shown, so they are read here only for the place.
 */
export function asOnLines(written: string): string {
  const lines = new Map<number, { under: string[]; errors: string[]; warnings: string[] }>();
  for (const one of written.split(RECORD)) {
    const line = lineOfRecord(one);
    const head = /^(error|warning)(\[\w+\])?: (.*)$/m.exec(one);
    if (line === null || head === null) continue;
    const rows = one.split("\n");
    const excerpt = rows.findIndex((row) => /^\s*\d+ \|/.exec(row) !== null);
    const code = excerpt < 0 ? "" : (rows[excerpt] ?? "").replace(/^\s*\d+ \| ?/, "");
    const marks = excerpt < 0 ? null : /^\s*\| ?( *)(\^+)(?: (.*))?$/.exec(rows[excerpt + 1] ?? "");
    const label = marks?.[3] ?? "";
    const under =
      marks === null
        ? ""
        : [...code].slice(marks[1]!.length, marks[1]!.length + marks[2]!.length).join("");
    const help = rows.flatMap((row) => {
      const advice = /^\s*= help: (.*)$/.exec(row);
      return advice === null ? [] : [`  = help: ${advice[1]}\n`];
    });
    const sentence = head[3]!.replace(/ \(line \d+\)$/, "");
    const held = lines.get(line) ?? { under: [], errors: [], warnings: [] };
    // A warning is never underlined: the engine gives its line alone.
    if (head[1] === "error") held.under.push(under);
    (head[1] === "error" ? held.errors : held.warnings).push(
      `${head[1]}${head[2] ?? ""}: ${sentence}${label === "" ? "" : `: ${label}`}\n${help.join("")}`,
    );
    lines.set(line, held);
  }
  return [...lines.entries()]
    .sort(([a], [b]) => a - b)
    .map(
      ([line, held]) =>
        `line ${line} [${held.under.join("")}]\n${[...held.errors, ...held.warnings].join("")}`,
    )
    .join("");
}

/**
 * What the page shows of the errors and warnings on its lines, written as `asOnLines` writes
 * what the engine wrote: every one still folded is opened by its **Show error** or **Show
 * warning** first.
 */
export async function errorsOnLines(
  page: Page,
  press: (target: Locator) => Promise<void>,
): Promise<string> {
  const folded = page.locator(
    '[data-testid="show-error"][aria-expanded="false"], [data-testid="show-warning"][aria-expanded="false"]',
  );
  for (let left = await folded.count(); left > 0; left -= 1) await press(folded.first());
  await expect(folded).toHaveCount(0);
  return page
    .locator('[data-testid="error-block"], [data-testid="warning-block"]')
    .evaluateAll((blocks) =>
      blocks
        .map((block) => {
          // The engine's words, its code between backticks again.
          const written = (part: Element) =>
            [...part.childNodes]
              .map((node) =>
                node instanceof Element && node.classList.contains("cm-zemp-error-code")
                  ? `\`${node.textContent}\``
                  : node instanceof Element && node.tagName === "B"
                    ? `${node.textContent}:`
                    : (node.textContent ?? ""),
              )
              .join("");
          let line = block.parentElement?.previousElementSibling ?? null;
          while (line !== null && !line.classList.contains("cm-line")) {
            line = line.previousElementSibling;
          }
          const under = [...(line?.querySelectorAll(".cm-zemp-error-span") ?? [])]
            // A mark is drawn in pieces where the code's colours change: the outermost only.
            .filter((span) => span.parentElement?.closest(".cm-zemp-error-span") == null)
            .map((span) => span.textContent)
            .join("");
          const said = [...block.querySelectorAll(".cm-zemp-error-one")].map((one) => {
            const message = one.querySelector('[data-testid="error-message"]');
            const help = [...one.querySelectorAll('[data-testid="error-help"]')].map(
              (advice) => `  = ${written(advice)}\n`,
            );
            return `${message === null ? "" : written(message)}\n${help.join("")}`;
          });
          return `line ${block.getAttribute("data-line")} [${under}]\n${said.join("")}`;
        })
        .join(""),
    );
}

/**
 * All that the page shows of what the engine wrote: what the blocks under the statements say,
 * then, after a rule, the errors and warnings on the lines, each opened. Beside `onPage`.
 */
export async function saidOnPage(
  page: Page,
  press: (target: Locator) => Promise<void>,
): Promise<string> {
  return `${await saidAsWritten(page)}----\n${await errorsOnLines(page, press)}`;
}

/** What the engine wrote, as `saidOnPage` reads the page that shows it. */
export function onPage(written: string): string {
  return `${offLinesPart(written)}----\n${asOnLines(written)}`;
}

/**
 * What the blocks of a run show, as text, in the order they stand in: what each printed, the
 * figure it carries, by its name, and what the engine said of it. The times are left out,
 * which differ from run to run.
 */
export async function blocksAsText(page: Page): Promise<string[]> {
  return page.getByTestId("block").evaluateAll((blocks) =>
    blocks.map((block) => {
      const lines: string[] = [];
      const printed = block.querySelector('[data-testid="printed"]')?.textContent ?? "";
      if (printed !== "") lines.push(printed.replace(/\n+$/, ""));
      const figure = block.querySelector('[data-testid="figure"] img')?.getAttribute("alt");
      if (figure) lines.push(`[${figure}]`);
      for (const card of block.querySelectorAll('[data-testid="said"]')) {
        const part = (name: string) => card.querySelector(name)?.textContent?.trim() ?? "";
        lines.push([part(".kind"), part(".code"), part(".sentence")].filter(Boolean).join(" "));
        const detail = card.querySelector(".detail")?.textContent ?? "";
        if (detail !== "") lines.push(detail);
        for (const help of card.querySelectorAll(".help")) lines.push(`help: ${help.textContent}`);
      }
      return lines.join("\n");
    }),
  );
}

/**
 * Scroll a pane as a reader's wheel does: the sign of the wheel, which tells the page that
 * its reader has moved, and then the move. (The mouse itself cannot be used in every
 * browser these tests run in.)
 */
export async function wheelTo(pane: Locator, top: number): Promise<void> {
  await pane.evaluate((node, to) => {
    node.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: to - node.scrollTop }));
    node.scrollTop = to;
  }, top);
}

/** The smallest size, in pixels, at which any text of the page is set. */
export async function smallestText(page: Page): Promise<number> {
  return page.evaluate(() => {
    let least = Infinity;
    for (const node of document.querySelectorAll("body *")) {
      if (node.textContent?.trim() && node.children.length === 0) {
        least = Math.min(least, parseFloat(getComputedStyle(node).fontSize));
      }
    }
    return least;
  });
}

/**
 * The texts shown inside an element that stand at less than 4.5 to 1 against what is painted
 * behind them, each with its ratio (WCAG's measure, as `tokens.test` takes it of the tokens):
 * here it is taken of the page as painted, so a colour set on the wrong ground is found.
 */
export async function faintText(within: Locator): Promise<string[]> {
  return within.evaluate((root) => {
    type Colour = { r: number; g: number; b: number; a: number };
    const colourOf = (text: string): Colour => {
      const parts = (text.match(/[\d.]+/g) ?? []).map(Number);
      // A colour mixed from two is given as `color(srgb r g b / a)`, its parts from 0 to 1.
      const scale = text.startsWith("color(srgb") ? 255 : 1;
      return {
        r: (parts[0] ?? 0) * scale,
        g: (parts[1] ?? 0) * scale,
        b: (parts[2] ?? 0) * scale,
        a: parts[3] ?? 1,
      };
    };
    const over = (top: Colour, under: Colour): Colour => ({
      r: top.r * top.a + under.r * (1 - top.a),
      g: top.g * top.a + under.g * (1 - top.a),
      b: top.b * top.a + under.b * (1 - top.a),
      a: 1,
    });
    const light = ({ r, g, b }: Colour): number => {
      const part = (value: number) => {
        const unit = value / 255;
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * part(r) + 0.7152 * part(g) + 0.0722 * part(b);
    };
    /** What is painted behind an element: its grounds and its ancestors', the lowest first. */
    const groundOf = (element: Element): Colour => {
      const layers: Colour[] = [];
      for (let at: Element | null = element; at !== null; at = at.parentElement) {
        const ground = colourOf(getComputedStyle(at).backgroundColor);
        if (ground.a > 0) layers.push(ground);
        if (ground.a === 1) break;
      }
      return layers.reduceRight((under, top) => over(top, under), { r: 255, g: 255, b: 255, a: 1 });
    };
    const faint: string[] = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const words = walk.currentNode.textContent?.trim() ?? "";
      const element = walk.currentNode.parentElement;
      if (words === "" || element === null) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || element.getClientRects().length === 0) continue;
      const ground = groundOf(element);
      let ink = colourOf(style.color);
      // What is set partly clear, in itself or in what holds it, is fainter by as much.
      for (let at: Element | null = element; at !== null; at = at.parentElement) {
        ink = { ...ink, a: ink.a * parseFloat(getComputedStyle(at).opacity) };
      }
      // What is wholly clear is not drawn at all (a control shown only when its row is pointed
      // at or it holds the focus): there is nothing there to be faint.
      if (ink.a === 0) continue;
      const [inked, bare] = [light(over(ink, ground)), light(ground)];
      const ratio = (Math.max(inked, bare) + 0.05) / (Math.min(inked, bare) + 0.05);
      if (ratio < 4.5) faint.push(`${words.slice(0, 40)}: ${ratio.toFixed(2)}`);
    }
    return faint;
  });
}

/**
 * What of the screen is not whole, each fault in a sentence, and none where it is whole
 * (release 0.3.1, step 3; open decision #243: every screen at 1,024 by 768 with nothing hidden,
 * cut or overlapping). The page is no wider than the window; every control that is drawn is
 * inside the window and inside whatever holds it, unless what holds it scrolls; and none lies
 * under another, unless under a window, a menu or a list opened over the screen.
 */
export async function notWhole(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const faults: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) {
      faults.push(`the page is ${root.scrollWidth - root.clientWidth} px wider than the window`);
    }
    const named = (control: Element): string => {
      const said = (control.getAttribute("aria-label") ?? control.textContent ?? "")
        .replace(/\s+/g, " ")
        .trim();
      return `"${said.slice(0, 40) || control.tagName.toLowerCase()}"`;
    };
    const over =
      'dialog, [role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"], .cm-tooltip';
    const controls = document.querySelectorAll(
      'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="tab"]',
    );
    for (const control of controls) {
      const box = control.getBoundingClientRect();
      const style = getComputedStyle(control);
      if (box.width === 0 || box.height === 0) continue;
      if (style.visibility === "hidden" || style.opacity === "0") continue;
      // A control whose ancestor is wholly clear (shown under the pointer alone) is not drawn.
      let drawn = true;
      // Whether what holds it scrolls, so that it may stand outside what is in view.
      let scrolls = false;
      for (let up = control.parentElement; up !== null && drawn; up = up.parentElement) {
        const held = getComputedStyle(up);
        if (held.opacity === "0" || held.visibility === "hidden") drawn = false;
        if (/auto|scroll/.test(`${held.overflowX} ${held.overflowY}`)) scrolls = true;
        if (scrolls) continue;
        const holder = up.getBoundingClientRect();
        if (/hidden|clip/.test(held.overflowX)) {
          const past = Math.max(holder.left - box.left, box.right - holder.right);
          if (past > 1) faults.push(`${named(control)} is cut by ${Math.round(past)} px at a side`);
        }
        if (/hidden|clip/.test(held.overflowY)) {
          const past = Math.max(holder.top - box.top, box.bottom - holder.bottom);
          if (past > 1) faults.push(`${named(control)} is cut by ${Math.round(past)} px in height`);
        }
      }
      if (!drawn || scrolls) continue;
      if (box.left < -1 || box.right > window.innerWidth + 1) {
        faults.push(`${named(control)} reaches past the window`);
        continue;
      }
      // What is drawn at its middle: itself, a part of it, what it is a part of, or something
      // opened over the screen. Anything else lies over it.
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      if (y < 0 || y > window.innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (top === null || control.contains(top) || top.contains(control)) continue;
      // (A window opened over the screen may stand on a veil, which is then what is drawn.)
      const opened = top.closest(over) !== null || top.querySelector(over) !== null;
      if (opened && control.closest(over) === null) continue;
      const other = top.closest("button, a[href], input, select, textarea, [role]") ?? top;
      faults.push(`${named(control)} lies under ${named(other)}`);
    }
    return [...new Set(faults)];
  });
}

/**
 * Choose a variable of the frame the Data place shows, as a reader does from release 0.3.1
 * (open decision #245): **Variables**, which takes the grid's place, then the variable's name
 * in the list. Gives the Variables view, once the engine has answered for the variable.
 */
export async function chooseVariable(
  page: Page,
  press: (target: Locator) => Promise<void>,
  name: string,
): Promise<Locator> {
  const view = page.getByRole("region", { name: "Variables" });
  const link = page
    .getByRole("toolbar", { name: "Data: its panes and its controls" })
    .getByRole("button", { name: "Variables", exact: true });
  await expect(link).toBeVisible();
  // The place is ready once it says which frame it shows: a press made while the row was
  // still being drawn was lost once, in WebKit on GitHub's machine (3 December 2026). So the
  // frame's line is waited for, and the word is pressed until the view is there.
  await frameShown(page);
  await expect(async () => {
    if ((await link.getAttribute("aria-pressed")) !== "true") await press(link);
    await expect(view).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  // A row of the dictionary pressed opens the variable's card at its right (release 0.4,
  // step 8); pressed again it would close it, so it is pressed only while another is shown.
  const card = view.getByTestId("variable-card");
  const heading = card.getByRole("heading", { name, exact: true });
  const row = view.locator(`[data-testid="dictionary-row"][data-name="${name}"]`);
  await expect(row).toBeVisible();
  // (A press on the row was lost once too, in WebKit on GitHub's machine, on 23 December 2026
  // at release 0.4.1, step 12, the frame having just been changed: the row is pressed, as the
  // word above is, until its card is there.)
  await expect(async () => {
    if ((await heading.count()) === 0) await press(row.getByRole("button").first());
    await expect(heading).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(card.getByTestId("variable-asking")).toHaveCount(0);
  return view;
}

/** The projects of the projects screen: the table, with its field and what the screen last said. */
export const projectsOf = (page: Page): Locator =>
  page.getByRole("region", { name: "Your projects" });

/**
 * The button that opens a project from its row of the projects screen: its name, set over its
 * scripts (release 0.3.1, step 12b). Found by the name alone, so that `Scratch` is not also
 * `Scratch 2`.
 */
export const projectButton = (page: Page, name: string): Locator =>
  projectsOf(page)
    .getByRole("rowheader")
    .getByRole("button")
    .filter({
      has: page.locator("b", {
        hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
      }),
    });

/**
 * The tests' own project (release 0.4.1, step 20a; finding 9.5 of the release's plan). Until
 * that step a test reached a project by the **Scratch project** button, which left Zemp Lite
 * at step 20c. The tests have a project of their own: the files the Scratch project was
 * made with (`tests/sandbox/`: its three scripts, and an empty `data` folder), under a name
 * of its own. It is brought as a reader brings a project, through the door a zip opens
 * (**Open project**), as a zip such as **Export project** writes.
 */
export const OWN = "Sandbox";

/** A file of `tests/sandbox/`, as text. */
const scratchFile = (path: string): string =>
  readFileSync(new URL(`../../tests/sandbox/${path}`, import.meta.url), "utf8");

/**
 * The manifest Zemp Lite writes for a new project of a name (`manifest` of
 * `src/project/projects.ts`), each setting set in 26 columns before its comment. The engine
 * is the one every test names in the foot, where no other is asked for.
 */
export const manifestFor = (name: string, engine = "0.11.0"): string =>
  [
    ["[project]", ""],
    [`name = ${JSON.stringify(name)}`, "the project's name"],
    [`zeff = ${JSON.stringify(engine)}`, "the engine this project runs on, exactly"],
    ['edition = "preview"', '"2027" from Zeff 1.0.0'],
  ]
    .map(([setting = "", comment = ""]) =>
      comment === "" ? `${setting}\n` : `${setting.padEnd(26)}# ${comment}\n`,
    )
    .join("");

/** The manifest of the tests' own project. */
const OWN_MANIFEST = manifestFor(OWN);

/** The scripts the tests' own project holds, as the Scratch project was made with them. */
const OWN_SCRIPTS = ["scripts/instruments.zeff", "scripts/main.zeff", "scripts/plots.zeff"];

/**
 * The files of the sample paper, which the Scratch project was given when Paper was first
 * opened in it: the paper with its settings and its references, the script that writes its
 * table and its figure, and the two as the engine writes them.
 */
export const OWN_PAPER = "paper/paper.typ";
const OWN_PAPER_FILES = [
  "scripts/paper.zeff",
  "output/returns.typ",
  "output/schooling.svg",
  "paper/paper.yml",
  "refs.bib",
  OWN_PAPER,
];

const ownZips = new Map<boolean, Promise<Buffer>>();

/** The tests' own project as a zip, as **Export project** writes one; with the sample paper if asked. */
export function ownZip(paper = false): Promise<Buffer> {
  let zip = ownZips.get(paper);
  if (zip === undefined) {
    const encoder = new TextEncoder();
    const files = [
      { path: `${OWN}/zeff.toml`, bytes: encoder.encode(OWN_MANIFEST) },
      ...[...OWN_SCRIPTS, ...(paper ? OWN_PAPER_FILES : [])].map((path) => ({
        path: `${OWN}/${path}`,
        bytes: encoder.encode(scratchFile(path)),
      })),
    ];
    zip = writeZip({ files, folders: [`${OWN}/data`] }, new Date(2026, 11, 24, 12)).then((bytes) =>
      Buffer.from(bytes),
    );
    ownZips.set(paper, zip);
  }
  return zip;
}

/**
 * Open the tests' own project from the projects screen: by its row where the browser has it
 * already, and through the door a zip opens where it has not. With `paper`,
 * a project not yet here is brought with the sample paper's files in it: so it is in a test
 * that asks for `samplePaper`, where nothing else is said.
 */
export async function ownProject(
  page: Page,
  press: (target: Locator) => Promise<void>,
  paper = withPaper.has(page.context()),
): Promise<void> {
  // The screen has read which projects the browser keeps once the line under its heading
  // says how many there are.
  await expect(page.getByTestId("project-count")).toHaveText(/\S/);
  const row = projectButton(page, OWN);
  if ((await row.count()) > 0) {
    await press(row);
  } else {
    await page.getByLabel("A project's zip to open").setInputFiles({
      name: `${OWN}.zip`,
      mimeType: "application/zip",
      buffer: await ownZip(paper),
    });
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OWN);
}

/**
 * Go to Paper in the tests' own project and open its sample paper, where Paper has it not
 * open yet: a project a zip brought lists its papers, each opened by a press.
 */
export async function ownPaper(
  page: Page,
  press: (target: Locator) => Promise<void>,
): Promise<void> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Paper" }),
  );
  // (By the paper's source, not by the bar's **Paper ▾**, which a reader can switch off.)
  const row = page
    .getByRole("region", { name: "No paper is open" })
    .getByRole("button", { name: OWN_PAPER });
  const source = page.getByRole("region", { name: "The paper's source" });
  await expect(row.or(source).first()).toBeVisible();
  if (await row.isVisible()) await press(row);
  await expect(source).toBeVisible();
}

/**
 * The Scratch project as a browser holds it from Zemp Lite 0.4 (release 0.4.1, step 20c; open
 * decision #433, as amended, point 4): in the folder `scratch`, under the name "Scratch",
 * with the manifest of a new project, its three scripts, an empty `data` folder and, Paper
 * having been opened in it once, the sample paper's six files. Each by its path, as text.
 */
export const SCRATCH_OF_04: Record<string, string> = {
  "zeff.toml": manifestFor("Scratch"),
  ...Object.fromEntries(
    [...OWN_SCRIPTS, ...OWN_PAPER_FILES].map((path) => [path, scratchFile(path)]),
  ),
};

/**
 * A file an earlier release gave its Scratch project, as the repository had it at the tag of
 * the release that first gave it in that form (`tests/scratch-of-old/`).
 */
const givenBy = (release: string, path: string): string =>
  readFileSync(new URL(`../scratch-of-old/${release}/${path}`, import.meta.url), "utf8");

/**
 * The Scratch project as Zemp Lite 0.4 left it in a browser that first met the app then, to
 * the byte and with nothing of its reader's in it (release 0.5, step 6; open decision #456,
 * point 3): its manifest on the engine of 0.4, its three scripts, and the sample paper with
 * its settings, its references, its script and the two files the script writes.
 */
export const SCRATCH_AS_04_GAVE: Record<string, string> = {
  "zeff.toml": manifestFor("Scratch", "0.10.0"),
  "scripts/main.zeff": givenBy("0.2.1", "scripts/main.zeff"),
  "scripts/instruments.zeff": givenBy("0.2.0", "scripts/instruments.zeff"),
  "scripts/plots.zeff": givenBy("0.2.1", "scripts/plots.zeff"),
  "scripts/paper.zeff": givenBy("0.3.2", "scripts/paper.zeff"),
  "paper/paper.typ": givenBy("0.4.0", "paper/paper.typ"),
  "paper/paper.yml": givenBy("0.4.0", "paper/paper.yml"),
  "refs.bib": givenBy("0.4.0", "refs.bib"),
  "output/returns.typ": scratchFile("output/returns.typ"),
  "output/schooling.svg": scratchFile("output/schooling.svg"),
};

/** The same of Zemp Lite 0.2, which gave three scripts and no paper, on the engine of 0.2. */
export const SCRATCH_AS_02_GAVE: Record<string, string> = {
  "zeff.toml": manifestFor("Scratch", "0.8.0"),
  "scripts/main.zeff": givenBy("0.2.0", "scripts/main.zeff"),
  "scripts/instruments.zeff": givenBy("0.2.0", "scripts/instruments.zeff"),
  "scripts/plots.zeff": givenBy("0.2.0", "scripts/plots.zeff"),
};

/**
 * Put the Scratch project of 0.4 into this browser as 0.4 left it, before the app is loaded:
 * its files (`files`, by path) in the private file system, under `projects/scratch`, with
 * its empty `data` folder, and the notes 0.4 kept of it in the browser. For a browser that
 * keeps projects (Chromium, and WebKit with a profile on disk: `keptProfile`).
 */
export async function holdScratch(page: Page, files: Record<string, string>): Promise<void> {
  await page.route("**/empty-the-storage", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><title>0.4</title>" }),
  );
  await page.goto("/empty-the-storage");
  await page.evaluate(async (held: Record<string, string>) => {
    const root = await navigator.storage.getDirectory();
    const folder = async (parts: string[]) => {
      let here = root;
      for (const part of parts) here = await here.getDirectoryHandle(part, { create: true });
      return here;
    };
    for (const [path, text] of Object.entries(held)) {
      const parts = ["projects", "scratch", ...path.split("/")];
      const name = parts.pop() as string;
      const file = await (await folder(parts)).getFileHandle(name, { create: true });
      const writing = await file.createWritable();
      await writing.write(new TextEncoder().encode(text));
      await writing.close();
    }
    await folder(["projects", "scratch", "data"]);
    const at = Date.now() - 3 * 24 * 60 * 60 * 1000;
    localStorage.setItem("zemp-opened", JSON.stringify({ scratch: at }));
    localStorage.setItem("zemp-made", JSON.stringify({ scratch: at }));
    localStorage.setItem("zemp-scratch-examples", '["instruments.zeff","plots.zeff"]');
    localStorage.setItem("zemp-scratch-paper", "given");
  }, files);
  await page.unroute("**/empty-the-storage");
}

/**
 * Every file a project's folder of the browser's private file system holds, by its path in
 * the project, each as its bytes in base 64; a folder that holds nothing by its path and a
 * `/`. The interface's own folder (`.zemp`) is left out: what it notes of the view and of
 * the runs is the app's, and is written as the project is used. So is the engine's own
 * (`.zeff`), where each run of a whole script leaves its record (release 0.5, step 24),
 * unless `engines` asks for it.
 */
export function heldIn(
  page: Page,
  project: string,
  engines = false,
): Promise<Record<string, string>> {
  return page.evaluate(
    async ([name, engines]: [string, boolean]) => {
      const found: Record<string, string> = {};
      const walk = async (folder: FileSystemDirectoryHandle, under: string): Promise<void> => {
        let any = false;
        for await (const [entry, handle] of (
          folder as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }
        ).entries()) {
          any = true;
          if (under === "" && (entry === ".zemp" || (entry === ".zeff" && !engines))) continue;
          const at = `${under}${entry}`;
          if (handle.kind === "directory") {
            await walk(handle as FileSystemDirectoryHandle, `${at}/`);
          } else {
            const bytes = new Uint8Array(
              await (await (handle as FileSystemFileHandle).getFile()).arrayBuffer(),
            );
            let text = "";
            for (const byte of bytes) text += String.fromCharCode(byte);
            found[at] = btoa(text);
          }
        }
        if (!any && under !== "") found[under] = "";
      };
      const root = await navigator.storage.getDirectory();
      try {
        const projects = await root.getDirectoryHandle("projects");
        await walk(await projects.getDirectoryHandle(name), "");
      } catch {
        return { "(no such project)": "" };
      }
      return found;
    },
    [project, engines] as [string, boolean],
  );
}

/** Files by their paths, as `heldIn` gives a project that holds them and an empty `data`. */
export const asHeld = (files: Record<string, string>): Record<string, string> => ({
  ...Object.fromEntries(
    Object.entries(files).map(([path, text]) => [path, Buffer.from(text).toString("base64")]),
  ),
  ...(Object.keys(files).some((path) => path.startsWith("data/")) ? {} : { "data/": "" }),
});

/** A project called Scratch as a zip, such as **Export project** of 0.4 wrote of the Scratch project. */
export async function scratchZip(files: Record<string, string>): Promise<Buffer> {
  const encoder = new TextEncoder();
  const zip = await writeZip(
    {
      files: Object.entries(files).map(([path, text]) => ({
        path: `Scratch/${path}`,
        bytes: encoder.encode(text),
      })),
      folders: ["Scratch/data"],
    },
    new Date(2026, 11, 24, 12),
  );
  return Buffer.from(zip);
}

/**
 * A project with a function `mean` of its own (release 0.5, step 13): the name alone is the
 * built-in function's and the project's both, which the engine refuses (Z0109) with the one
 * replacement that says which is meant. It is the one finding of Zeff 0.11.0 that gives a
 * fix as data (open decision #377, the fix link).
 */
const AMBIGUOUS_HELPERS = [
  "/// Twice a number.",
  "/// x: The number.",
  "/// returns: Its double.",
  "/// > helpers::mean(2.0)",
  "/// 4",
  "fn mean(x: Float) -> Float { 2.0 * x }",
  "",
].join("\n");

/** The script of that project: its second and third lines each have the error. */
export const AMBIGUOUS =
  "use functions::helpers\nlet a = mean(2.0)\nlet b = 3.0.mean()\nprint(a + b)\n";

/** Open that project, from its zip, and wait for its script and the engine. */
export async function ambiguousProject(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByLabel("A project's zip to open").setInputFiles({
    name: "Scratch.zip",
    mimeType: "application/zip",
    buffer: await scratchZip({
      "zeff.toml": manifestFor("Scratch"),
      "scripts/main.zeff": AMBIGUOUS,
      "functions/helpers.zeff": AMBIGUOUS_HELPERS,
    }),
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Scratch");
  await expect(page.getByRole("status")).toHaveText("engine Zeff 0.11.0 ready");
  await expect.poll(() => scriptText(page)).toBe(AMBIGUOUS);
}

/** The O-rings study, which a test that needs an example project downloads. */
export const STUDY = { name: "orings", title: "The O-rings of the Challenger" };

/**
 * Download an example project from the page of them all and open it, as a reader does who
 * has no project yet: **More**, **Download** in the study's row, then **Open** there.
 */
export async function studyProject(
  page: Page,
  press: (target: Locator) => Promise<void>,
  see: () => Promise<void> = () => Promise.resolve(),
): Promise<void> {
  await press(page.getByRole("button", { name: "More", exact: true }));
  const row = page.locator(`tbody tr.study[data-study="${STUDY.name}"]`);
  await press(row.getByRole("button", { name: /^Download / }));
  const open = row.getByRole("button", { name: /^Open / });
  await expect(open).toBeVisible({ timeout: 30_000 });
  await see();
  await press(open);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(STUDY.title);
}

/**
 * The cells of a project's row of the projects screen, after its name: its scripts, its last
 * run, its size, when it was opened and exported, and what can be done with it.
 */
export const projectCells = (page: Page, name: string): Locator =>
  projectsOf(page)
    .locator("tbody tr.project")
    .filter({
      has: page.locator("th b", {
        hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
      }),
    })
    .locator("td");

/**
 * Choose from **Export ▾** of Script's row (release 0.3.2, step 9; open decision #263): the
 * menu is opened and the item pressed. Its three items are "Script with output, as PDF",
 * "Script with output, as HTML" and "The script alone".
 */
export async function exportScriptAs(
  page: Page,
  press: (target: Locator) => Promise<void>,
  item: string,
): Promise<void> {
  const row = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  await press(row.getByRole("button", { name: "Export ▾", exact: true }));
  await press(page.getByRole("menu", { name: "Export" }).getByRole("menuitem", { name: item }));
}

/** The window of all the project's files (release 0.4.1, step 6; open decision #403). */
export const filesWindow = (page: Page): Locator =>
  page.getByRole("dialog", { name: /^All the files of / });

/**
 * Open the window of all the project's files, as a reader would, by the project's name in the
 * top bar, and list the files as asked: the tree of their folders unless the latest is asked
 * for first. Where the window is open already it is left open. Gives the window.
 *
 * Until 0.4.1 the files were the Project pane of Script and of Paper, which stayed open beside
 * the script; the window closes when a file is opened from it, so a test that opens one file
 * and then another opens the window again.
 */
export async function openFiles(
  page: Page,
  press: (target: Locator) => Promise<void>,
  view: "Tree" | "Latest first" = "Tree",
): Promise<Locator> {
  const window = filesWindow(page);
  if (!(await window.isVisible())) {
    await press(page.getByRole("heading", { level: 1 }).getByRole("button"));
  }
  await expect(window).toBeVisible();
  const button = window.getByRole("button", { name: view, exact: true });
  if ((await button.getAttribute("aria-pressed")) !== "true") await press(button);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  return window;
}

/** The import preview (release 0.5, step 19), which a delimited data file added or opened opens. */
export const importPreview = (page: Page): Locator => page.getByTestId("import-preview");

/**
 * Leave the import preview that a data file added has opened, by its Cancel: nothing is
 * written into a script, and the reader is where the file was added from.
 */
export async function cancelPreview(
  page: Page,
  press: (target: Locator) => Promise<void>,
): Promise<void> {
  await expect(importPreview(page)).toBeVisible();
  await press(importPreview(page).getByRole("button", { name: "Cancel", exact: true }));
  await expect(importPreview(page)).toHaveCount(0);
}

/** Close that window, if it is open, by its own button. */
export async function closeFiles(
  page: Page,
  press: (target: Locator) => Promise<void>,
): Promise<void> {
  const window = filesWindow(page);
  if (await window.isVisible()) {
    await press(window.getByRole("button", { name: "Close", exact: true }));
  }
  await expect(window).toHaveCount(0);
}

/**
 * Take away the settings file of a paper made in the Paper place (release 0.4, step 20), by
 * the window of all the files, as a reader would. The paper is then set as it is written, by no
 * template: what a paper made before 0.4 is, and one brought from elsewhere. The tests of
 * what Typst does with a paper's own text are of such a paper.
 */
export async function asWritten(
  page: Page,
  press: (target: Locator) => Promise<void>,
  name = "paper",
): Promise<void> {
  const settings = `paper/${name}.yml`;
  expect(await paperLines(page, press, "Paper")).toContain("Settings");
  const pane = await openFiles(page, press);
  await press(pane.getByRole("button", { name: `Actions for ${settings}`, exact: true }));
  await press(
    page
      .getByRole("menu", { name: `Actions for ${settings}`, exact: true })
      .getByRole("menuitem", { name: "Delete" }),
  );
  await press(
    pane
      .getByRole("group", { name: `Delete ${name}.yml?` })
      .getByRole("button", { name: "Delete" }),
  );
  await closeFiles(page, press);
  // With no settings file the place offers its writing alone to open.
  await expect.poll(() => paperLines(page, press, "Paper")).not.toContain("Settings");
}

/**
 * Paper's bar over the source (release 0.4.1, step 14; open decision #403, point 5): **Paper
 * ▾**, **View ▾**, **Outline**, **Insert ▾**, **Find** and **Show in page**.
 */
export const paperBar = (page: Page): Locator =>
  page.getByRole("toolbar", { name: "Paper: its panes and its controls" });

/**
 * The button of one of the bar's two menus. **Paper ▾** names the paper the place has open
 * (`data-paper`, its path in the project).
 */
export const paperMenu = (page: Page, menu: "Paper" | "View"): Locator =>
  paperBar(page).getByRole("button", { name: `${menu} ▾`, exact: true });

/** A line of one of the two menus, once it is open, by its name: `Settings`, `New paper`. */
export const paperLine = (page: Page, menu: "Paper" | "View", name: string): Locator =>
  page
    .getByRole("menu", { name: menu, exact: true })
    .locator('[role^="menuitem"]')
    .filter({
      has: page.locator(".name", {
        hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
      }),
    });

/** The editor of the file the source pane shows: the paper's writing, its settings or its references. */
export const paperShown = (page: Page, shown: "Writing" | "Settings" | "References"): Locator =>
  page.getByRole("textbox", {
    name: {
      Writing: "The paper's source",
      Settings: "The paper's settings",
      References: "The paper's references",
    }[shown],
  });

/** Open one of the two menus and choose a line of it. */
export async function paperChoose(
  page: Page,
  press: (target: Locator) => Promise<void>,
  menu: "Paper" | "View",
  name: string,
): Promise<void> {
  await press(paperMenu(page, menu));
  await press(paperLine(page, menu, name));
  await expect(page.getByRole("menu", { name: menu, exact: true })).toHaveCount(0);
}

/** The names of a menu's lines, in their order: the menu is opened, read and closed. */
export async function paperLines(
  page: Page,
  press: (target: Locator) => Promise<void>,
  menu: "Paper" | "View",
): Promise<string[]> {
  const list = page.getByRole("menu", { name: menu, exact: true });
  await press(paperMenu(page, menu));
  await expect(list).toBeVisible();
  const names = await list.locator('[role^="menuitem"] .name').allTextContents();
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  return names;
}

/** Whether a line of a menu is ticked: the menu is opened, read and closed. */
export async function paperTicked(
  page: Page,
  press: (target: Locator) => Promise<void>,
  menu: "Paper" | "View",
  name: string,
): Promise<boolean> {
  const list = page.getByRole("menu", { name: menu, exact: true });
  await press(paperMenu(page, menu));
  const ticked = (await paperLine(page, menu, name).getAttribute("aria-checked")) === "true";
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  return ticked;
}

/** What a line of a menu says of itself on resting over it: the menu is opened, read and closed. */
export async function paperSays(
  page: Page,
  press: (target: Locator) => Promise<void>,
  menu: "Paper" | "View",
  name: string,
  fact: "title" | "data-fact" = "title",
): Promise<string | null> {
  const list = page.getByRole("menu", { name: menu, exact: true });
  await press(paperMenu(page, menu));
  const says = await paperLine(page, menu, name).getAttribute(fact);
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  return says;
}

/**
 * Begin a new paper, whose name the place then asks: from **Paper ▾** where a paper is open,
 * and from the place's own button where none is.
 */
export async function beginPaper(
  page: Page,
  press: (target: Locator) => Promise<void>,
): Promise<void> {
  const menu = paperMenu(page, "Paper");
  const none = page
    .getByRole("region", { name: "No paper is open" })
    .getByRole("button", { name: "New paper" });
  await expect(menu.or(none)).toBeVisible();
  if (await menu.isVisible()) await paperChoose(page, press, "Paper", "New paper");
  else await press(none);
  await expect(page.getByRole("textbox", { name: "The new paper's name" })).toBeVisible();
}

/**
 * The whole text of the file the Paper place shows in its source pane, however long. The
 * editor draws only the lines near its pane, and a new paper's settings file is longer than
 * a pane (release 0.4.1, step 12): the window is made tall enough for the pane to hold every
 * line while they are read, and then is as it was.
 */
export async function wholePaperText(page: Page): Promise<string> {
  const source = page.getByRole("region", { name: "The paper's source" });
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: 3000 });
  // Where the editor has not drawn lines it holds a gap in their place, and a window just
  // made taller holds one until the editor has measured again: the text is read once there
  // is no gap and nothing left to scroll to, two readings running.
  let held = 0;
  for (let tries = 0; tries < 60 && held < 2; tries += 1) {
    const { over, gaps } = await source.evaluate((node) => {
      const scroller = node.querySelector(".cm-scroller")!;
      return {
        over: scroller.scrollHeight - scroller.clientHeight,
        gaps: node.querySelectorAll(".cm-content .cm-gap").length,
      };
    });
    held = over > 0 || gaps > 0 ? 0 : held + 1;
    await page.waitForTimeout(150);
  }
  expect(held, "the pane holds the whole file, every line drawn").toBe(2);
  const lines = await source
    .locator(".cm-content .cm-line")
    .evaluateAll((all) => all.map((line) => line.textContent ?? ""));
  await page.setViewportSize(size);
  return lines.join("\n");
}

/**
 * A time zone in which it is about midday now. A test that reads a time of day off the page
 * ("run at 13:07") would read another word where the run passes midnight ("yesterday"), as
 * two did on GitHub on 31 December 2026: the page is given this zone, and midnight is far.
 */
export function midday(now = new Date()): string {
  const ahead = 12 - now.getUTCHours();
  // The names of these zones count westward: five hours ahead of Greenwich is Etc/GMT-5.
  return ahead === 0 ? "Etc/GMT" : `Etc/GMT${ahead > 0 ? "-" : "+"}${Math.abs(ahead)}`;
}
