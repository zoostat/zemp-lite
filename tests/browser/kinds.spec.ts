// The controls of Zemp Lite, screen by screen (release 0.4.1, step 2; open decision #425,
// points 1 to 3). The audit of the look of 0.4 counted 281 controls drawn 24 ways, at 21
// heights and with 8 sizes of corner, and 56 buttons and fields with two lines round them.
// From this step every button and link is one of five kinds, which the one sheet of the
// controls draws (`src/theme/controls.css`), and this test holds every screen to it, in both
// themes: each control says its kind; a control in a row is 26 pixels high, with a corner of
// 3 pixels and words of 13.5; and none has a second line round it, at rest or with the focus.
// The check of two lines is the audit's own, brought here from where the audit is kept.
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { cursorTo, expect, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SIZE = { width: 1200, height: 750 };
type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

async function ran(page: Page, press: Press): Promise<void> {
  await scratch(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

async function paper(page: Page, press: Press): Promise<void> {
  await scratch(page, press);
  await page.evaluate(() => localStorage.removeItem("zemp-scratch-paper"));
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(page.getByTestId("paper-pages")).toHaveText("2 pages", { timeout: 60_000 });
}

/** A script that fails, as the tests of the report have it: a file that is not there. */
const FAILING = readFileSync(new URL("../scripts/report/error.zeff", import.meta.url), "utf8");

/** The screens: what each is, and how the app is brought to it. */
const SCREENS: Record<string, (page: Page, press: Press) => Promise<void>> = {
  "the screen of projects on a first visit": async (page) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: /^Scratch project/ })).toBeVisible();
  },
  "the screen of projects, a project being named": async (page, press) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: "New project" }));
    await expect(page.getByLabel("The name of the new project")).toBeVisible();
  },
  "the menu of a project's row": async (page, press) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: "New project" }));
    await page.getByLabel("The name of the new project").fill("Returns to schooling");
    await press(page.getByRole("button", { name: "Create" }));
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(places(page).getByRole("button", { name: "All projects" }));
    await press(page.getByRole("button", { name: "Actions for Returns to schooling" }));
    await expect(page.getByRole("menuitem", { name: "Export project" })).toBeVisible();
  },
  "finishing on a shared computer": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "All projects" }));
    await press(page.getByRole("button", { name: "Finish on a shared computer" }));
    await press(page.getByRole("checkbox", { name: "Tick Scratch", exact: true }));
    await expect(page.getByRole("button", { name: /^Save / })).toBeVisible();
  },
  "Script, not run yet": scratch,
  "Script after a run": ran,
  "Script with the Project pane": async (page, press) => {
    await scratch(page, press);
    await press(bar(page, "Script").getByRole("button", { name: "Project", exact: true }));
    await expect(page.getByRole("region", { name: "Project" })).toBeVisible();
  },
  "Script with the Outline pane and the outputs folded": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
    await press(bar(page, "Script").getByRole("button", { name: "Outline", exact: true }));
    await expect(page.getByRole("region", { name: "Outline" })).toBeVisible();
  },
  "Script after a run that failed": async (page, press) => {
    await scratch(page, press);
    await write(page, FAILING);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
  },
  "the export's menu": async (page, press) => {
    await scratch(page, press);
    await press(
      bar(page, "Script")
        .getByRole("button", { name: /^Export/ })
        .first(),
    );
    await expect(page.getByRole("menu").first()).toBeVisible();
  },
  "the menu of projects": async (page, press) => {
    await scratch(page, press);
    await press(page.getByRole("button", { name: /^Projects/ }).first());
    await expect(page.getByRole("menu").first()).toBeVisible();
  },
  "the list of commands": async (page, press) => {
    await scratch(page, press);
    await cursorTo(page, 10);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("run");
    await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  },
  "the console line": async (page, press) => {
    await ran(page, press);
    await page.keyboard.press("Control+Backquote");
    await page.keyboard.type("print(6 * 7)");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("log", { name: "Console output" }).getByTestId("entry"),
    ).toHaveCount(1);
  },
  "the report of a problem": async (page, press) => {
    await scratch(page, press);
    await write(page, FAILING);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("report a problem");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog", { name: "Report a problem" }).getByTestId("report-text"),
    ).toBeVisible();
  },
  "Data, a frame as a grid": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(page.getByRole("grid")).toBeVisible();
  },
  "Data, the variables": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await press(page.getByRole("button", { name: "Variables", exact: true }).first());
    await expect(page.getByTestId("dictionary")).toBeVisible();
  },
  Plots: async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Plots" }));
    await expect(
      page.getByRole("list", { name: "Plots of each script's latest run" }),
    ).toBeVisible();
  },
  "Paper, the sample paper": paper,
  "Paper, its settings": async (page, press) => {
    await paper(page, press);
    await press(page.getByRole("button", { name: "Settings", exact: true }).last());
  },
  "Paper, Insert open at the tables of a script": async (page, press) => {
    await paper(page, press);
    await page
      .getByRole("region", { name: "The paper's source" })
      .locator(".cm-content .cm-line")
      .nth(7)
      .click({ position: { x: 1, y: 4 } });
    await press(page.getByRole("button", { name: "Insert ▾" }));
    const menu = page.getByRole("menu", { name: "Insert", exact: true });
    await press(menu.getByRole("menuitem", { name: /^Table from a script/ }));
    await expect(menu.getByRole("menu", { name: "Table from a script" })).toBeVisible();
  },
  "Help, its first page": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await expect(page.getByTestId("help-counts")).toBeVisible();
  },
  "Help, what a search found": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await expect(page.getByTestId("help-counts")).toBeVisible();
    await page.getByRole("combobox", { name: /^Search Help/ }).pressSequentially("lm");
    await expect(page.getByRole("listbox", { name: "What was found" })).toBeVisible();
  },
  "Help, a function's page": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await page.getByRole("combobox", { name: /^Search Help/ }).fill("reg");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("help-title")).toHaveText("reg");
  },
  Settings: async (page, press) => {
    await scratch(page, press);
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
  },
};

/** What is found wrong with the controls of the screen as it stands. Runs in the page. */
const READ = () => {
  const KINDS = ["tool", "view", "filled", "form", "link", "row", "item", "field", "switch"];
  const alpha = (colour: string) => {
    const parts = /rgba?\(([^)]+)\)/.exec(colour);
    if (parts === null) return 1;
    const numbers = (parts[1] ?? "").split(/[,/ ]+/).map((part) => parseFloat(part));
    return numbers.length > 3 ? (numbers[3] ?? 1) : 1;
  };
  const seen = (colour: string) => colour !== "transparent" && alpha(colour) > 0.05;
  const groundOf = (from: Element | null): string => {
    for (let at = from; at !== null; at = at.parentElement) {
      const ground = getComputedStyle(at).backgroundColor;
      if (seen(ground)) return ground;
    }
    return "rgb(255, 255, 255)";
  };
  /** Whether an element has a border on three sides or more, and whether it is filled. */
  const edge = (element: HTMLElement) => {
    const style = getComputedStyle(element) as unknown as Record<string, string>;
    const around = groundOf(element.parentElement);
    const sides = ["Top", "Right", "Bottom", "Left"].filter(
      (side) =>
        parseFloat(style[`border${side}Width`] ?? "0") > 0 &&
        style[`border${side}Style`] !== "none" &&
        seen(style[`border${side}Color`] ?? "") &&
        style[`border${side}Color`] !== style["backgroundColor"] &&
        style[`border${side}Color`] !== around,
    );
    return {
      border: sides.length >= 3,
      filled: seen(style["backgroundColor"] ?? "") && style["backgroundColor"] !== around,
    };
  };
  /** The rings a shadow draws round an element: no offset, and a spread. */
  const rings = (shadow: string): string[] => {
    if (shadow === "" || shadow === "none") return [];
    const found: string[] = [];
    const one = /(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px(\s+inset)?/g;
    for (let part = one.exec(shadow); part !== null; part = one.exec(shadow)) {
      const [x, y, , spread] = [part[1], part[2], part[3], part[4]].map((n) =>
        parseFloat(n ?? "0"),
      );
      if (x === 0 && y === 0 && (spread ?? 0) > 0) {
        found.push(`${part[5] === undefined ? "" : "inset "}ring ${spread}px`);
      }
    }
    return found;
  };
  const nameOf = (element: HTMLElement) =>
    (
      element.innerText ||
      element.getAttribute("aria-label") ||
      element.getAttribute("placeholder") ||
      element.getAttribute("title") ||
      element.tagName
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40);
  const pressed =
    "button, a[href], [role=button], [role=tab], [role=switch], [role=menuitem], " +
    "[role=menuitemradio], [role=menuitemcheckbox], [role=option], summary, select, textarea, " +
    "input:not([type=checkbox], [type=radio], [type=file], [type=hidden], [type=range])";
  const onScreen = Array.from(document.querySelectorAll<HTMLElement>(pressed)).filter((element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      box.width > 0 &&
      box.height > 0 &&
      box.bottom > 0 &&
      box.top < innerHeight &&
      box.right > 0 &&
      box.left < innerWidth &&
      style.visibility !== "hidden" &&
      // The editor's own parts are CodeMirror's; what Zemp Lite puts among them says its kind.
      (element.closest(".cm-editor") === null || element.dataset["kind"] !== undefined) &&
      element.closest('[aria-hidden="true"]') === null &&
      // A field drawn by its label, which holds a word before what is typed, says its kind there.
      element.parentElement?.closest('label[data-kind="field"]') == null
    );
  });
  const wrong: string[] = [];
  for (const element of onScreen) {
    const name = nameOf(element);
    const kind = element.dataset["kind"];
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    if (kind === undefined || !KINDS.includes(kind)) {
      wrong.push(`no kind: "${name}" (${element.tagName.toLowerCase()}.${element.className})`);
      continue;
    }
    // One of everything: the height of a control in a row, its corner and the size of its words.
    const inRow = kind === "tool" || kind === "view" || kind === "filled" || kind === "form";
    const fitted = element.dataset["fit"] !== undefined || element.dataset["edge"] !== undefined;
    if (inRow && !fitted) {
      if (Math.abs(box.height - 26) > 0.5) wrong.push(`height ${box.height}: "${name}" (${kind})`);
      // A sign alone (a cross, an arrow) is drawn at the size that suits it.
      const sign = element.dataset["sign"] !== undefined;
      if (!sign && Math.abs(parseFloat(style.fontSize) - 13.5) > 0.01) {
        wrong.push(`words of ${style.fontSize}: "${name}" (${kind})`);
      }
    }
    if (kind === "field" && element.tagName !== "TEXTAREA" && Math.abs(box.height - 26) > 0.5) {
      if (element.dataset["fit"] === undefined)
        wrong.push(`height ${box.height}: "${name}" (field)`);
    }
    const corner = parseFloat(style.borderTopLeftRadius);
    const cornered = kind === "tool" || kind === "filled" || kind === "form" || kind === "field";
    if (cornered && element.dataset["fit"] === undefined && corner !== 3) {
      wrong.push(`corner of ${corner}px: "${name}" (${kind})`);
    }
    if (
      (kind === "view" || kind === "row") &&
      element.dataset["edge"] === undefined &&
      corner !== 0
    ) {
      wrong.push(`corner of ${corner}px: "${name}" (${kind})`);
    }
    if (corner > 3) wrong.push(`corner of ${corner}px: "${name}" (${kind})`);
    // One edge, never two, at rest.
    const own = edge(element);
    const around = rings(style.boxShadow);
    const outlined = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
    if (own.border && around.length > 0)
      wrong.push(`a border and a ${around.join(", ")}: "${name}"`);
    if (own.border && outlined) wrong.push(`a border and an outline: "${name}"`);
    if (around.length > 1) wrong.push(`two rings: "${name}"`);
    // A frame round it: a bordered box that hugs the control on two sides or more.
    for (
      let box2 = element.parentElement, up = 0;
      box2 !== null && up < 3;
      box2 = box2.parentElement, up += 1
    ) {
      if (!edge(box2).border) continue;
      const outer = box2.getBoundingClientRect();
      const close = [
        Math.abs(outer.top - box.top),
        Math.abs(outer.bottom - box.bottom),
        Math.abs(outer.left - box.left),
        Math.abs(outer.right - box.right),
      ].filter((gap) => gap <= 4).length;
      // The ground of a marked row or choice is the list's own mark, and no edge.
      const marked = !own.border && (kind === "row" || kind === "item");
      if (close >= 2 && (own.border || own.filled) && !marked) {
        wrong.push(`inside a framed ${box2.tagName.toLowerCase()}.${box2.className}: "${name}"`);
      }
      break;
    }
    // And with the focus, as the keyboard gives it.
    element.focus({ focusVisible: true, preventScroll: true } as FocusOptions);
    if (document.activeElement !== element) continue;
    const focused = getComputedStyle(element);
    const ring = rings(focused.boxShadow);
    const line = focused.outlineStyle !== "none" && parseFloat(focused.outlineWidth) > 0;
    const offset = parseFloat(focused.outlineOffset) || 0;
    const width = parseFloat(focused.outlineWidth) || 0;
    const now = edge(element);
    const border = now.border ? parseFloat(focused.borderTopWidth) || 0 : 0;
    if (!line && ring.length === 0) wrong.push(`the focus is not shown: "${name}" (${kind})`);
    if (line && (now.border || now.filled)) {
      if (offset > 0 || (offset < 0 && (offset + width < 0 || (now.border && offset > -border)))) {
        wrong.push(`the focus, ${width}px at ${offset}px, is off the edge: "${name}" (${kind})`);
      }
      if (offset === 0 && now.border)
        wrong.push(`the focus touches the outside of a border: "${name}"`);
      if (ring.length > 0) wrong.push(`the focus is a line and a ring: "${name}"`);
    }
    element.blur();
  }
  return [...new Set(wrong)];
};

for (const theme of ["light", "dark"] as const) {
  test.describe(`in the ${theme} theme`, () => {
    for (const [name, bring] of Object.entries(SCREENS)) {
      test(`${name}: every control is one of the kinds, of one size, with one edge`, async ({
        page,
        press,
        browserName,
      }) => {
        // The WebKit these tests drive gives a page no private storage, as a private window does,
        // and a private window is not offered the band: it is told it is the safest way.
        test.skip(
          browserName === "webkit" && name === "finishing on a shared computer",
          "a private window is not offered the band",
        );
        test.slow();
        await page.setViewportSize(SIZE);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await bring(page, press);
        await page.mouse.move(0, 0);
        expect(await page.evaluate(READ)).toEqual([]);
      });
    }
  });
}

test("Run is the filled button only while there is something to run", async ({ page, press }) => {
  await scratch(page, press);
  const run = page.getByTestId("run").first();
  // Not run yet.
  await expect(run).toHaveAttribute("data-kind", "filled");
  await press(run);
  await expect(page.getByRole("status")).toHaveText("done");
  // Run to its end, and not edited since: a quiet button in a hairline box.
  await expect(run).toHaveAttribute("data-kind", "form");
  expect(await run.evaluate((button) => getComputedStyle(button).backgroundColor)).toBe(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  );
  // Edited since.
  await cursorTo(page, 1);
  await page.keyboard.type("// a note\n");
  await expect(run).toHaveAttribute("data-kind", "filled");
  // And a run that failed.
  await write(page, FAILING);
  await press(run);
  await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
  await expect(run).toHaveAttribute("data-kind", "filled");
});

test("the Tab key never stops where the focus is not shown", async ({ page, press }) => {
  test.slow();
  await page.setViewportSize(SIZE);
  await ran(page, press);
  const unseen: string[] = [];
  const walk = async (where: string, most = 70) => {
    await page.mouse.click(600, 5);
    for (let at = 0; at < most; at += 1) {
      await page.keyboard.press("Tab");
      const stop = await page.evaluate(() => {
        const on = document.activeElement as HTMLElement | null;
        if (on === null || on === document.body) return null;
        const style = getComputedStyle(on);
        const shown =
          (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) ||
          on.closest(".cm-editor") !== null ||
          // The edge of a pane shows the focus as it shows the pointer: its own line in cobalt.
          (on.getAttribute("role") === "separator" && style.backgroundImage !== "none") ||
          // A radio or a tick inside a label that shows the focus for it.
          (on.closest("label") !== null &&
            getComputedStyle(on.closest("label") as HTMLElement).outlineStyle !== "none");
        const name = (
          on.getAttribute("aria-label") ||
          on.innerText ||
          on.getAttribute("title") ||
          on.getAttribute("placeholder") ||
          on.tagName
        )
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 40);
        return shown ? "" : name;
      });
      if (stop !== null && stop !== "") unseen.push(`${where}: ${stop}`);
    }
  };
  await walk("Script");
  for (const place of ["Data", "Plots", "Paper", "Help"]) {
    if (place === "Paper") {
      await page.evaluate(() => localStorage.removeItem("zemp-scratch-paper"));
    }
    await press(places(page).getByRole("button", { name: place }));
    if (place === "Paper") {
      await expect(page.getByTestId("paper-pages")).toHaveText(/pages?$/, { timeout: 60_000 });
    }
    await walk(place);
  }
  await press(page.getByRole("button", { name: "Settings", exact: true }));
  await walk("Settings");
  await press(places(page).getByRole("button", { name: "All projects" }));
  await walk("Projects");
  expect([...new Set(unseen)]).toEqual([]);
});

test("every button that opens a menu opens it, closes it on Escape and has the focus back", async ({
  page,
  press,
}) => {
  test.slow();
  await page.setViewportSize(SIZE);
  await ran(page, press);
  const failed: string[] = [];
  let tried = 0;
  const menus = async (where: string) => {
    const buttons = page.locator(
      "button[aria-haspopup=menu]:visible, button[aria-haspopup=true]:visible, button[aria-haspopup=listbox]:visible",
    );
    const popups = () =>
      page.locator("[role=menu]:visible, [role=listbox]:visible, [role=dialog]:visible").count();
    for (let at = 0; at < (await buttons.count()); at += 1) {
      const button = buttons.nth(at);
      if (await button.isDisabled()) continue;
      const name = `${where}: ${((await button.getAttribute("aria-label")) ?? (await button.innerText())).trim()}`;
      const before = await popups();
      await button.click();
      await expect.poll(popups, { message: `${name} opens` }).toBeGreaterThan(before);
      if ((await button.getAttribute("aria-expanded")) !== "true")
        failed.push(`${name}: not said to be open`);
      await page.keyboard.press("Escape");
      await expect.poll(popups, { message: `${name} closes on Escape` }).toBe(before);
      if (!(await button.evaluate((one) => one === document.activeElement))) {
        failed.push(`${name}: the focus did not come back`);
      }
      tried += 1;
    }
  };
  await menus("Script");
  for (const place of ["Data", "Plots", "Paper", "Help"]) {
    if (place === "Paper") {
      await page.evaluate(() => localStorage.removeItem("zemp-scratch-paper"));
    }
    await press(places(page).getByRole("button", { name: place }));
    if (place === "Paper") {
      await expect(page.getByTestId("paper-pages")).toHaveText(/pages?$/, { timeout: 60_000 });
    }
    await menus(place);
  }
  await press(places(page).getByRole("button", { name: "All projects" }));
  await menus("Projects");
  expect(failed).toEqual([]);
  // The audit counted fourteen on the screens it walked; none has been taken away.
  expect(tried).toBeGreaterThanOrEqual(10);
});
