// Past runs (release 0.5, step 25; open decision #247, K7): the runs the engine has recorded
// in the project, the latest first; of the run chosen, its record as `zeff runs show` gives
// it, what it printed under the statements that printed it, and how it differs from the run
// before it of the same script, as `zeff runs diff` says. Reached from Projects ▾, from the
// list of commands and from the run's facts. Three runs, one opened, two compared.
import type { Locator, Page } from "@playwright/test";
import { expect, ownProject, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const FIRST = "seed(1)\nlet u = dist.normal(0, 1).draw(3)\nprint(u)\n";
const SECOND = 'seed(2)\nlet u = dist.normal(0, 1).draw(3)\nprint(u)\nwarn("take care")\n';
/** The second with a file that is not there read at its end: the run stops at line 5. */
const THIRD = `${SECOND}let w = import("data/none.csv")\n`;

const past = (page: Page) => page.getByRole("dialog", { name: "Past runs" });
const rows = (page: Page) => past(page).getByTestId("past-list").getByRole("button");
const act = (page: Page, name: string) => past(page).getByRole("button", { name, exact: true });
const BEGAN = /^\d{1,2} [A-Z][a-z]+(?: \d{4})? at \d\d:\d\d:\d\d$/;

/** Put a text in the script, run the whole of it, and wait for the foot to name the run. */
async function runs(page: Page, press: Press, text: string, number: number): Promise<void> {
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^\\s*Run ${number}\\b`), {
    timeout: 45_000,
  });
  await expect(page.getByRole("status")).toHaveText(/^(done|ended with exit code \d)$/, {
    timeout: 45_000,
  });
}

async function fromCommands(page: Page): Promise<void> {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("past runs");
  await page.keyboard.press("Enter");
  await expect(past(page)).toBeVisible();
}

test("Past runs lists the runs the latest first, and of the one chosen opens its record, what it printed and its comparison with the run before", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);

  // Before any run: from Projects ▾, the window says that there is none, and why each
  // button is off.
  await press(page.getByRole("button", { name: "Projects ▾" }));
  await press(page.getByRole("menuitem", { name: "Past runs" }));
  await expect(past(page).getByRole("heading", { level: 2 })).toHaveText("Past runs");
  await expect(past(page).getByTestId("past-about")).toHaveText(
    "from the run records of this project",
  );
  await expect(past(page).getByTestId("past-none")).toHaveText(
    "No run is recorded in this project yet. A run of a whole script leaves a record: press Run, and it is listed here.",
  );
  for (const name of ["Open its output", "Its record", "Compare with the run before"]) {
    await expect(act(page, name)).toBeDisabled();
    await expect(act(page, name)).toHaveAttribute("title", "Choose a run first");
  }
  await page.keyboard.press("Escape");
  await expect(past(page)).toHaveCount(0);

  // Three runs of the script: a seed, another seed with a warning, and one that stops.
  await runs(page, press, FIRST, 1);
  await runs(page, press, SECOND, 2);
  await runs(page, press, THIRD, 3);

  // From the list of commands: three rows, the latest first and chosen.
  await fromCommands(page);
  await expect(rows(page)).toHaveCount(3);
  for (const at of [0, 1, 2]) {
    await expect(rows(page).nth(at).locator(".began")).toHaveText(BEGAN);
    await expect(rows(page).nth(at).locator(".script")).toHaveText(/^scripts\/\S+\.zeff$/);
    await expect(rows(page).nth(at).locator(".took")).toHaveText(/^\d+(\.\d+)? (ms|s)$/);
    await expect(rows(page).nth(at).locator(".engine")).toHaveText("Zeff 0.11.0");
  }
  // The statement that failed began, so the engine counts it among those that ran.
  await expect(rows(page).nth(0).locator(".went")).toHaveText(
    "5 statements, 1 warning, 1 error, stopped at line 5 (Z0715)",
  );
  await expect(rows(page).nth(1).locator(".went")).toHaveText("4 statements, 1 warning");
  await expect(rows(page).nth(2).locator(".went")).toHaveText("3 statements");
  await expect(rows(page).nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page).nth(1)).toHaveAttribute("aria-pressed", "false");

  // The latest run opened: what it printed, under the statements of the script as it ran.
  await expect(act(page, "Open its output")).toBeEnabled();
  await press(act(page, "Open its output"));
  await expect(past(page).getByRole("heading", { level: 2 })).toHaveText("What a run printed");
  await expect(past(page).getByTestId("past-about")).toHaveText(
    /^scripts\/\S+\.zeff, the run of \d{1,2} [A-Z][a-z]+(?: \d{4})? at \d\d:\d\d:\d\d, as it was then\. Nothing is run again$/,
  );
  const output = past(page).getByTestId("past-output");
  await expect(output.locator("pre.source")).toHaveText([
    "seed(2)",
    "let u = dist.normal(0, 1).draw(3)",
    "print(u)",
    'warn("take care")',
    'let w = import("data/none.csv")',
  ]);
  await expect(output.locator("pre.out")).toHaveCount(1);
  await expect(output.locator("pre.out")).toHaveText(/^Column<Float>: 3 values\n/);
  await expect(output.locator("pre.said").first()).toHaveText(/^warning: take care/);
  await expect(output.locator("pre.said").last()).toHaveText(/^error\[Z\d{4}\]|^error/);
  await expect(past(page).getByTestId("past-changed")).toHaveCount(0);
  // Escape goes back to the list, and the run is still the one chosen.
  await page.keyboard.press("Escape");
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toHaveAttribute("aria-pressed", "true");

  // The run before it, chosen: its record, in the engine's words.
  await press(rows(page).nth(1));
  await expect(rows(page).nth(1)).toHaveAttribute("aria-pressed", "true");
  await press(act(page, "Its record"));
  await expect(past(page).getByRole("heading", { level: 2 })).toHaveText("The record of a run");
  const record = past(page).getByTestId("past-text");
  await expect(record).toHaveText(/^run \S+ of scripts\/\S+\.zeff\n {2}began {4}\d{1,2} [A-Z]/);
  await expect(record).toContainText("ended    at its end (exit code 0)");
  await expect(record).toContainText("engine   Zeff 0.11.0, built from source for web");
  await expect(record).toContainText("seeds (1 seed)\n  2 from statement 1, set by the script");
  await expect(record).toContainText("warning at line 4: take care");
  await expect(record).toContainText("statements (4 statements)");
  await press(act(page, "Back to the runs"));

  // It has let go what it printed, the third run having taken its place.
  await expect(act(page, "Open its output")).toBeDisabled();
  await expect(act(page, "Open its output")).toHaveAttribute(
    "title",
    /^A later run of scripts\/\S+\.zeff took its place, and the engine keeps what the last run printed$/,
  );

  // Compared with the run before it of the same script: the seed, and the warning.
  await expect(act(page, "Compare with the run before")).toHaveAttribute(
    "title",
    "With the run before it of the same script",
  );
  await press(act(page, "Compare with the run before"));
  await expect(past(page).getByRole("heading", { level: 2 })).toHaveText("Two runs compared");
  const compared = past(page).getByTestId("past-text");
  await expect(compared).toHaveText(/^run \S+ against run \S+, both of scripts\/\S+\.zeff\n/);
  await expect(compared).toContainText(
    "The seeds were 1 (set at statement 1), then 2 (set at statement 1).",
  );
  await expect(compared).toContainText("The second run alone said warning at line 4: take care");
  await page.keyboard.press("Escape");

  // The first run has none before it.
  await press(rows(page).nth(2));
  await expect(act(page, "Compare with the run before")).toBeDisabled();
  await expect(act(page, "Compare with the run before")).toHaveAttribute(
    "title",
    /^There is no earlier run of scripts\/\S+\.zeff to compare with$/,
  );
  await expect(act(page, "Its record")).toBeEnabled();

  // What a run record holds: the page of the guide.
  await press(act(page, "What a run record holds"));
  await expect(past(page)).toHaveCount(0);
  await expect(page.getByTestId("help-title")).toHaveText("Past runs");
});

test("the run's facts lead to Past runs, and a run whose script has changed since names its statements by their lines", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await runs(page, press, SECOND, 1);

  // The run's facts: the sentence that promised run records is gone, and the way is there.
  await press(page.getByTestId("foot-run"));
  const facts = page.getByRole("dialog").filter({ has: page.getByTestId("facts-past-runs") });
  await expect(facts).toContainText(
    "A run of the whole script leaves a record in the project, with its seeds, its warnings and the files it read and wrote.",
  );
  await expect(facts).not.toContainText("come with Zeff");
  await press(page.getByTestId("facts-past-runs"));
  await expect(past(page)).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(past(page)).toHaveCount(0);

  // The script edited, and not run: the run's output is still there, by the lines it had.
  const edited = `// a line put first\n${SECOND}`;
  await write(page, edited);
  await expect.poll(() => scriptText(page)).toBe(edited);
  await fromCommands(page);
  await expect(rows(page)).toHaveCount(1);
  await press(act(page, "Open its output"));
  await expect(past(page).getByTestId("past-changed")).toHaveText(
    "The script has changed since this run, so each statement is named by the lines it had then, and only those that printed or said something are listed.",
  );
  const output = past(page).getByTestId("past-output");
  await expect(output.locator("pre.source")).toHaveCount(0);
  await expect(output.getByRole("heading", { level: 3 })).toHaveText(["line 3", "line 4"]);
  await expect(output.locator("pre.out")).toHaveText(/^Column<Float>: 3 values\n/);
  // Closed by its button.
  await press(act(page, "Close"));
  await expect(past(page)).toHaveCount(0);
});
