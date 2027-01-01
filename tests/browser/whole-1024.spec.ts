// Every screen at a tablet's width, 1,024 by 768 pixels, the narrowest window Zemp Lite is laid
// out for (release 0.3.1, step 3; open decision #243, option A: a tablet turned sideways is a
// small laptop): the computer's layout with nothing hidden, cut or overlapping, no sideways
// scroll, nothing under 12.5 pixels and nothing fainter than 4.5 to 1, in both themes. Each
// screen has tests of its own for what it does; this one takes every place through its states
// at that size, and each step of the release adds the screen it draws. From release 0.4, step
// 16, it does so at each of the interface's text sizes too.
import type { Locator, Page } from "@playwright/test";
import {
  chooseVariable,
  expect,
  faintText,
  notWhole,
  ownProject,
  smallestText,
  test,
  toConsole,
  useExample,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const TABLET = { width: 1024, height: 768 };
/**
 * A tablet's browser held sideways, its own bars taking a part of its height: wide and short
 * (release 0.5, step 9; open decision #476, point 1, which adds it to #243).
 */
const SHORT = { width: 1180, height: 640 };

type Press = (target: Locator) => Promise<void>;

/**
 * The screen as it stands is whole, and keeps to the floor of sizes and contrast. A control
 * that cannot be pressed in this state is drawn faint on purpose, and is named in `off`.
 */
async function whole(page: Page, what: string, off: string[] = []): Promise<void> {
  expect([TABLET, SHORT], what).toContainEqual(page.viewportSize());
  expect(await notWhole(page), `${what}: not whole`).toEqual([]);
  expect(await smallestText(page), `${what}: the smallest text`).toBeGreaterThanOrEqual(12.5);
  const faint = await faintText(page.locator("body"));
  expect(
    faint.filter((one) => !off.some((name) => one.startsWith(`${name}: `))),
    `${what}: faint text`,
  ).toEqual([]);
  // No page says that the window is too narrow: this one is wide enough.
  await expect(page.getByTestId("computer-notice"), what).toHaveCount(0);
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

/** Open every pane of a place that is closed, by its link in the place's bar. */
async function openPanes(page: Page, press: Press, place: string): Promise<void> {
  const closed = bar(page, place).locator('button.link[aria-pressed="false"]');
  for (let left = await closed.count(); left > 0; left -= 1) await press(closed.first());
  await expect(closed).toHaveCount(0);
}

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
}

/**
 * The rounds: both themes at the standard text size, and the interface's larger sizes (release
 * 0.4, step 16; open decision #300, point 2), Larger in both themes. And, wide and short, the
 * two that differ most.
 */
const ROUNDS = [
  [TABLET, "light", "standard"],
  [TABLET, "dark", "standard"],
  [TABLET, "light", "large"],
  [TABLET, "light", "larger"],
  [TABLET, "dark", "larger"],
  [SHORT, "light", "standard"],
  [SHORT, "dark", "larger"],
] as const;

for (const [window_, theme, size] of ROUNDS) {
  const named = size === "standard" ? "" : `, the interface's text ${size}`;
  const across = `${window_.width.toLocaleString("en-GB")} by ${window_.height}`;
  test.describe(`at ${across} in the ${theme} theme${named}`, () => {
    test.use({ viewport: window_ });

    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      if (size !== "standard") {
        await page.addInitScript((chosen: string) => {
          try {
            localStorage.setItem("zemp-text-size", chosen);
          } catch {
            // A page given no storage is at the standard size.
          }
        }, size);
      }
    });

    test.describe("a first visit", () => {
      test.use({ firstVisit: true });

      test("the front page, once the engine runs", async ({ page }) => {
        await page.goto("/");
        await expect(page.getByRole("button", { name: "Start" })).toBeEnabled();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await whole(page, "the front page");
      });
    });

    test("the projects screen: as it opens, a name asked, a row's menu, a question, no row found", async ({
      page,
      press,
    }) => {
      await page.goto("/");
      await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
      await whole(page, "the projects screen");
      await press(page.getByRole("button", { name: /^New project/ }));
      const name = page.getByLabel("The name of the new project");
      await expect(name).toBeVisible();
      await whole(page, "the projects screen, a name asked");
      await name.fill("Seven");
      await name.press("Enter");
      await expect(page.getByRole("status")).toHaveText(READY);
      await press(page.getByRole("button", { name: "All projects" }));
      const recent = page.getByRole("region", { name: "Your projects" });
      await press(recent.getByRole("button", { name: "Actions for Seven", exact: true }));
      await expect(page.getByRole("menu", { name: "Actions for Seven" })).toBeVisible();
      await whole(page, "the projects screen, a row's menu open");
      // What the menu asks, under the row; and the field over the table with no row found.
      await press(page.getByRole("menuitem", { name: "Delete" }));
      await expect(recent.getByRole("group", { name: "Delete Seven?" })).toBeVisible();
      await whole(page, "the projects screen, a deletion asked");
      await press(recent.getByRole("button", { name: "Keep" }));
      await recent.getByRole("searchbox", { name: "Find a project" }).fill("no such project");
      await expect(page.getByTestId("none-found")).toBeVisible();
      await whole(page, "the projects screen, no row found");
      // Finish on a shared computer (0.4, step 17): the band, a row ticked and saved.
      await recent.getByRole("searchbox", { name: "Find a project" }).fill("");
      await press(recent.getByRole("button", { name: "Open Seven", exact: true }));
      await expect(page.getByRole("status")).toHaveText(READY);
      await page.keyboard.press("ControlOrMeta+k");
      await page.getByRole("combobox", { name: "Type a command" }).fill("finish on a shared");
      await page.keyboard.press("Enter");
      const finish = page.getByRole("region", { name: "Finish on a shared computer" });
      await press(recent.getByRole("checkbox", { name: "Tick Seven" }));
      await whole(page, "the projects screen, finishing on a shared computer");
      await Promise.all([
        page.waitForEvent("download"),
        press(finish.getByRole("button", { name: "Save 1 project" })),
      ]);
      await expect(finish.getByRole("button", { name: "Remove 1 project" })).toBeEnabled();
      await whole(page, "the projects screen, a project saved on a shared computer");
    });

    test("the example projects: the five under the projects, the page of all eight, a study here, one that did not come, no network", async ({
      page,
      press,
      context,
    }) => {
      const list = page.getByRole("region", { name: "Example projects" });
      const downloads = list.getByRole("button", { name: /^Download / });
      const more = list.getByRole("button", { name: "More", exact: true });
      // A greyed Download is drawn faint on purpose, with the study it would download.
      const greyed = [
        "Download",
        "Cholera and the water companies",
        "Two drugs for sleep",
        "The O-rings of the Challenger",
        "Small classes in Tennessee",
        "Working from home at a call centre",
        "The return to schooling",
        "What a training course is worth",
        "Six statements about work",
      ];
      await page.goto("/");
      await expect(downloads).toHaveCount(5);
      await whole(page, "the projects screen, as it opens over the example projects");
      await more.scrollIntoViewIfNeeded();
      await whole(page, "the projects screen, the five example projects");
      await press(more);
      await expect(downloads).toHaveCount(8);
      await whole(page, "the page of example projects");
      // One is downloaded: its row offers Open and Fresh copy, and the list says so.
      await press(list.getByRole("button", { name: "Download The O-rings of the Challenger" }));
      await expect(
        list.getByRole("button", { name: "Open The O-rings of the Challenger" }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(list.getByTestId("examples-said")).toHaveText(
        /downloaded, and among your projects$/,
      );
      await whole(page, "the page of example projects, a study here");
      // One does not come, because nothing answers, and its row says so. (The network is cut,
      // and the page is told there is one, so that Download can be pressed.)
      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await press(list.getByRole("button", { name: "Download Two drugs for sleep" }));
      await expect(list.getByRole("alert")).toHaveText(
        "“Two drugs for sleep” was not downloaded, because nothing answered. Check the network, then press Download again.",
      );
      await whole(page, "the page of example projects, a study that did not come");
      // No network, as the browser says it: Download greyed, with why beside it.
      await page.evaluate(() => window.dispatchEvent(new Event("offline")));
      await expect(list.getByTestId("why-not")).toHaveCount(7);
      await whole(page, "the page of example projects, no network", greyed);
      await list
        .getByRole("button", { name: "Download Six statements about work" })
        .scrollIntoViewIfNeeded();
      await whole(page, "the page of example projects, no network, its last rows", greyed);
      // The five of the projects screen, so; and the reader's project over them.
      await press(page.getByRole("button", { name: "‹ All projects", exact: true }));
      await expect(more).toBeVisible();
      await whole(page, "the projects screen, the example projects with no network", greyed);
    });

    test("Script: as it opens, run, with every pane open, the commands, the largest code", async ({
      page,
      press,
    }) => {
      await scratch(page, press);
      await whole(page, "Script, not run");
      await press(page.getByRole("button", { name: "Run", exact: true }));
      await expect(page.getByRole("status")).toHaveText("done");
      await whole(page, "Script, run");
      // The run key on the cursor's line (release 0.3.2, step 4), and what it says.
      const script = page.getByRole("textbox", { name: "The script", exact: true });
      await script.focus();
      const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));
      await page.keyboard.press(mac ? "Meta+ArrowUp" : "Control+Home");
      for (let down = 0; down < 4; down += 1) await page.keyboard.press("ArrowDown");
      const key = script.getByTestId("run-key");
      await expect(key).toHaveCount(1);
      await whole(page, "Script, the run key on the cursor's line");
      await key.focus();
      await expect(page.getByTestId("run-key-tip")).toBeVisible();
      await whole(page, "Script, what the run key says");
      await script.focus();
      await openPanes(page, press, "Script");
      await whole(page, "Script, every pane open");
      // The frame (step 4): what Projects ▾ lists, and an entry of the side menu saying its
      // name, what it holds and its key, with the keyboard on it.
      await press(page.getByRole("banner").getByRole("button", { name: "Projects ▾" }));
      await expect(page.getByRole("menu", { name: "Projects" })).toBeVisible();
      await whole(page, "Script, the list of Projects open");
      await page.keyboard.press("Escape");
      const entry = places(page).getByRole("button", { name: "Plots", exact: true });
      await entry.focus();
      await expect(entry.getByRole("tooltip")).toBeVisible();
      await whole(page, "Script, an entry of the side menu saying its words");
      // The line at the foot (step 5): 26 pixels, every part of it inside the window; and the
      // console's pane open over it.
      const foot = page.locator("footer.bottom .line");
      expect((await foot.boundingBox())!.height).toBe(26);
      const console_ = await toConsole(page);
      await console_.fill("1 + 1");
      await console_.press("Enter");
      await expect(page.getByRole("log", { name: "Console output" })).toContainText("2");
      await whole(page, "Script, the console open");
      await console_.press("Escape");
      await page.keyboard.press("ControlOrMeta+k");
      await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
      await whole(page, "Script, the commands open");
      await page.keyboard.press("Escape");
      const larger = page.getByRole("button", { name: "Larger code text" });
      while (await larger.isEnabled()) await press(larger);
      await expect(larger).toBeDisabled();
      await whole(page, "Script, the largest code text", ["A+"]);
    });

    for (const place of ["Data", "Plots", "Paper", "Help"]) {
      test(`${place}: as it opens after a run, and with every pane open`, async ({
        page,
        press,
      }) => {
        test.slow(place === "Paper");
        await scratch(page, press);
        await press(page.getByRole("button", { name: "Run", exact: true }));
        await expect(page.getByRole("status")).toHaveText("done");
        await press(places(page).getByRole("button", { name: place, exact: true }));
        // (Paper has no row of its own from release 0.4.1, step 14, and with no paper no bar.)
        await expect(page.locator(`.frame[data-place="${place}"]`)).toBeVisible();
        if (place === "Help") await expect(page.getByTestId("help-reference")).toBeVisible();
        if (place === "Paper") {
          await expect(page.getByRole("region", { name: "No paper is open" })).toBeVisible();
        }
        // An arrow of the strip of Plots has faded where no plot lies further that way (open
        // decision #298, point 2): it cannot be pressed, and is faint on purpose. Only the
        // arrows that cannot be pressed as the screen stands are named.
        const faded = () => page.locator("button.arr:disabled").allTextContents();
        await whole(page, `${place}, as it opens`, await faded());
        await openPanes(page, press, place);
        await whole(page, `${place}, every pane open`, await faded());
        if (place === "Plots") {
          // Plots (step 9): the strip with its sizes, the plot and its panel; two plots
          // compared; a slide's size; and the panel closed.
          const strip = page.getByRole("list", { name: "Plots of each script's latest run" });
          await expect(page.getByRole("complementary", { name: "The plot" })).toBeVisible();
          for (const box of await strip.getByRole("checkbox", { name: "Compare" }).all()) {
            await press(box);
          }
          await expect(page.getByTestId("comparing")).toBeVisible();
          await whole(page, "Plots, two plots compared", await faded());
          await press(bar(page, "Plots").getByRole("button", { name: "Unpin all" }));
          await press(bar(page, "Plots").getByRole("button", { name: "Slide", exact: true }));
          await whole(page, "Plots, at a slide's size", await faded());
          await press(bar(page, "Plots").getByRole("button", { name: "The plot", exact: true }));
          await whole(page, "Plots, the plot's panel closed", await faded());
        }
        if (place === "Data") {
          // Data's row (step 8a): the frames' menu open, and Variables in the grid's place,
          // as the list and as one variable.
          // The grid (0.4, step 7): a column's head pressed, its card at the grid's right.
          await press(
            page
              .getByRole("grid")
              .getByRole("columnheader", { name: "wage", exact: true })
              .getByRole("button")
              .first(),
          );
          await expect(page.getByTestId("variable-card")).toBeVisible();
          await whole(page, "Data, a column's card open");
          await press(bar(page, "Data").locator('button[aria-haspopup="menu"]'));
          await expect(
            page.getByRole("menu", { name: "Frames of each script's latest run" }),
          ).toBeVisible();
          await whole(page, "Data, the frames' menu open");
          await page.keyboard.press("Escape");
          const variables = await chooseVariable(page, press, "wage");
          await expect(variables.getByTestId("variable-statistics")).toBeVisible();
          await whole(page, "Data, a variable in the grid's place");
          await press(variables.getByRole("button", { name: "Close the card" }));
          await whole(page, "Data, the variables in the grid's place");
        }
      });
    }

    test("Help: a function's page, the search's list, the front, a topic, a page of Using Zemp Lite", async ({
      page,
      press,
    }) => {
      await page.goto("/#/help/name/reg");
      await expect(page.getByTestId("help-title")).toHaveText("reg");
      await expect(page.getByRole("status")).toHaveText(READY);
      // The page has the room for its list at the right, and See also under it.
      await expect(page.getByRole("navigation", { name: "See also" })).toBeVisible();
      await whole(page, "Help, the page of reg: the list and See also beside the page");
      // The search's field is at the right end of the row (release 0.5, step 12), and its
      // list opens under it, with the preview beside it: many matches, more than are seen at once.
      const help = page.getByTestId("help");
      const field = help.getByRole("combobox", { name: /^Search Help/ });
      await field.fill("test");
      await expect(help.getByTestId("preview-example")).toBeVisible();
      await whole(page, "Help, the search's list open");
      await field.fill("xtreg");
      await expect(help.getByRole("status")).toBeVisible();
      await whole(page, "Help, the search's sentence that nothing was found");
      await field.press("Escape");
      // The front, and the methods of one topic.
      await press(bar(page, "Help").getByRole("button", { name: "Home" }));
      await expect(page.getByTestId("help-reference")).toBeVisible();
      await whole(page, "Help, the front");
      await field.fill("test");
      await expect(help.getByTestId("preview-example")).toBeVisible();
      await whole(page, "Help, the search's list open on the front");
      await field.press("Escape");
      await press(
        page.getByTestId("help-topics").getByRole("button", { name: "Linear regression" }),
      );
      await expect(page.getByTestId("help-title")).toHaveText("Linear regression");
      await whole(page, "Help, the methods of a topic");
      await page.goto("/#/help/using/the-data-place");
      await expect(page.getByTestId("help-title")).toBeVisible();
      await whole(page, "Help, a page of Using Zemp Lite");
    });
  });
}
