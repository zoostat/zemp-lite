// **Export ▾** of Script's row, and a script with its output as one HTML page (release 0.3.2,
// step 9; open decision #263). The menu holds three items in place of the one long word:
// "Script with output, as PDF", "Script with output, as HTML" and "The script alone" (the
// script set as a PDF with no output). The HTML page is one file that asks nothing of any
// server: the script's lines, each result under its line, each figure as the engine drew it,
// and the run's line at its foot. A script not run is asked about as it was.
import type { Locator, Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  EXAMPLE,
  expect,
  exportScriptAs,
  faintText,
  smallestText,
  test,
  useExample,
} from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

const ITEMS = ["Script with output, as PDF", "Script with output, as HTML", "The script alone"];

const row = (page: Page) =>
  page.getByRole("toolbar", { name: "Script: its panes and its controls" });
const button = (page: Page) => row(page).getByRole("button", { name: "Export ▾", exact: true });
const menu = (page: Page) => page.getByRole("menu", { name: "Export" });
const asking = (page: Page) => page.getByRole("group", { name: "Export script with output" });
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function opened(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
}

async function ran(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

/** What the browser is given to save when `ask` is done: its name and its bytes. */
async function saved(
  page: Page,
  ask: () => Promise<void>,
): Promise<{ name: string; bytes: Buffer }> {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), ask()]);
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}

test("Export ▾ is a menu of three items, opened and chosen from by the mouse and by the keyboard", async ({
  page,
  press,
}) => {
  await opened(page, press);
  // By the mouse: a button that says it opens a menu; pressed, the three items under it.
  await expect(button(page)).toHaveAttribute("aria-haspopup", "menu");
  await expect(button(page)).toHaveAttribute("aria-expanded", "false");
  await expect(menu(page)).toHaveCount(0);
  await press(button(page));
  await expect(button(page)).toHaveAttribute("aria-expanded", "true");
  await expect(menu(page).getByRole("menuitem")).toHaveText(ITEMS);
  // No item ends in an ellipsis, nor does the button.
  for (const name of [...ITEMS, (await button(page).innerText()).trim()]) {
    expect(name.endsWith("…"), name).toBe(false);
  }
  // The list is under the button, inside the window.
  const [over, list] = await Promise.all([button(page).boundingBox(), menu(page).boundingBox()]);
  expect(list!.y).toBeGreaterThanOrEqual(over!.y + over!.height);
  expect(list!.x + list!.width).toBeLessThanOrEqual(1280);
  // A press elsewhere closes it, and nothing is exported.
  await page.mouse.click(400, 500);
  await expect(menu(page)).toHaveCount(0);
  await expect(asking(page)).toHaveCount(0);

  // By the keyboard: Enter on the button opens the list with its first item held; the
  // arrows move through it and round; Escape closes it and gives the button the keyboard.
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(menu(page).getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitem").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(menu(page).getByRole("menuitem").nth(2)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();
  // Chosen by the keyboard, an item does what it says: the script has not run, so the second
  // asks, as the first does.
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(menu(page)).toHaveCount(0);
  await expect(asking(page)).toContainText("has not been run, so it has no output to set.");
  await press(asking(page).getByRole("button", { name: "Cancel" }));
  await expect(asking(page)).toHaveCount(0);
  // While a run goes there is nothing to export: the button waits. The commands of ⌘K name
  // the same three.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("export:");
  const offered = await page.getByRole("option").allTextContents();
  for (const name of ITEMS) {
    const worded = `Export: ${name[0]?.toLowerCase()}${name.slice(1)}`;
    expect(
      offered.some((one) => one.startsWith(worded)),
      worded,
    ).toBe(true);
  }
});

test("each item saves its file: the script with its output as a PDF and as an HTML page, and the script alone as a PDF without it", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  // The script alone, before any run: a PDF, with no question asked.
  const alone = await saved(page, () => exportScriptAs(page, press, "The script alone"));
  expect(alone.name).toBe("main.pdf");
  expect(alone.bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  await expect(asking(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("saved as main.pdf");

  await ran(page, press);
  // With its output, as a PDF: another file than the script alone, and larger.
  const pdf = await saved(page, () => exportScriptAs(page, press, "Script with output, as PDF"));
  expect(pdf.name).toBe("main.pdf");
  expect(pdf.bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  expect(pdf.bytes.length).toBeGreaterThan(alone.bytes.length);
  // The script alone, after the run: the same bytes as before it. No output is in it.
  const again = await saved(page, () => exportScriptAs(page, press, "The script alone"));
  expect(digest(again.bytes)).toBe(digest(alone.bytes));

  // With its output, as an HTML page: one file, under the script's name.
  const html = await saved(page, () => exportScriptAs(page, press, "Script with output, as HTML"));
  expect(html.name).toBe("main.html");
  await expect(page.getByRole("status")).toHaveText("saved as main.html");
  const text = html.bytes.toString("utf8");
  expect(text.startsWith("<!doctype html>")).toBe(true);
  // It names no address and brings no script: nothing in it is fetched.
  expect(text).not.toMatch(/https?:/);
  expect(text).not.toMatch(/<script|<link|<iframe|@import|url\(/i);
  // The same run gives the same file.
  const twice = await saved(page, () => exportScriptAs(page, press, "Script with output, as HTML"));
  expect(digest(twice.bytes)).toBe(digest(html.bytes));
});

test("the HTML page, opened, shows the script's lines, each result under its line, the figures, and the run at its foot, and asks for nothing", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await ran(page, press);
  // What the app shows for the run: the prints, in order, at the width a document has.
  const html = await saved(page, () => exportScriptAs(page, press, "Script with output, as HTML"));
  const run = ((await page.getByTestId("foot-run").textContent()) ?? "").trim();

  // Opened as a file of its own, in a window of its own, with everything it asks for heard.
  const reader = await page.context().newPage();
  const asked: string[] = [];
  reader.on("request", (request) => asked.push(request.url()));
  await reader.setContent(html.bytes.toString("utf8"), { waitUntil: "load" });
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("scripts/main.zeff");
  await expect(reader.locator(".about")).toHaveText(
    "Project Scratch · Zeff 0.10.0 · 9 statements, each result of the script as it stands",
  );
  // The script's lines, each once, with its number.
  const lines = EXAMPLE.split("\n").slice(0, -1);
  await expect(reader.locator(".code .line")).toHaveCount(lines.length);
  const read = await reader.locator(".code .line").evaluateAll((rows) =>
    rows.map((row) => {
      const number = row.querySelector(".n")?.textContent ?? "";
      return [number, (row.textContent ?? "").slice(number.length)];
    }),
  );
  expect(read).toEqual(lines.map((line, at) => [String(at + 1), line]));
  // The summary's table under line 8, as the engine prints it: the expected print's lines.
  const expected = readFileSync(
    new URL("../scripts/example/expected/stdout.txt", import.meta.url),
    "utf8",
  );
  const table = expected.slice(0, expected.indexOf("reg · ")).replace(/\n+$/, "");
  const prints = await reader.locator(".printed").allTextContents();
  expect(prints[0]).toBe(table);
  expect(
    prints.some((one) => one.startsWith("reg · log(wage) ~ educ + exper + female + union")),
  ).toBe(true);
  // Each result stands under the line that made it: the table after line 8 and before line 9.
  const places = await reader.evaluate(() => {
    const top = (found: Element | null | undefined) => found?.getBoundingClientRect().top ?? -1;
    const rows = [...document.querySelectorAll(".code .line")];
    return {
      line8: top(rows[7]),
      table: top(document.querySelector(".printed")),
      line10: top(rows[9]),
      figure: top(document.querySelector(".figure")),
      line17: top(rows[16]),
      line19: top(rows[18]),
    };
  });
  expect(places.table).toBeGreaterThan(places.line8);
  expect(places.table).toBeLessThan(places.line10);
  expect(places.figure).toBeGreaterThan(places.line17);
  expect(places.figure).toBeLessThan(places.line19);
  // The two figures, each the engine's SVG carried in the page, and drawn.
  const pictures = reader.locator(".figure img");
  await expect(pictures).toHaveCount(2);
  for (const picture of await pictures.all()) {
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    expect(await picture.getAttribute("src")).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(await picture.getAttribute("alt")).toMatch(/^The figure of line \d+$/);
  }
  // The warning the run said, as the engine wrote it.
  await expect(reader.locator(".said").first()).toContainText("W0201");
  // The run's line at the foot, as the app's foot has it.
  await expect(reader.locator("footer p")).toHaveText(run);
  expect(run).toMatch(/^Run 1 · \d+:\d\d · 9 statements in /);
  // Nothing was asked of any server: the page's pictures are inside it.
  expect(asked.filter((url) => !url.startsWith("data:") && url !== "about:blank")).toEqual([]);
  // It is read at 12.5 pixels or more and at 4.5 to 1, and no wider than the window.
  expect(await smallestText(reader)).toBeGreaterThanOrEqual(12.5);
  expect(await faintText(reader.locator("body"))).toEqual([]);
  expect(await reader.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await reader.evaluate(() => window.innerWidth),
  );
  await reader.close();
});

test("a script that has not been run is asked about, for the HTML page as for the PDF: Run first, or the script alone", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await exportScriptAs(page, press, "Script with output, as HTML");
  await expect(asking(page)).toContainText(
    "scripts/main.zeff has not been run, so it has no output to set.",
  );
  await expect(asking(page).getByRole("button")).toHaveText([
    "Run, then export",
    "Export the script alone",
    "Cancel",
  ]);
  // The script alone, as the kind that was asked for: a page with the lines and no result.
  const alone = await saved(page, () =>
    press(asking(page).getByRole("button", { name: "Export the script alone" })),
  );
  expect(alone.name).toBe("main.html");
  const bare = alone.bytes.toString("utf8");
  expect(bare).toContain("9 statements, not run");
  expect(bare).not.toContain('class="printed"');
  expect(bare).not.toContain("<img");
  await expect(asking(page)).toHaveCount(0);
  // Run first: the script is run, and the page saved has its results.
  await exportScriptAs(page, press, "Script with output, as HTML");
  const whole = await saved(page, () =>
    press(asking(page).getByRole("button", { name: "Run, then export" })),
  );
  expect(whole.name).toBe("main.html");
  const full = whole.bytes.toString("utf8");
  expect(full).toContain("9 statements, each result of the script as it stands");
  expect(full).toContain('class="printed"');
  expect(full.match(/<img /g)).toHaveLength(2);
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 · /);
});

test("at 1,024 by 768 the menu is inside the window, no smaller than 12.5 pixels and no fainter than 4.5 to 1, in both themes", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    await press(button(page));
    await expect(menu(page).getByRole("menuitem")).toHaveText(ITEMS);
    const list = (await menu(page).boundingBox())!;
    expect(list.x, theme).toBeGreaterThanOrEqual(0);
    expect(list.x + list.width, theme).toBeLessThanOrEqual(1024);
    expect(list.y + list.height, theme).toBeLessThanOrEqual(768);
    // Each item on one line of the list.
    for (const item of await menu(page).getByRole("menuitem").all()) {
      expect((await item.boundingBox())!.height, theme).toBeLessThan(40);
    }
    expect(await smallestText(page), theme).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(menu(page)), theme).toEqual([]);
    expect(await faintText(row(page)), theme).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
  }
});
