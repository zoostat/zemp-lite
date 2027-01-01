// The polish, second part (release 0.3.2, step 13; open decision #232, P6, P8, P9 and P10).
// Plots has one empty state in the middle, saying that the run drew no plot and which scripts
// of the project draw one. Headings and short lines wrap evenly, never one word alone on the
// last row. In dark, Paper's page has a soft shadow. The sample paper's figure is drawn with
// see-through points, its fitted line kept. The whole label of a note cut short shows while
// the pointer rests on it or the keyboard is on it.
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, faintText, smallestText, test, write, ownPaper, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const row = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

/** The rows a short line is drawn on, each by its words. */
async function rowsOf(line: Locator): Promise<string[]> {
  return line.evaluate((holder) => {
    const walk = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
    const found: { top: number; text: string }[] = [];
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent ?? "";
      for (let index = 0; index < text.length; index += 1) {
        const range = document.createRange();
        range.setStart(walk.currentNode, index);
        range.setEnd(walk.currentNode, index + 1);
        const box = range.getClientRects()[0];
        if (box === undefined || box.width === 0) continue;
        const last = found[found.length - 1];
        if (last !== undefined && Math.abs(last.top - box.top) < 4) last.text += text[index];
        else found.push({ top: box.top, text: text[index] as string });
      }
    }
    return found.map((one) => one.text.trim()).filter((text) => text !== "");
  });
}

test("when a run draws no plot, Plots has one empty state in its middle: that it drew none, and which scripts of the project draw one", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // Before any run: the one state says there is no run yet, and which scripts draw plots.
  await press(places(page).getByRole("button", { name: "Plots" }));
  const empty = page.getByTestId("plots-empty");
  await expect(empty).toContainText("No run yet.");
  await expect(empty).toContainText("Run the script to see its plots here.");
  await expect(page.getByTestId("plots-drawers")).toHaveText(
    "In this project main.zeff and plots.zeff draw plots.",
  );
  // A run that draws none.
  await press(places(page).getByRole("button", { name: "Script" }));
  await write(page, "let a = 6\nprint(a)\n");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
  await press(places(page).getByRole("button", { name: "Plots" }));
  await expect(empty).toBeVisible();
  await expect(empty.locator("p")).toHaveText([
    "The last run drew no plot.",
    "A plot is drawn when a statement ends in one.",
    "In this project plots.zeff draws plots.",
    "Open plots.zeff",
  ]);
  // The script whose run drew none is not named: it draws none as it stands. The paper's
  // script hands its figure to a file, and is not named either.
  await expect(page.getByTestId("plots-drawers")).not.toContainText("main.zeff");
  await expect(page.getByTestId("plots-drawers")).not.toContainText("paper.zeff");
  // One state, in the middle of the place, with the plot's picture; no pane beside it with a
  // line of its own, and no row of plot controls.
  await expect(empty.locator("svg")).toBeVisible();
  const [state, place] = await Promise.all([
    empty.boundingBox(),
    page.getByTestId("plots").boundingBox(),
  ]);
  const words = (await empty.locator(".said").boundingBox())!;
  expect(Math.abs(words.x + words.width / 2 - (place!.x + place!.width / 2))).toBeLessThan(8);
  expect(words.y).toBeGreaterThan(place!.y + place!.height * 0.25);
  expect(words.y).toBeLessThan(place!.y + place!.height * 0.7);
  expect(state!.width).toBeGreaterThan(place!.width * 0.9);
  await expect(page.getByTestId("plots").getByRole("complementary")).toHaveCount(0);
  await expect(page.getByText("No plot is shown.")).toHaveCount(0);
  await expect(row(page, "Plots").getByRole("button")).toHaveCount(0);
  // Read at 12.5 pixels or more and at 4.5 to 1.
  expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
  expect(await faintText(empty)).toEqual([]);
  // The button opens the script that draws plots, in Script.
  await press(empty.getByRole("button", { name: "Open plots.zeff" }));
  await expect(row(page, "Script")).toBeVisible();
  await expect(page.getByTestId("shown-file")).toContainText("plots.zeff");
});

/** Hold every line given to the rule: it asks for even wrapping, and where it wraps its last row is never one word. */
async function even(lines: Locator[]): Promise<number> {
  let wrapped = 0;
  for (const line of lines) {
    const asked = await line.evaluate((one) => getComputedStyle(one).getPropertyValue("text-wrap"));
    expect(asked, await line.innerText()).toContain("balance");
    const drawn = await rowsOf(line);
    if (drawn.length < 2) continue;
    wrapped += 1;
    // A line of four words or more that wraps never leaves one word alone at its end.
    if (drawn.join(" ").split(/\s+/).length >= 4) {
      expect(
        drawn[drawn.length - 1]!.split(/\s+/).length,
        drawn.join(" / "),
      ).toBeGreaterThanOrEqual(2);
    }
  }
  return wrapped;
}

test("headings and short lines wrap evenly on the projects screen at 1,024 pixels, never one word alone on the last row", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  const abouts = page.locator(".act .about");
  await expect(abouts.first()).toBeVisible();
  const lines = [...(await abouts.all()), ...(await page.getByRole("heading").all())];
  expect(lines.length).toBeGreaterThanOrEqual(4);
  await even(lines);
  // Made narrow, an entry's line wraps, and evenly: its rows are of near one length.
  const zip = page.locator(".act .about").filter({ hasText: "A project's zip" });
  await zip.evaluate((one) => ((one as HTMLElement).style.maxWidth = "210px"));
  const drawn = await rowsOf(zip);
  expect(drawn.length).toBeGreaterThanOrEqual(2);
  expect(drawn[drawn.length - 1]!.split(/\s+/).length).toBeGreaterThanOrEqual(2);
});

// (Until release 0.4.1 a test here held the front page's heading and its three facts to even
// rows at 1,024 pixels. The landing page of step 5, open decision #425, has neither: its name
// and its two lines are each one row, which `start.spec.ts` holds.)

test.describe("with the sample paper", () => {
  test.use({ samplePaper: true });

  test("in dark, Paper's page has a soft shadow under it; in light it is as it was", async ({
    page,
    press,
  }) => {
    test.slow();
    await scratch(page, press);
    await ownPaper(page, press);
    const sheet = page.getByTestId("paper-page").first();
    await expect(sheet).toBeVisible({ timeout: 90_000 });
    const shadow = () => sheet.evaluate((one) => getComputedStyle(one).boxShadow);
    /** The blurs of a shadow's parts, in pixels, the widest first. */
    const blurs = (written: string) =>
      written
        .split(/,(?![^(]*\))/)
        .map((part) => {
          const lengths = part.replace(/rgba?\([^)]*\)/g, "").match(/-?[\d.]+px/g) ?? [];
          return parseFloat(lengths[2] ?? "0");
        })
        .sort((a, b) => b - a);
    const light = await shadow();
    expect(blurs(light)[0]).toBeLessThanOrEqual(8);
    await press(page.getByRole("switch", { name: "Dark" }));
    const dark = await shadow();
    expect(dark).not.toBe(light);
    // A soft shadow: wide, and of black, under a page that is still white.
    expect(blurs(dark)[0]).toBeGreaterThanOrEqual(30);
    expect(dark).toMatch(/rgba\(0, 0, 0, 0\.[5-9]\d*\)/);
    expect(await sheet.evaluate((one) => getComputedStyle(one).backgroundColor)).toBe(
      "rgb(255, 255, 255)",
    );
  });

  test("the sample paper's figure is drawn with see-through points and its fitted line, by the layered plot", async ({
    page,
    press,
  }) => {
    test.slow();
    // The figure kept with the sample is the engine's own (a test under Node holds it to what
    // the script writes, byte for byte): here it is read as a drawing.
    const figure = readFileSync(
      new URL("../../tests/sandbox/output/schooling.svg", import.meta.url),
      "utf8",
    );
    const script = readFileSync(
      new URL("../../tests/sandbox/scripts/paper.zeff", import.meta.url),
      "utf8",
    );
    expect(script).toContain(".points(alpha: 0.25)");
    expect(script).toContain(".lines(data: ends)");
    expect(script).not.toContain("scatter(");
    // See-through points in the first layer, and one straight line over them in the second.
    const first = figure.slice(
      figure.indexOf('<g id="layer-1">'),
      figure.indexOf('<g id="layer-2">'),
    );
    const from = figure.indexOf('<g id="layer-2">');
    const second = figure.slice(from, figure.indexOf("</g>", from));
    expect(first.match(/<circle /g)?.length ?? 0).toBeGreaterThan(1000);
    expect(first).toMatch(/opacity="0\.25"/);
    expect(second.match(/<path /g)).toHaveLength(1);
    expect(second).toMatch(/<path d="M[\d.]+ [\d.]+L[\d.]+ [\d.]+" fill="none" stroke="#222222"/);
    // In the app: a run from Paper, by its keys (the place has no Run button from release
    // 0.4.1, step 14), writes the same figure again, and the page has it.
    await scratch(page, press);
    await ownPaper(page, press);
    await expect(page.getByTestId("paper-page").first()).toBeVisible({ timeout: 90_000 });
    await page.keyboard.press("ControlOrMeta+Shift+Enter");
    await expect(page.getByTestId("foot-run")).toHaveText(
      /^Run 1 at \d+:\d\d, \d+ statements in /,
      {
        timeout: 60_000,
      },
    );
    await expect(page.getByTestId("paper-stale")).toHaveCount(0);
    await expect(page.getByTestId("paper-lacking")).toHaveCount(0);
  });
});

test("the whole label of a note cut short is shown while the pointer rests on it or the keyboard is on it", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await scratch(page, press);
  await write(
    page,
    "let w = dataset(wages)\nw.reg(log(wage) ~ educ + exper + female + union + hours, cluster: worker)\nprint(1)\n",
  );
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
  // Both outputs are under their statements before they are folded, and folded before the
  // note is measured. On GitHub, once (the check of release 0.5, step 41a), the note was read
  // as not cut short, and the picture kept of that moment showed both outputs still open:
  // each was read once, at an instant.
  const outputs = page.locator(".cm-zemp-output");
  await expect(outputs).toHaveCount(2);
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  await expect(outputs).toHaveCount(0);
  const long = page.locator('[data-testid="note"][data-line="2"]');
  const short = page.locator('[data-testid="note"][data-line="3"]');
  const tip = page.getByTestId("note-tip");
  // The fit's note is cut short in the margin: its formula does not fit beside the code.
  await expect
    .poll(() =>
      long.evaluate((note) =>
        [note, ...note.children].some((part) => part.scrollWidth > part.clientWidth + 1),
      ),
    )
    .toBe(true);
  await expect(tip).toHaveCount(0);
  // By the pointer: the whole of it, as the note has its words.
  await long.hover();
  await expect(tip).toBeVisible();
  await expect(tip).toHaveText(
    /^reg RegFit, log\(wage\) ~ educ \+ exper \+ female \+ union \+ hours/,
  );
  await expect(tip).toHaveAttribute("role", "tooltip");
  // Inside the window, near the note, and read at 12.5 pixels and 4.5 to 1.
  const [at, box] = await Promise.all([long.boundingBox(), tip.boundingBox()]);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
  expect(box!.y).toBeGreaterThanOrEqual(at!.y + at!.height);
  expect(box!.y - (at!.y + at!.height)).toBeLessThan(16);
  expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
  expect(await faintText(tip)).toEqual([]);
  // The pointer gone, it goes.
  await page.mouse.move(300, 500);
  await expect(tip).toHaveCount(0);
  // By the keyboard: the note is a button, and holding the keyboard it shows the same.
  await long.focus();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText("union + hours");
  await long.blur();
  await expect(tip).toHaveCount(0);
  // A note that is whole shows nothing more.
  await short.hover();
  await page.waitForTimeout(300);
  await expect(tip).toHaveCount(0);
  // What is shown is on the page itself, not in the script's lines.
  await long.hover();
  await expect(tip).toBeVisible();
  await expect(page.locator(".cm-content").getByTestId("note-tip")).toHaveCount(0);
});
