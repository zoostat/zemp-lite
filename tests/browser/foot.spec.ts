// The foot of the window as a status bar (release 0.3.2, step 11; open decision #263, as
// amended on 1 December 2026, option A; #232, P1). One bar of parts, each set off by a
// hairline, the same in every place: the console; the run, one sentence; its warnings or
// its error, as a button that goes to the line; space; the export; the engine, named once.
// The sentence says the state in words (in sync, edited with Run beside it, running, stopped
// at an error), and the light that repeated it in a colour left at release 0.4.1, step 4.
// The word "done" has left it, and nothing is said twice.
import type { Locator, Page } from "@playwright/test";
import { SHOWN } from "./release-host";
import {
  consoleClosed,
  expect,
  faintText,
  ownProject,
  smallestText,
  test,
  useExample,
  write,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const foot = (page: Page) => page.locator("footer.bottom .line");
const ran = (page: Page) => page.getByTestId("foot-run");
// The count of the errors and warnings on the script's lines (release 0.4, step 13).
const count = (page: Page) => page.getByTestId("foot-count");
const rerun = (page: Page) => page.getByTestId("foot-rerun");
const engine = (page: Page) => page.getByTestId("foot-engine");
/** The versions at the foot, in a window wide enough for all the words. */
const VERSIONS = `Zemp Lite ${SHOWN} alpha, engine Zeff 0.11.0, in this browser`;
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const row = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });
const active = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");
const run = (page: Page) => row(page, "Script").getByRole("button", { name: "Run", exact: true });

/**
 * Which of the two versions are drawn at the foot: Zemp Lite's gives way whole where the bar
 * is short of room, to a second row that is out of sight, and the engine's stays.
 */
async function versionsDrawn(page: Page): Promise<{ app: boolean; engine: boolean }> {
  return engine(page).evaluate((part) => {
    const row = part.getBoundingClientRect();
    const inRow = (one: Element | null): boolean => {
      if (one === null) return false;
      const box = one.getBoundingClientRect();
      const within = part.querySelector(".versions")?.getBoundingClientRect() ?? row;
      return (
        box.width > 2 &&
        box.top >= within.top - 1 &&
        box.bottom <= within.bottom + 1 &&
        box.left >= row.left - 1 &&
        box.right <= row.right + 1
      );
    };
    return {
      app: inRow(part.querySelector(".app .words")),
      engine: inRow(part.querySelector(".of-engine")),
    };
  });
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

/** The run's light, which left the bar at release 0.4.1 (step 4): the words say the state. */
const light = (page: Page) => ran(page).locator("i");

/** The parts of the bar that are drawn, each with its first class's name after `part`, its words and its place. */
async function parts(page: Page) {
  return foot(page).evaluate((line) =>
    [...line.children].map((part) => {
      const box = part.getBoundingClientRect();
      // Its own words where it holds no part of its own (a button of one word), else those
      // of each of its parts that has room on the screen.
      const drawn = (part.children.length === 0 ? [part] : [...part.querySelectorAll("*")]).filter(
        (one) => one.children.length === 0 && one.getBoundingClientRect().width > 2,
      );
      return {
        name: part.className.split(/\s+/)[1] ?? "",
        words: drawn
          .map((one) => (one.textContent ?? "").trim())
          .filter((text) => text !== "")
          .join(" ")
          .replaceAll(" , ", ", "),
        left: Math.round(box.left),
        top: Math.round(box.top),
        height: Math.round(box.height),
        hairline: getComputedStyle(part).borderLeftWidth,
      };
    }),
  );
}

test("the foot is one bar of parts set off by hairlines: the console, the run, its warnings, space, the export, the engine", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // Before any run: that the script has not run, in words alone. No word of the engine
  // being ready is drawn; a screen reader is still told it.
  await expect(ran(page)).toHaveText("Not run yet");
  await expect(ran(page)).toHaveAttribute("data-state", "not run");
  await expect(light(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(READY);
  expect((await page.getByRole("status").boundingBox())!.width).toBeLessThanOrEqual(1);
  await expect(count(page)).toHaveCount(0);

  await press(run(page));
  await expect(ran(page)).toHaveAttribute("data-state", "in sync");
  // In sync: one sentence, its first words in bold.
  await expect(ran(page)).toHaveText(/^Run 1 at \d+:\d\d, 9 statements in (\d+ ms|\d+\.\d\d s)$/);
  await expect(ran(page).locator("strong")).toHaveText("Run 1");
  await expect(count(page)).toHaveText("1 warning ›");
  // "done" has left the bar: it is not drawn, and a screen reader is still told the run ended.
  await expect(page.getByRole("status")).toHaveText("done");
  expect((await page.getByRole("status").boundingBox())!.width).toBeLessThanOrEqual(1);

  for (const size of [
    { width: 1600, height: 800 },
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
  ]) {
    await page.setViewportSize(size);
    const drawn = await parts(page);
    // The parts, from left to right, on one row of 26 pixels at the window's foot.
    expect(
      drawn.map((part) => part.name),
      `${size.width}`,
    ).toEqual(["console", "run", "warned", "space", "kept", "engine"]);
    const lefts = drawn.map((part) => part.left);
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
    expect(new Set(drawn.map((part) => part.top)).size).toBe(1);
    expect(new Set(drawn.map((part) => part.height))).toEqual(new Set([26]));
    const line = (await foot(page).boundingBox())!;
    expect([line.x, line.width, line.height]).toEqual([0, size.width, 26]);
    expect(line.y + line.height).toBe(size.height);
    // Each part after the first is set off from the one before it by a hairline.
    expect(drawn.map((part) => part.hairline)).toEqual(["0px", "1px", "1px", "1px", "1px", "1px"]);
    // The console keeps room to type a statement in, and the engine ends the bar inside the window.
    expect((await consoleClosed(page).boundingBox())!.width).toBeGreaterThanOrEqual(180);
    const last = (await engine(page).boundingBox())!;
    expect(last.x + last.width).toBeLessThanOrEqual(size.width);
    // Zemp Lite's version stands beside the engine's (release 0.5, step 6; open decision
    // #456, point 1); under 1,100 pixels the two versions and no more.
    await expect(engine(page)).toHaveText(VERSIONS);
    expect(await engine(page).locator(".where").isVisible()).toBe(size.width >= 1100);
    expect(await engine(page).locator(".word").isVisible()).toBe(size.width >= 1100);
    expect(((await engine(page).innerText()) ?? "").replace(/\s+/g, " ").trim()).toBe(
      size.width >= 1100 ? VERSIONS : `Zemp Lite ${SHOWN} alpha, Zeff 0.11.0`,
    );
    // The engine's version is drawn at each of these sizes, after a run with a warning, and
    // Zemp Lite's beside it wherever the bar has room: from 1,280 pixels it always has.
    const versions = await versionsDrawn(page);
    expect(versions.engine, `${size.width}`).toBe(true);
    if (size.width >= 1280) expect(versions.app, `${size.width}`).toBe(true);
  }
  // The console's key is in its tooltip, not on the bar; the export says what stands of the project.
  expect((await parts(page))[0]?.words).toBe("› Type a statement");
  await expect(page.getByLabel(/^Console: a statement/)).toHaveAttribute("title", /⌃`/);
  await expect(page.getByTestId("exported")).toHaveText("Not exported");
  expect(await page.getByTestId("exported").evaluate((one) => getComputedStyle(one).color)).toBe(
    await token(page, "--warning"),
  );
  await expect(
    page.getByRole("contentinfo").getByRole("button", { name: "Export project", exact: true }),
  ).toBeVisible();
  // The run's part, pressed, opens the run's facts.
  await press(ran(page));
  await expect(page.getByRole("dialog", { name: "The run's facts" })).toBeVisible();
  await page.keyboard.press("Escape");
});

test("while a run goes the bar says the statement it is at; stopped, it says how far the run came", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(
    page,
    'print("started")\nfor i in 1..2000000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\n',
  );
  await press(run(page));
  await expect(ran(page)).toHaveText("Running, statement 2 of 2");
  await expect(ran(page)).toHaveAttribute("data-state", "running");
  await expect(ran(page).locator("strong")).toHaveText("Running");
  // No light, and nothing moving beside the words.
  await expect(light(page)).toHaveCount(0);
  await expect(count(page)).toHaveCount(0);
  await expect(rerun(page)).toHaveCount(0);
  await press(row(page, "Script").getByRole("button", { name: "Stop", exact: true }));
  await expect(ran(page)).toHaveText(/^Run 1 at \d+:\d\d, cancelled after 2 statements$/, {
    timeout: 20_000,
  });
  await expect(ran(page)).toHaveAttribute("data-state", "stopped");
});

test("a run's warnings are counted by a button, which opens the first of them in Script from any place", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await useExample(page);
  await press(run(page));
  await expect(ran(page)).toHaveAttribute("data-state", "in sync");
  await expect(count(page)).toHaveText("1 warning ›");
  // In amber, as words alone: no tinted cell under them.
  expect(await count(page).evaluate((one) => getComputedStyle(one).color)).toBe(
    await token(page, "--warning"),
  );
  // From Data: Script is shown, the cursor on the line of the warning (the summary, line 8),
  // and the warning opened under it.
  await press(places(page).getByRole("button", { name: "Data" }));
  await expect(row(page, "Data")).toBeVisible();
  await expect(count(page)).toHaveText("1 warning ›");
  await press(count(page));
  await expect(row(page, "Script")).toBeVisible();
  await expect(active(page)).toHaveText("8");
  await expect(page.locator('[data-testid="warning-block"][data-line="8"]')).toContainText(
    "warning[W0201]",
  );
  // A run that says none has no such button.
  await write(page, "let a = 1\nprint(a)\n");
  await press(run(page));
  await expect(ran(page)).toHaveText(/^Run 2 at \d+:\d\d, 2 statements in /);
  await expect(count(page)).toHaveCount(0);
});

test("a run stopped at an error says the line, and its count opens the error; so has a script the check refuses, where nothing was run", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // An error the engine meets as it runs: the third statement asks for what a list has not.
  await write(page, "let xs = [1, 2, 3]\nprint(xs[1])\nprint(xs[9])\nprint(2)\n");
  await press(run(page));
  await expect(ran(page)).toHaveText(/^Run 1 at \d+:\d\d, stopped at line 3$/);
  await expect(ran(page)).toHaveAttribute("data-state", "failed");
  await expect(count(page)).toHaveText("1 error ›");
  expect(await count(page).evaluate((one) => getComputedStyle(one).color)).toBe(
    await token(page, "--error"),
  );
  // From Plots the button goes to the line, in Script, and opens what the engine said there.
  await press(places(page).getByRole("button", { name: "Plots" }));
  await expect(row(page, "Plots")).toBeVisible();
  await press(count(page));
  await expect(row(page, "Script")).toBeVisible();
  await expect(active(page)).toHaveText("3");
  await expect(page.locator('[data-testid="error-block"][data-line="3"]')).toContainText(
    /error\[Z\d{4}\]/,
  );

  // A script the check refuses: nothing ran; the bar says so and how many errors, and the
  // count goes to the first.
  await write(page, "let a = 1\nprint(a)\nlet z = nosuch(3)\n");
  await press(run(page));
  await expect(ran(page)).toHaveText("Not run, 1 error found by the check");
  await expect(ran(page)).toHaveAttribute("data-state", "refused");
  await expect(count(page)).toHaveText("1 error ›");
  await page.getByRole("textbox", { name: "The script", exact: true }).focus();
  await page.keyboard.press("ControlOrMeta+Home");
  await expect(active(page)).toHaveText("1");
  await press(count(page));
  await expect(active(page)).toHaveText("3");
  // Mended, and checked again as the typing pauses: nothing is left to count.
  await page.keyboard.press("End");
  for (let left = 0; left < "nosuch(3)".length; left += 1) await page.keyboard.press("Backspace");
  await page.keyboard.type("3");
  await expect(count(page)).toHaveCount(0);
});

test("a script edited since its run says the results are out of date, and has Run beside the words, in every place", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(run(page));
  await expect(ran(page)).toHaveAttribute("data-state", "in sync");
  await expect(rerun(page)).toHaveCount(0);
  const editor = page.getByRole("textbox", { name: "The script", exact: true });
  await editor.focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("print(1)");
  await expect(ran(page)).toHaveText(/^Edited since run 1 at \d+:\d\d, results out of date$/);
  await expect(ran(page)).toHaveAttribute("data-state", "edited");
  // Run stands straight after the words, its keys in its tooltip; the warnings of the old
  // text are gone.
  await expect(rerun(page)).toHaveText("Run");
  await expect(rerun(page)).toHaveAttribute("title", /^Run the script \((⌘⇧↵|Ctrl ⇧ ↵)\)$/);
  await expect(rerun(page)).toHaveAccessibleName("Run the script");
  // The run's warning stands on a line not edited since: still counted (release 0.4, step 13).
  await expect(count(page)).toHaveText("1 warning ›");
  const [words, button] = await Promise.all([ran(page).boundingBox(), rerun(page).boundingBox()]);
  expect(Math.abs(button!.x - (words!.x + words!.width))).toBeLessThanOrEqual(1);
  // The same in Data, Plots and Help, which have no Run of their own: pressed in Data, it runs.
  for (const place of ["Plots", "Help", "Data"]) {
    await press(places(page).getByRole("button", { name: place }));
    await expect(row(page, place)).toBeVisible();
    await expect(ran(page)).toHaveAttribute("data-state", "edited");
    await expect(rerun(page)).toBeVisible();
  }
  await press(rerun(page));
  await expect(ran(page)).toHaveText(/^Run 2 at \d+:\d\d, 10 statements in /);
  await expect(ran(page)).toHaveAttribute("data-state", "in sync");
  await expect(rerun(page)).toHaveCount(0);
  await expect(row(page, "Data")).toBeVisible();
});

test("the bar is the same in every place, and nothing on a screen is said twice", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(run(page));
  await expect(ran(page)).toHaveAttribute("data-state", "in sync");
  const sentence = ((await ran(page).textContent()) ?? "").trim();
  expect(sentence).toMatch(/^Run 1 at \d+:\d\d, 9 statements in /);
  const inScript = (await parts(page)).map((part) => `${part.name}: ${part.words}`);
  expect(inScript).toEqual([
    "console: › Type a statement",
    `run: ${sentence}`,
    "warned: 1 warning ›",
    "space: ",
    "kept: Not exported Export project",
    `engine: ${VERSIONS}`,
  ]);
  for (const place of ["Script", "Data", "Plots", "Paper", "Help"]) {
    await press(places(page).getByRole("button", { name: place }));
    // (Paper has no row of its own from release 0.4.1, step 14: each place by its frame.)
    await expect(page.locator(`.frame[data-place="${place}"]`)).toBeVisible();
    // The same parts with the same words.
    expect(
      (await parts(page)).map((part) => `${part.name}: ${part.words}`),
      place,
    ).toEqual(inScript);
    // What the screen draws, as its words: every text that has room on the screen.
    const drawn = await page.evaluate(() => {
      const texts: string[] = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const holder = walk.currentNode.parentElement;
        const box = holder?.getBoundingClientRect();
        const words = (walk.currentNode.textContent ?? "").replace(/\s+/g, " ").trim();
        if (holder === null || box === undefined || words === "") continue;
        if (box.width <= 2 || box.height <= 2) continue;
        if (getComputedStyle(holder).visibility === "hidden") continue;
        texts.push(words);
      }
      return texts.join(" | ");
    });
    const count = (words: string) => drawn.split(words).length - 1;
    // The run is said once, by the bar: not in the place's row as well, and not as "in sync",
    // "done" or a count of warnings apart from the button.
    expect(count("9 statements in"), `${place}: the run`).toBe(1);
    expect(count("in sync"), `${place}: in sync`).toBe(0);
    expect(count("| done |"), `${place}: done`).toBe(0);
    expect(count("1 warning ›"), `${place}: the warnings`).toBe(1);
    // What the browser does with the project is said once, in two words; its sentence is not drawn.
    expect(count("Not exported"), `${place}: the export`).toBe(1);
    expect(count("the browser may clear"), `${place}: the note`).toBe(0);
    // The engine is named once in the bar.
    expect(
      ((await foot(page).innerText()).match(/Zeff 0\.11\.0/g) ?? []).length,
      `${place}: the engine`,
    ).toBe(1);
    expect(count("engine Zeff 0.11.0 ready"), `${place}: the engine made ready`).toBe(0);
  }
  // What was last done is said in the bar's space while no part says it: a script formatted.
  await press(places(page).getByRole("button", { name: "Script" }));
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("format the script");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText(/^(formatted|nothing to format)$/);
  expect((await page.getByRole("status").boundingBox())!.width).toBeGreaterThan(20);
});

test("at 1,024 by 768 the bar is inside the window, no smaller than 12.5 pixels and no fainter than 4.5 to 1, in each state and both themes", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  const held = async (state: string) => {
    const line = (await foot(page).boundingBox())!;
    expect([line.x, line.width, line.height], state).toEqual([0, 1024, 26]);
    const last = (await engine(page).boundingBox())!;
    expect(last.x + last.width, state).toBeLessThanOrEqual(1024);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), state).toBe(1024);
    expect(await smallestText(page), state).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(page.getByRole("contentinfo")), state).toEqual([]);
    // The engine's version is drawn in every state; Zemp Lite's where the bar has room for it.
    expect((await versionsDrawn(page)).engine, state).toBe(true);
  };
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    // In sync, with a warning.
    await useExample(page);
    await press(run(page));
    await expect(ran(page)).toHaveAttribute("data-state", "in sync");
    await expect(count(page)).toBeVisible();
    await held(`${theme}, in sync`);
    // Edited, with Run beside the words.
    await page.getByRole("textbox", { name: "The script", exact: true }).focus();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.type("\nprint(1)");
    await expect(rerun(page)).toBeVisible();
    await held(`${theme}, edited`);
    // Stopped at an error, with its button.
    await write(page, "let xs = [1, 2, 3]\nprint(xs[9])\n");
    await press(run(page));
    await expect(count(page)).toBeVisible();
    await held(`${theme}, stopped at an error`);
  }
});

test("where the bar is short of room Zemp Lite's version gives way whole, and the engine's, the export and the words of the status keep theirs", async ({
  page,
  press,
}) => {
  // Release 0.5, step 6 (open decision #456, point 1). The bar is given less room than its
  // parts need with both versions, by 60 pixels, whatever the fonts of the machine make
  // those parts: the console is at its least width, and Zemp Lite's version has left.
  await page.setViewportSize({ width: 1600, height: 800 });
  await scratch(page, press);
  await press(run(page));
  await expect(ran(page)).toHaveAttribute("data-state", "in sync");
  expect(await versionsDrawn(page)).toEqual({ app: true, engine: true });
  // The bar is given 60 pixels less than its parts need as they are drawn, both versions
  // among them: the console's least width, the space's own edges with the words of a status
  // that is drawn, and every other part as it is.
  const shorten = () =>
    foot(page).evaluate((line) => {
      (line as HTMLElement).style.width = "";
      const widths = [...line.children].map((part) => ({
        name: part.className.split(/\s+/)[1] ?? "",
        width: part.getBoundingClientRect().width,
      }));
      const fixed = widths
        .filter((part) => part.name !== "console" && part.name !== "space")
        .reduce((sum, part) => sum + part.width, 0);
      const status = line.querySelector(".status:not(.unsaid)");
      const needed = 210 + 24 + (status?.scrollWidth ?? 0) + fixed;
      (line as HTMLElement).style.width = `${needed - 60}px`;
      return needed - 60;
    });
  const short = await shorten();
  expect(await versionsDrawn(page)).toEqual({ app: false, engine: true });
  const drawn = await parts(page);
  expect(drawn.map((part) => part.name)).toEqual([
    "console",
    "run",
    "warned",
    "space",
    "kept",
    "engine",
  ]);
  // Every part is inside the room the bar has, the engine's last, and the console has its
  // least width and no less.
  const last = (await engine(page).boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(short + 1);
  expect(Math.round((await page.locator("footer .console").first().boundingBox())!.width)).toBe(
    210,
  );
  await expect(page.getByTestId("exported")).toBeVisible();
  // A status that is drawn keeps its words, whole. The script is now edited, so the run's
  // sentence is longer and has Run beside it, and the bar is given its room anew for the
  // parts as they now are: 60 pixels short again, whatever the version's own words are. (At
  // the release of 0.5 the version lost its "-dev", and with the room of the state before
  // the edit the status was left 8 pixels: the bar was then short by more than the version
  // gives back, where a status rightly gives way; the decisions of the release, point 3.)
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("format the script");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText(/^(formatted|nothing to format)$/);
  await shorten();
  expect(await versionsDrawn(page)).toEqual({ app: false, engine: true });
  expect((await page.getByRole("status").boundingBox())!.width).toBeGreaterThan(20);
  expect(
    await page
      .getByRole("status")
      .evaluate((status) => status.scrollWidth <= status.clientWidth + 1),
  ).toBe(true);
  // Given its room back, the bar names both versions again.
  await foot(page).evaluate((line) => ((line as HTMLElement).style.width = ""));
  expect(await versionsDrawn(page)).toEqual({ app: true, engine: true });
});

test("in every place, at 1,024 by 768 and at a laptop's size, the window never scrolls and the bar stays at its foot", async ({
  page,
  press,
}) => {
  // Release 0.4, step 22a: Settings once made the page taller than the window at 1,024 by 768
  // (its hidden choices were placed outside its own column), and the window scrolled the bar
  // up by 98 pixels. Nothing in a place may make the page taller than the window.
  test.slow();
  await scratch(page, press);
  const held = async (where: string) => {
    const height = page.viewportSize()?.height ?? 0;
    const sizes = await page.evaluate(() => ({
      scrolled: window.scrollY,
      page: document.documentElement.scrollHeight,
      body: document.body.scrollHeight,
      window: window.innerHeight,
    }));
    expect(sizes.scrolled, `${where}: the window scrolled`).toBe(0);
    expect(sizes.page, `${where}: the page is taller than the window`).toBe(sizes.window);
    expect(sizes.body, `${where}: the body is taller than the window`).toBeLessThanOrEqual(
      sizes.window,
    );
    const bar = page.locator("footer.bottom");
    const box = await bar.boundingBox();
    expect(box === null ? null : Math.round(box.y + box.height), `${where}: the bar's foot`).toBe(
      height,
    );
  };
  for (const size of [
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(size);
    for (const place of ["Script", "Data", "Plots", "Paper", "Help", "Settings"]) {
      await press(places(page).getByRole("button", { name: place }));
      await expect(
        page
          .locator(`.frame[data-place="${place}"]`)
          .or(page.getByRole("region", { name: place, exact: true })),
      ).toBeVisible();
      await held(`${place} at ${size.width} by ${size.height}`);
    }
    // In Settings, each choice taken by the keyboard: the focus moves through them and the
    // window stays where it is.
    for (const name of ["Light", "Larger", "Stay", "A strip at the foot", "Only on ⌃Space"]) {
      const choice = page.getByRole("radio", { name, exact: true });
      await expect(choice).toHaveCount(1);
      await choice.focus();
      await held(`Settings, ${name} focused, at ${size.width} by ${size.height}`);
    }
  }
});
