// The switch of the theme (release 0.5, step 8; open decision #457): the switch of 0.4 again, a
// pill with a sun at its left and a moon at its right, its knob over the one not in use, in
// the three places it stands: a project's top bar, the projects screen and the front page. By
// the pointer and by the keyboard, begun in each theme. Its focus is its own edge turned into
// a line of 2 px, with none outside it (#425, point 3).
import type { Locator, Page } from "@playwright/test";
import { expect, ownProject, test } from "./support";

type Press = (target: Locator) => Promise<void>;
type Theme = "light" | "dark";

const other = (theme: Theme): Theme => (theme === "light" ? "dark" : "light");
const switchOf = (page: Page) => page.getByRole("switch", { name: "Dark theme" });

/** Everything the switch shows and says while a theme is on. */
async function says(page: Page, theme: Theme): Promise<void> {
  const one = switchOf(page);
  await expect(one).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  await expect(one).toHaveAttribute("aria-checked", String(theme === "dark"));
  await expect(one).toHaveAttribute(
    "title",
    `The ${theme} theme is on. Press for the ${other(theme)} theme`,
  );
  // The knob covers the picture not in use, whole, and leaves the other whole.
  const drawn = await one.evaluate((pill) => {
    const box = (selector: string) => {
      const { left, right, top, bottom } = pill.querySelector(selector)!.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    return { sun: box(".sun"), moon: box(".moon"), knob: box(".knob") };
  });
  const [shown, covered] = theme === "light" ? [drawn.sun, drawn.moon] : [drawn.moon, drawn.sun];
  const { knob } = drawn;
  expect(knob.left).toBeLessThanOrEqual(covered.left);
  expect(knob.right).toBeGreaterThanOrEqual(covered.right);
  expect(knob.top).toBeLessThanOrEqual(covered.top);
  expect(knob.bottom).toBeGreaterThanOrEqual(covered.bottom);
  expect(knob.right <= shown.left || knob.left >= shown.right).toBe(true);
}

/** Turned by the pointer, by Space and by Return, from the theme it begins in. */
async function turned(page: Page, press: Press, begun: Theme): Promise<void> {
  const one = switchOf(page);
  // A pill of 50 by 26 with no words, the sun at the left of the moon.
  await expect(one).toBeVisible();
  await expect(one).toHaveText("");
  const box = (await one.boundingBox())!;
  expect([box.width, box.height]).toEqual([50, 26]);
  await says(page, begun);
  await press(one);
  await says(page, other(begun));
  await one.focus();
  await page.keyboard.press("Space");
  await says(page, begun);
  await expect(one).toBeFocused();
  // The focus as the keyboard gives it: on the edge itself, and nothing round it.
  const focus = await one.evaluate((pill) => {
    const style = getComputedStyle(pill);
    return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.boxShadow];
  });
  expect(focus).toEqual(["solid", "2px", "-2px", "none"]);
  await page.keyboard.press("Enter");
  await says(page, other(begun));
}

for (const begun of ["light", "dark"] as const) {
  test.describe(`begun in the ${begun} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: begun, reducedMotion: "reduce" });
      await page.goto("/");
    });

    test("the projects screen has the sun and the moon", async ({ page, press }) => {
      await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
      await turned(page, press, begun);
    });

    test("the top bar of a project has the sun and the moon", async ({ page, press }) => {
      await ownProject(page, press);
      await expect(page.locator("header.top").getByRole("switch")).toHaveCount(1);
      await turned(page, press, begun);
    });

    test.describe("at a first visit", () => {
      test.use({ firstVisit: true });

      test("the front page has the sun and the moon", async ({ page, press }) => {
        // Once the engine runs the page puts the keyboard on Start, so the keys wait for that.
        await expect(page.getByRole("button", { name: "Start", exact: true })).toBeFocused({
          timeout: 30_000,
        });
        await turned(page, press, begun);
      });
    });
  });
}
