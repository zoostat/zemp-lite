// No ellipses, and ⇧⌘E (release 0.3.2, step 10; open decisions #263 and #247, K4). No
// control, menu item or command of Zemp Lite ends in "…": **Export project**, **New
// project**, **Open project**, **New paper**, **Export PDF**, **Save**, **Report a problem**
// and the rest; a control that asks before it acts says so by what it opens. The routine's
// own check reads the sources (`tools/check-names.mjs`); here every screen is gone through
// as it is drawn, with its menus open, and every command of ⌘K. ⇧⌘E (Ctrl ⇧ E off the Mac)
// exports the project from any place, and is shown in **Projects ▾** and in ⌘K; where a
// browser keeps the keys for itself they are not given and none is shown.
import type { Locator, Page } from "@playwright/test";
import {
  beginPaper,
  closeFiles,
  expect,
  openFiles,
  paperMenu,
  scriptText,
  test,
  write,
} from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const top = (page: Page) => page.locator("header.top");
const row = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

/**
 * What the controls on the screen are called: for each button, link, field, menu item and
 * option, its name for a screen reader, its own words, and what a field says while it is empty.
 */
async function named(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names = new Set<string>();
    const controls = document.querySelectorAll<HTMLElement>(
      "button, a[href], input, select, textarea, summary, [role='button'], [role='menuitem'], [role='option'], [role='tab'], [role='switch'], [role='combobox']",
    );
    for (const one of controls) {
      for (const text of [
        one.getAttribute("aria-label"),
        one.textContent,
        one.getAttribute("placeholder"),
      ]) {
        const name = text?.replace(/\s+/g, " ").trim();
        if (name) names.add(name);
      }
    }
    return [...names];
  });
}

test("no control, menu item or command ends in an ellipsis, on any screen and in ⌘K", async ({
  page,
  press,
}) => {
  test.slow();
  const seen = new Map<string, string>();
  const see = async (where: string) => {
    for (const name of await named(page)) if (!seen.has(name)) seen.set(name, where);
  };
  // The projects screen, and the menu of a project's row.
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Scratch project/ })).toBeVisible();
  await see("the projects screen, at a first visit");

  // Script: its row, Projects ▾ and Export ▾ open, the window of the files with its menus.
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await see("Script, after a run");
  await press(top(page).getByRole("button", { name: "Projects ▾" }));
  await expect(page.getByRole("menu", { name: "Projects" })).toBeVisible();
  await see("Projects ▾");
  await press(page.getByRole("menuitem", { name: "Files", exact: true }));
  await expect(page.getByRole("menu", { name: "Files", exact: true })).toBeVisible();
  await see("the list of Files, beside Projects ▾");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await press(row(page, "Script").getByRole("button", { name: "Export ▾", exact: true }));
  await expect(page.getByRole("menu", { name: "Export" })).toBeVisible();
  await see("Export ▾");
  await page.keyboard.press("Escape");
  const tree = await openFiles(page, press, "Latest first");
  await see("the files' window, the latest first");
  await openFiles(page, press, "Tree");
  await expect(tree.getByRole("button", { name: /^main\.zeff/ })).toBeVisible();
  await see("the files' window, as a tree");
  // Every menu of the window: each file's and folder's.
  const menus = await tree
    .getByRole("button", { name: /^Actions for / })
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label") ?? ""));
  expect(menus.length).toBeGreaterThan(3);
  for (const menu of menus) {
    await press(tree.getByRole("button", { name: menu, exact: true }));
    await expect(page.getByRole("menu", { name: menu, exact: true })).toBeVisible();
    await see(`the menu "${menu}"`);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
  }
  await closeFiles(page, press);
  // The window that asks to report a problem.
  await press(top(page).getByRole("button", { name: "Projects ▾" }));
  await press(page.getByRole("menuitem", { name: "Report a problem" }));
  await expect(page.getByRole("dialog")).toBeVisible();
  await see("Report a problem");
  await page.keyboard.press("Escape");

  // Data, Plots, Paper with a paper, Help: each as it is drawn.
  for (const place of ["Data", "Plots", "Help"]) {
    await press(places(page).getByRole("button", { name: place }));
    await expect(row(page, place)).toBeVisible();
    // (A plot being drawn says "drawing…" in its picture's place, which is work going on and
    // no name: the screen is read once its pictures are drawn.)
    await expect(page.getByTestId("drawing")).toHaveCount(0, { timeout: 30_000 });
    await see(place);
  }
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(page.getByRole("region", { name: "No paper is open" })).toBeVisible();
  await see("Paper, with no paper open");
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
  await see("Paper, with a paper");
  // Its two menus, open (release 0.4.1, step 14): New paper and Export PDF are lines of the
  // first, and end in no ellipsis.
  for (const menu of ["Paper", "View"] as const) {
    await press(paperMenu(page, menu));
    await expect(page.getByRole("menu", { name: menu, exact: true })).toBeVisible();
    await see(`${menu} ▾, in Paper`);
    await page.keyboard.press("Escape");
  }

  // Every command of ⌘K, in Paper and in Script: the list with nothing typed is all of them.
  for (const place of ["Paper", "Script"]) {
    await press(places(page).getByRole("button", { name: place }));
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
    const all = await page
      .getByRole("listbox", { name: "Commands" })
      .getByRole("option")
      .evaluateAll((options) =>
        options.map((option) => (option.querySelector("span")?.textContent ?? "").trim()),
      );
    expect(all.length, place).toBeGreaterThan(40);
    for (const name of all) if (!seen.has(name)) seen.set(name, `a command of ⌘K, in ${place}`);
    await see(`⌘K, in ${place}`);
    await page.keyboard.press("Escape");
  }

  // The projects screen once a project has been opened: its table, and the menu of a row.
  await press(top(page).getByRole("button", { name: "Projects ▾" }));
  await press(page.getByRole("menuitem", { name: "All projects" }));
  const actions = page.getByRole("button", { name: /^Actions for / }).first();
  await expect(actions).toBeVisible();
  await see("the projects screen, with its table");
  await press(actions);
  await expect(page.getByRole("menu")).toBeVisible();
  await see("the menu of a project's row");
  await page.keyboard.press("Escape");

  // Many names were read; none ends in an ellipsis, and none holds one before a name it acts on.
  expect(seen.size).toBeGreaterThan(120);
  const withOne = [...seen]
    .filter(([name]) => /…$|… /.test(name))
    .map(([name, where]) => `${name} (${where})`);
  expect(withOne).toEqual([]);
  // The names the ruling gives, each on a screen as it is written there.
  for (const name of [
    "Export project",
    "New project",
    "Open project",
    "New paper",
    "Export PDF",
    "Report a problem",
    "Rename",
    "Delete",
    "Save a copy",
  ]) {
    // (That name whole, or the words a longer name begins with: "Open project", with its
    // line of what it opens under it.)
    const there = [...seen.keys()].some((one) => one === name || one.startsWith(`${name} `));
    expect(there, name).toBe(true);
  }
});

test("⇧⌘E exports the project from every place, and is shown in Projects ▾ and in ⌘K", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));
  const keys = mac ? "⇧⌘E" : "Ctrl ⇧ E";
  // In Projects ▾ the item says its keys at its end; its name is its words alone.
  await press(top(page).getByRole("button", { name: "Projects ▾" }));
  const item = page.getByRole("menu", { name: "Projects" }).getByRole("menuitem", {
    name: "Export project",
    exact: true,
  });
  await expect(item).toHaveText("Export project");
  await expect(item).toHaveAttribute("data-keys", keys);
  await expect(item).toHaveAttribute("aria-keyshortcuts", mac ? "Meta+Shift+E" : "Control+Shift+E");
  expect(await item.evaluate((one) => getComputedStyle(one, "::after").content)).toBe(`"${keys}"`);
  // The other items have no keys, and say none.
  await expect(
    page.getByRole("menu", { name: "Projects" }).locator("[role='menuitem'][data-keys]"),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  // In ⌘K the command says them after what it does.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("project: export");
  await expect(page.getByRole("option").first()).toHaveText(
    `Project: export the whole project as a zip, saved to this computer · ${keys}`,
  );
  await page.keyboard.press("Escape");

  // The keys, from each place: the project's zip is given to the computer, the place stays.
  for (const place of ["Script", "Data", "Plots", "Paper", "Help"]) {
    await press(places(page).getByRole("button", { name: place }));
    await expect(page.locator(`.frame[data-place="${place}"]`)).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.keyboard.press("ControlOrMeta+Shift+E"),
    ]);
    expect(download.suggestedFilename(), place).toBe("Scratch.zip");
    await expect(page.locator(`.frame[data-place="${place}"]`)).toBeVisible();
  }
  // From inside the script, where the keys are typed over code: nothing is written into it.
  await press(places(page).getByRole("button", { name: "Script" }));
  await write(page, "let a = 1\nprint(a)\n");
  await expect.poll(() => scriptText(page)).toBe("let a = 1\nprint(a)\n");
  const before = await scriptText(page);
  const [again] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press("ControlOrMeta+Shift+E"),
  ]);
  expect(again.suggestedFilename()).toBe("Scratch.zip");
  expect(await scriptText(page)).toBe(before);
});

test.describe("in a browser that keeps the keys for itself", () => {
  // Edge opens its search in the sidebar with Ctrl ⇧ E; Firefox off the Mac its network tool.
  test.use({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0",
  });

  test("the keys are not given, and none is shown in Projects ▾ or in ⌘K", async ({
    page,
    press,
  }) => {
    await scratch(page, press);
    await press(top(page).getByRole("button", { name: "Projects ▾" }));
    const menu = page.getByRole("menu", { name: "Projects" });
    await expect(menu.getByRole("menuitem", { name: "Export project", exact: true })).toBeVisible();
    await expect(menu.locator("[role='menuitem'][data-keys]")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("project: export");
    await expect(page.getByRole("option").first()).toHaveText(
      "Project: export the whole project as a zip, saved to this computer",
    );
    await page.keyboard.press("Escape");
    // Pressed, the keys do nothing here: no file is given to the computer.
    let given = 0;
    page.on("download", () => (given += 1));
    await page.keyboard.press("ControlOrMeta+Shift+E");
    await page.waitForTimeout(1_000);
    expect(given).toBe(0);
    // The menu's item still exports.
    await press(top(page).getByRole("button", { name: "Projects ▾" }));
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      press(menu.getByRole("menuitem", { name: "Export project", exact: true })),
    ]);
    expect(download.suggestedFilename()).toBe("Scratch.zip");
  });
});
