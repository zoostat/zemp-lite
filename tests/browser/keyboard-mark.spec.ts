// Where the keyboard is (release 0.4, step 26; open decision #232, P11 to P14). At Zemp Lite
// 0.3.2 every stop of the Tab key on every screen showed a mark of where the keyboard was,
// except four: the console's field in the foot, the field **Keep rows where** in Data's row,
// the headings that fold in Help's Topics pane, and the edge between Help's left pane and its
// page. Each is reached here by the keyboard, in both themes, and is drawn with the accent
// while the keyboard is on it, where it was not before: the mark is looked for in what the
// screen shows, so that a mark cut off by its pane, or drawn in no colour, does not pass.
import type { Locator, Page } from "@playwright/test";
import { expect, test, useExample } from "./support";

const READY = "engine Zeff 0.10.0 ready";

type Press = (target: Locator) => Promise<void>;

/**
 * How many points of the accent the screen shows around `target`, a few pixels beyond its
 * box, read from a picture of that part of the screen.
 */
async function accentAround(page: Page, target: Locator): Promise<number> {
  const box = (await target.boundingBox())!;
  const view = page.viewportSize()!;
  const x = Math.max(0, Math.floor(box.x - 6));
  const y = Math.max(0, Math.floor(box.y - 6));
  const clip = {
    x,
    y,
    width: Math.min(view.width - x, Math.ceil(box.width + 12)),
    height: Math.min(view.height - y, Math.ceil(box.height + 12)),
  };
  const picture = (await page.screenshot({ clip, animations: "disabled", caret: "hide" })).toString(
    "base64",
  );
  return page.evaluate(async (data) => {
    const probe = document.createElement("i");
    probe.style.color = "var(--accent)";
    document.body.append(probe);
    const [r, g, b] = getComputedStyle(probe)
      .color.match(/\d+(\.\d+)?/g)!
      .map(Number);
    probe.remove();
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const image = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const drawing = canvas.getContext("2d")!;
    drawing.drawImage(image, 0, 0);
    const points = drawing.getImageData(0, 0, image.width, image.height).data;
    let found = 0;
    for (let at = 0; at < points.length; at += 4) {
      const near =
        Math.abs(points[at]! - r!) +
        Math.abs(points[at + 1]! - g!) +
        Math.abs(points[at + 2]! - b!);
      if (near <= 60) found += 1;
    }
    return found;
  }, picture);
}

/** The Tab key (or Shift and Tab), pressed from where the focus is until it rests on `target`. */
async function tabTo(page: Page, target: Locator, tab: string): Promise<void> {
  for (let step = 0; step < 120; step += 1) {
    if (await target.evaluate((node) => node === document.activeElement)) return;
    await page.keyboard.press(tab);
  }
  throw new Error("the Tab key did not come to the stop");
}

/**
 * The stop is marked while the keyboard is on it: the screen shows the accent around it then,
 * where it showed little or none before. Measured with the pointer away from it.
 */
async function marked(page: Page, target: Locator, from: Locator, tab: string, what: string) {
  await page.mouse.move(1, page.viewportSize()!.height - 1);
  await from.focus();
  const before = await accentAround(page, target);
  await tabTo(page, target, tab);
  await expect(target).toBeFocused();
  // The mark is drawn at once; the picture is taken once the screen has had a frame to show it.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
  const during = await accentAround(page, target);
  expect(during - before, `${what}: points of the accent with the keyboard on it`).toBeGreaterThan(
    40,
  );
}

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });

for (const theme of ["light", "dark"] as const) {
  test.describe(`in the ${theme} theme`, () => {
    test.use({ colorScheme: theme });

    test("the console's field and Data's Keep rows where are marked while the keyboard is on them (P11, P12)", async ({
      page,
      press,
      browserName,
    }) => {
      // (Safari on a Mac keeps the plain Tab key for fields of text: Option and Tab stops at all.)
      const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
      await scratch(page, press);
      await press(page.getByRole("button", { name: "Run", exact: true }));
      await expect(page.getByRole("status")).toHaveText("done");
      // P11: the console's field, reached back from the run's facts, after it in the foot.
      const consoleField = page.getByRole("textbox", {
        name: "Console: a statement to run without adding it to the script",
      });
      await marked(
        page,
        consoleField,
        page.getByTestId("foot-run"),
        `Shift+${tab}`,
        "the console's field",
      );
      // P12: Keep rows where, reached back from **Keep**, after it in Data's row.
      await press(places(page).getByRole("button", { name: "Data" }));
      await expect(page.getByTestId("frame-line")).toBeVisible();
      const row = page.getByRole("toolbar", { name: "Data: its panes and its controls" });
      await marked(
        page,
        row.getByRole("textbox", { name: "Keep rows where" }),
        row.getByRole("button", { name: "Keep", exact: true }),
        `Shift+${tab}`,
        "Keep rows where",
      );
    });

    test("Help's headings that fold, and the edge of its left pane, are marked while the keyboard is on them (P13, P14)", async ({
      page,
      press,
      browserName,
    }) => {
      const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
      await scratch(page, press);
      await press(places(page).getByRole("button", { name: "Help" }));
      const helpBar = page.getByRole("toolbar", { name: "Help: its panes and its controls" });
      const topics = helpBar.getByRole("button", { name: "Topics", exact: true });
      if ((await topics.getAttribute("aria-pressed")) !== "true") await press(topics);
      // P13: each of the three headings, reached in turn from the one before it.
      let from = topics;
      for (const section of ["Packages", "Errors and warnings", "Using Zemp Lite"]) {
        const heading = page
          .getByRole("region", { name: section, exact: true })
          .getByRole("heading")
          .getByRole("button");
        await expect(heading).toBeVisible();
        await marked(page, heading, from, tab, `the heading ${section}`);
        from = heading;
      }
      // P14: the edge between the pane and the page, which the arrow keys move.
      const edge = page.getByRole("separator", { name: "The width of the left pane" });
      await expect(edge).toBeVisible();
      const usingZemp = page
        .getByRole("region", { name: "Using Zemp Lite", exact: true })
        .getByRole("heading")
        .getByRole("button");
      await marked(page, edge, usingZemp, tab, "the edge of the left pane");
    });
  });
}
