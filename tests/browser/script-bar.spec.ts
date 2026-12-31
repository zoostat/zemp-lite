// Script's bar as release 0.5, step 9, lays it out (open decision #476, point 2): the script's
// name with whether it is saved and **Open script ▾** at its left; at its right the export, the
// code's size, Fold all, Unfold all, **Margin** (once **Notes**), Check and Run. Each place's
// own bar names what it shows, and the top bar names the project alone. The order of the
// buttons is held in `panes.spec.ts` and `controls.spec.ts`, their switches in `bars.spec.ts`.
import type { Locator, Page } from "@playwright/test";
import { expect, midday, ownPaper, ownProject, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.11.0 ready";
// The menu gives the time of today's runs.
test.use({ timezoneId: midday() });
type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) =>
  page.getByRole("toolbar", { name: "Script: its panes and its controls" });
const shown = (page: Page) => page.getByTestId("shown-file");
const menu = (page: Page) => page.getByRole("menu", { name: "The scripts of the project" });

async function scratch(page: Page, press: Press, paper = false): Promise<void> {
  await page.goto("/");
  await ownProject(page, press, paper);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** Open **Open script ▾**, once its list is there with the keyboard on its first item. */
async function scripts(page: Page, press: Press): Promise<Locator> {
  await press(bar(page).getByRole("button", { name: "Open script ▾", exact: true }));
  await expect(menu(page).getByRole("menuitem").first()).toBeFocused();
  return menu(page);
}

test("Open script ▾ lists the project's scripts, each with when it last ran, opens the one chosen, and names a new one", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const list = await scripts(page, press);
  const items = list.getByRole("menuitem");
  await expect(list).toContainText("3 scripts in the project");
  await expect(items).toHaveText(["instruments.zeff", "main.zeff", "plots.zeff", "New script"]);
  // Each says when it last ran at its end, and to a screen reader after its name.
  for (const name of ["instruments.zeff", "main.zeff", "plots.zeff"]) {
    await expect(list.getByRole("menuitem", { name: `${name}, not run yet` })).toHaveCount(1);
  }
  // The one shown is marked.
  await expect(list.locator('[aria-current="true"]')).toHaveText("main.zeff");
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);

  // Run: the menu gives the time the foot of the window gives.
  await press(bar(page).getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  const foot = (await page.getByTestId("foot-run").textContent()) ?? "";
  const clock = /\d{1,2}:\d\d/.exec(foot)?.[0];
  await scripts(page, press);
  await expect(list.getByRole("menuitem", { name: /^main\.zeff, run at / })).toHaveAttribute(
    "data-keys",
    `run at ${clock}`,
  );
  await expect(list.getByRole("menuitem", { name: "plots.zeff, not run yet" })).toHaveCount(1);

  // Another script is opened by its name, and the bar names it.
  await press(list.getByRole("menuitem", { name: /^plots\.zeff/ }));
  await expect(list).toHaveCount(0);
  await expect(shown(page)).toHaveText("plots.zeff saved");
  await expect(shown(page)).toHaveAttribute("title", "scripts/plots.zeff");
  await expect.poll(() => scriptText(page)).toContain("plot");

  // New script asks for its name where the window of all the files will have it.
  await scripts(page, press);
  await press(list.getByRole("menuitem", { name: "New script", exact: true }));
  const name = page.getByRole("dialog").getByRole("textbox", { name: /new script/i });
  await expect(name).toBeFocused();
  await name.fill("robustness");
  await name.press("Enter");
  await expect(shown(page)).toHaveText("robustness.zeff saved");
  await scripts(page, press);
  await expect(list).toContainText("4 scripts in the project");
  await expect(list.locator('[aria-current="true"]')).toHaveText("robustness.zeff");
});

test("each place's own bar names what it shows, and the top bar names the project alone", async ({
  page,
  press,
}) => {
  test.slow();
  await scratch(page, press, true);
  const top = page.getByRole("banner");
  const alone = async (place: string) => {
    await expect(top.getByRole("heading", { level: 1 }), place).toHaveText("Sandbox");
    await expect(top, place).not.toContainText(/\.(zeff|typ|yml)|saved/);
  };
  await expect(bar(page).getByTestId("shown-file")).toHaveText("main.zeff saved");
  await alone("Script");
  // What is typed is being saved, and then is saved.
  await write(page, "print(1)\n");
  await expect(shown(page)).toHaveText("main.zeff saved");
  // Data and Plots show no file of the project: no file is named.
  for (const place of ["Data", "Plots", "Help"]) {
    await press(places(page).getByRole("button", { name: place, exact: true }));
    await expect(page.locator(`.frame[data-place="${place}"]`)).toBeVisible();
    await expect(shown(page), place).toHaveCount(0);
    await alone(place);
  }
  // Paper: the paper, before Paper ▾.
  await ownPaper(page, press);
  const papers = page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
  await expect(papers.getByTestId("shown-file")).toHaveText("paper.typ saved");
  const [name, button] = await Promise.all([
    papers.getByTestId("shown-file").boundingBox(),
    papers.getByRole("button", { name: "Paper ▾", exact: true }).boundingBox(),
  ]);
  expect(name!.x + name!.width).toBeLessThanOrEqual(button!.x + 1);
  await alone("Paper");
});

test("a bar kept by 0.4.1 opens with nothing lost: Notes, switched off there, is Margin", async ({
  page,
  press,
}) => {
  const kept = '{"script":{"outline":true,"notes":false,"check":false}}';
  await page.addInitScript((value: string) => {
    try {
      if (localStorage.getItem("zemp-bars") === null) localStorage.setItem("zemp-bars", value);
    } catch {
      // A page given no storage has no bars kept.
    }
  }, kept);
  await scratch(page, press);
  const names = await bar(page)
    .getByRole("button")
    .evaluateAll((all) =>
      all.map((one) => (one.getAttribute("aria-label") ?? one.textContent ?? "").trim()),
    );
  expect(names).toEqual([
    "Open script ▾",
    "Outline",
    "Export ▾",
    "Smaller code text",
    "Larger code text",
    "Fold all",
    "Unfold all",
    // (Help, of release 0.5, step 13: a bar kept before it says nothing of it, and it stands.)
    "Help",
    "Run",
  ]);
  // The notes themselves stand beside the statements: the button alone was switched off.
  await press(bar(page).getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.locator(".cm-zemp-note").first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("zemp-bars"))).toBe(kept);
});
