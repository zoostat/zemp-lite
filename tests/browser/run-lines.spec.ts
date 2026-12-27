// A run's warnings and errors on their lines, the foot's count and F8 (release 0.4, step 13;
// open decision #377, rules 4 and 7; the owner's answer of 13 December 2026, "Yes, red line
// too"). A warning a run gives is amber on its line with **Show warning**; the error that stops
// a run is red on its statement's line with **Show error**, as the check's errors are; nothing
// opens by itself. The foot counts the errors and warnings on the script's lines; F8 opens the
// next of them in turn, from any place; a Run refused while errors remain says nothing ran.
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { cursorTo, expect, printed, scriptText, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;
const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

/**
 * The causal graph of the Language Reference held against the `staff` data, whose check on
 * line 11 warns W0510 and W0511; then a division by zero on line 14 (W0204), and a file that
 * is not there on line 15 (Z0715), which stops the run before line 16.
 */
const SCRIPT =
  file("tests/scripts/figures/graph.zeff") +
  'let d = dataset(wages)\nprint(1 / 0)\nlet w = import("data/none.csv")\nprint(2)\n';

const red = (page: Page) => page.locator(".cm-line.cm-zemp-error-line");
const amber = (page: Page) => page.locator(".cm-line.cm-zemp-warning-line");
const line = (page: Page, number: number) => page.locator(".cm-content > .cm-line").nth(number - 1);
const showWarning = (page: Page) => page.getByTestId("show-warning");
const showError = (page: Page) => page.getByTestId("show-error");
const warningBlock = (page: Page) => page.getByTestId("warning-block");
const errorBlock = (page: Page) => page.getByTestId("error-block");
const count = (page: Page) => page.getByTestId("foot-count");
const foot = (page: Page) => page.getByTestId("foot-run");
const active = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");
const key = (page: Page) => page.locator(".cm-zemp-runkey");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });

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

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The script written and run, to its end or to the error that stops it. */
async function ran(page: Page, press: Press, text = SCRIPT): Promise<void> {
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await page.keyboard.press("Escape");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).not.toHaveText("running");
  await expect(foot(page)).not.toHaveAttribute("data-state", "running");
}

test("a run's warnings are amber on their lines and the error that stopped it red on its line; nothing opens by itself", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 2400 });
  await scratch(page, press);
  await ran(page, press);
  await expect(foot(page)).toHaveText(/^Run 1 at \d+:\d\d, stopped at line 15$/);
  // Line 11, the graph's check, and line 14, the division, are amber; line 15 is red.
  await expect(amber(page)).toHaveCount(2);
  await expect(amber(page).first()).toContainText("m.check(g, exposure: training)");
  await expect(amber(page).last()).toContainText("print(1 / 0)");
  await expect(red(page)).toHaveCount(1);
  await expect(red(page)).toContainText('let w = import("data/none.csv")');
  // The error is underlined at the engine's place; a warning, which the engine gives with its
  // line alone, has no underline.
  await expect(page.locator(".cm-zemp-error-span")).toHaveText('"data/none.csv"');
  await expect(page.locator(".cm-zemp-warning-span")).toHaveCount(0);
  // The links stand in the notes column, in the notes' place; the statement after the error
  // keeps its note, not run.
  await expect(showWarning(page)).toHaveText(["Show warning", "Show warning"]);
  await expect(showError(page)).toHaveText("Show error");
  await expect(line(page, 16).getByTestId("note")).toContainText("not run");
  // Nothing opened by itself: no block of a warning or an error, and the run's own block for
  // the statement that failed is gone. What line 14 printed is still its output, under it.
  await expect(warningBlock(page)).toHaveCount(0);
  await expect(errorBlock(page)).toHaveCount(0);
  await expect(page.locator('[data-testid="block"][data-line="15"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="block"][data-line="14"]')).toContainText("Inf");
  await expect(page.getByTestId("said")).toHaveCount(0);
  expect(await printed(page)).toContain("Inf");
  // Fold all and Unfold all act on the outputs alone.
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await expect(warningBlock(page)).toHaveCount(0);
  await expect(errorBlock(page)).toHaveCount(0);

  // Show warning on line 11: both of its warnings, each with its page, and Fold.
  await press(showWarning(page).first());
  await expect(warningBlock(page)).toHaveCount(1);
  await expect(warningBlock(page)).toHaveAttribute("data-line", "11");
  await expect(warningBlock(page).getByTestId("error-message")).toHaveText([
    "warning[W0510] tenure lies on the path training → tenure → productivity",
    "warning[W0511] no sufficient adjustment set exists: ability is latent and confounds training and productivity",
  ]);
  await expect(warningBlock(page).getByTestId("error-help")).toHaveText([
    "help: adjusting for a mediator removes part of the effect of training. Drop tenure to estimate the total effect",
    "help: consider an instrument for training, or a front-door design",
  ]);
  await expect(warningBlock(page).getByRole("link")).toHaveText(["Page of W0510", "Page of W0511"]);
  await expect(warningBlock(page).getByRole("button")).toHaveCount(0);
  await expect(showWarning(page).first()).toHaveText("Fold");
  // Show error on line 15: the engine's words, without its copy of the line.
  await press(showError(page));
  await expect(errorBlock(page).getByTestId("error-message")).toHaveText(
    "error[Z0715] no file data/none.csv in the project: the file is not there",
  );
  await expect(errorBlock(page)).not.toContainText("-->");
  await press(showWarning(page).first());
  await expect(warningBlock(page)).toHaveCount(0);

  // The page of W0510 keeps the line the run said it on, and leads back to it.
  await press(showWarning(page).first());
  await press(warningBlock(page).getByRole("link", { name: "Page of W0510" }));
  const help = page.getByTestId("help");
  await expect(help.getByTestId("help-title")).toHaveText("W0510");
  await expect(help.getByTestId("help-came").locator(".from")).toHaveText(
    /^Opened from main\.zeff, line 11: \S/,
  );
  await expect(help.getByTestId("help-came").getByRole("button")).toHaveText("Back to the script");
  // The page gives that line first, with what the run said of it.
  await expect(help.getByTestId("help-yours").locator("pre")).toContainText("warning[W0510]: ");
});

test("a run stopped by Z0715 at its third line: the line red, what ran before it under its lines, `not run` after it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ran(page, press, 'print("a")\nprint(1 / 0)\nlet w = import("data/none.csv")\nprint("b")\n');
  await expect(foot(page)).toHaveText(/^Run 1 at \d+:\d\d, stopped at line 3$/);
  await expect(red(page)).toHaveCount(1);
  await expect(page.locator(".cm-lineNumbers .cm-zemp-error-gutter")).toHaveText("3");
  await expect(page.locator(".cm-lineNumbers .cm-zemp-warning-gutter")).toHaveText("2");
  await expect(errorBlock(page)).toHaveCount(0);
  await expect(page.getByTestId("block")).toHaveCount(2);
  expect(await printed(page)).toBe("a\nInf\n");
  await expect(line(page, 4).getByTestId("note")).toContainText("not run");
  await expect(count(page)).toHaveText("1 error, 1 warning ›");
  await press(showError(page));
  await expect(errorBlock(page).getByTestId("error-message")).toHaveText(
    "error[Z0715] no file data/none.csv in the project: the file is not there",
  );
});

test("the foot counts the errors and warnings on the lines; F8 opens each in turn from any place, ⇧F8 the one before", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ran(page, press);
  // One error and three warnings, on three lines; red, since one is an error.
  await expect(count(page)).toHaveText("1 error, 3 warnings ›");
  expect(await count(page).evaluate((one) => getComputedStyle(one).color)).toBe(
    await token(page, "--error"),
  );
  // F8 from the top: line 11, then 14, then 15, then round to 11. Each opens its block and
  // folds the one F8 opened before.
  await cursorTo(page, 1);
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("11");
  await expect(warningBlock(page)).toHaveAttribute("data-line", "11");
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("14");
  await expect(warningBlock(page)).toHaveCount(1);
  await expect(warningBlock(page)).toHaveAttribute("data-line", "14");
  await expect(warningBlock(page).getByTestId("error-message")).toHaveText(
    "warning[W0204] division by zero gave Inf",
  );
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("15");
  await expect(warningBlock(page)).toHaveCount(0);
  await expect(errorBlock(page)).toHaveAttribute("data-line", "15");
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("11");
  await expect(errorBlock(page)).toHaveCount(0);
  await expect(warningBlock(page)).toHaveAttribute("data-line", "11");
  // ⇧F8 goes back, round to the last.
  await page.keyboard.press("Shift+F8");
  await expect(active(page)).toHaveText("15");
  await expect(errorBlock(page)).toHaveAttribute("data-line", "15");
  // A block the reader opened stays open as F8 goes on.
  await cursorTo(page, 1);
  await press(showWarning(page).last());
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("11");
  await expect(warningBlock(page)).toHaveCount(2);

  // From Data, the count is the same, and pressing it shows Script with the next opened.
  await press(places(page).getByRole("button", { name: "Data" }));
  await expect(count(page)).toHaveText("1 error, 3 warnings ›");
  await press(count(page));
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeVisible();
  await expect(active(page)).toHaveText("14");
  // And F8 from Plots.
  await press(places(page).getByRole("button", { name: "Plots" }));
  await page.keyboard.press("F8");
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeVisible();
  await expect(active(page)).toHaveText("15");
  await expect(errorBlock(page)).toHaveAttribute("data-line", "15");

  // A run with warnings alone: amber, and counted so.
  await ran(page, press, "let d = dataset(wages)\nprint(1 / 0)\nprint(2)\n");
  await expect(foot(page)).toHaveAttribute("data-state", "in sync");
  await expect(count(page)).toHaveText("1 warning ›");
  expect(await count(page).evaluate((one) => getComputedStyle(one).color)).toBe(
    await token(page, "--warning"),
  );
  // A run with none: no count, and F8 does nothing.
  await ran(page, press, "let a = 1\nprint(a)\n");
  await expect(count(page)).toHaveCount(0);
  await cursorTo(page, 1);
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("1");
});

test("a Run refused while errors remain says that nothing was run, and the foot counts the check's errors", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ran(
    page,
    press,
    "let a = 1\nprint(a)\nlet z = nosuch(3)\nlet d = dataset(wages)\nd.discribe()\n",
  );
  // The run names the first error it met; the check of the lines finds both (as in step 12).
  await expect(foot(page)).toHaveText("Not run, 1 error found by the check");
  await expect(foot(page)).toHaveAttribute("data-state", "refused");
  await expect(red(page)).toHaveCount(2);
  await expect(count(page)).toHaveText("2 errors ›");
  expect(await printed(page)).toBe("");
  await cursorTo(page, 1);
  await page.keyboard.press("F8");
  await expect(active(page)).toHaveText("3");
  await expect(errorBlock(page)).toHaveAttribute("data-line", "3");
});

test("the run key is shown on an amber line and beside a red one, never on a red line", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ran(page, press);
  await cursorTo(page, 14);
  await expect(key(page)).toHaveCount(1);
  // The key in the code's column, the link in the notes column to its right.
  const keyBox = (await key(page).boundingBox())!;
  const linkBox = (await showWarning(page).last().boundingBox())!;
  expect(linkBox.x).toBeGreaterThan(keyBox.x + keyBox.width);
  await cursorTo(page, 15);
  await expect(key(page)).toHaveCount(0);
  await cursorTo(page, 16);
  await expect(key(page)).toHaveCount(1);
  // With Margin off, the link stands just before the key on the amber line.
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await cursorTo(page, 14);
  await expect(key(page)).toHaveCount(1);
  const shut = (await showWarning(page).last().boundingBox())!;
  const keyShut = (await key(page).boundingBox())!;
  expect(shut.x + shut.width).toBeLessThanOrEqual(keyShut.x + 1);
});

test("the red line of a run, edited, fades and is the run's no longer once typing pauses; a line not edited keeps its amber", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ran(page, press);
  await expect(count(page)).toHaveText("1 error, 3 warnings ›");
  // The file's name mended on line 15: the line fades as it is typed in.
  await cursorTo(page, 15);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("2");
  await expect(page.locator(".cm-line.cm-zemp-error-editing")).toHaveCount(1);
  await expect(showError(page)).toHaveCount(0);
  await expect(count(page)).toHaveText("3 warnings ›");
  // Once the typing pauses, the check finds nothing wrong there, and only a run could say
  // more: the line is plain.
  await expect(red(page)).toHaveCount(0);
  await expect(page.locator(".cm-line.cm-zemp-error-editing")).toHaveCount(0);
  // The amber lines were not touched, and stay, with the results out of date.
  await expect(foot(page)).toHaveAttribute("data-state", "edited");
  await expect(amber(page)).toHaveCount(2);
  await expect(count(page)).toHaveText("3 warnings ›");
  // A line added above them: they keep to their lines.
  await cursorTo(page, 1);
  await page.keyboard.press("Enter");
  await expect(amber(page).first()).toContainText("m.check(g, exposure: training)");
  await expect(page.locator(".cm-lineNumbers .cm-zemp-warning-gutter")).toHaveText(["12", "15"]);
  await expect(count(page)).toHaveText("3 warnings ›");
});

for (const theme of ["light", "dark"] as const) {
  test(`in the ${theme} theme the amber is faint: the code's colours, the link and the block's words keep 4.5 to 1 on it`, async ({
    page,
    press,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await scratch(page, press);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await ran(page, press, 'let d = dataset(wages)\nprint("mean", 1 / 0, d.mean(wage)) // said\n');
    await expect(amber(page)).toHaveCount(1);
    await press(showWarning(page));
    await expect(warningBlock(page)).toHaveCount(1);
    const weak = await page.evaluate(() => {
      const channel = (value: number) => {
        const part = value / 255;
        return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      };
      const light = (colour: string) => {
        const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).map(Number) as [number, number, number];
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const found: string[] = [];
      const line = document.querySelector(".cm-line.cm-zemp-warning-line")!;
      const under = document.querySelector('[data-testid="warning-block"]')!;
      for (const [within, on] of [
        [line, getComputedStyle(line).backgroundColor],
        [under, getComputedStyle(under).backgroundColor],
      ] as const) {
        const walker = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          const text = node.textContent ?? "";
          const parent = node.parentElement;
          if (text.trim() === "" || parent === null) continue;
          if (parent.closest(".cm-zemp-runkey") !== null) continue;
          const [a, b] = [light(getComputedStyle(parent).color), light(on)].sort((x, y) => y - x);
          const ratio = (a! + 0.05) / (b! + 0.05);
          if (ratio < 4.5) found.push(`${text.trim()}: ${ratio.toFixed(2)}`);
        }
      }
      return found;
    });
    expect(weak).toEqual([]);
    // The dot and the words carry the meaning too (rule 8).
    await expect(showWarning(page)).toHaveText("Fold");
    expect(
      await page
        .locator(".cm-lineNumbers .cm-zemp-warning-gutter")
        .evaluate((element) => getComputedStyle(element, "::before").content),
    ).not.toBe("none");
  });
}

test("at 1,024 by 768 the amber and red lines, their links and blocks are whole", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  await ran(page, press, 'let d = dataset(wages)\nprint(1 / 0)\nlet w = import("data/none.csv")\n');
  await press(showWarning(page));
  await press(showError(page));
  for (const part of [amber(page), red(page), showWarning(page), showError(page)]) {
    const box = (await part.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
  }
  for (const part of [warningBlock(page), errorBlock(page)]) {
    const box = (await part.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(count(page)).toBeVisible();
});
