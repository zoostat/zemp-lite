// The clock of a reader's project (release 0.5, step 5; Language Reference, section 3.8, the
// row `today()` and `now()`). From Zemp Lite 0.1 to 0.4.1 a reader's project had no clock,
// and `now()`, `today()` and `timer(…)` ended a run as a fault of the engine (Z9001); only
// an example of Help ran them, on its fixed clock. Now a project reads the browser's local
// wall clock, with no zone, afresh at each asking, and Help's examples keep theirs.
//
// The browser of these tests is put at an island fourteen hours ahead of universal time,
// where the day on the wall is another day than the universal one for fourteen hours of the
// twenty-four: a clock read in universal time would be found out.
import type { Page } from "@playwright/test";
import { expect, ownProject, printed, saidOnPage, scriptText, test, write } from "./support";

test.use({ timezoneId: "Pacific/Kiritimati" });

const READY = "engine Zeff 0.11.0 ready";
const SCRIPT = "print(now())\nprint(today())\nlet two = timer(1 + 1)\nprint(now())\n";

/** The time on the browser's wall, with no zone, to the second, as the engine prints a time. */
const wall = (page: Page) =>
  page.evaluate(() => {
    const at = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
    return {
      day,
      time: `${day}T${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`,
      // How far the wall is from universal time, in minutes: fourteen hours ahead here.
      ahead: -at.getTimezoneOffset(),
    };
  });

test("now(), today() and timer() of a project read the day and the time the browser has, and each reading is noted", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
  await expect(page.getByText("saving")).toHaveCount(0);
  const before = await wall(page);
  expect(before.ahead).toBe(14 * 60);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  const after = await wall(page);

  // What was printed: the time, the day, and the time again, of the wall where the browser is.
  const lines = (await printed(page)).trimEnd().split("\n");
  expect(lines.length).toBe(3);
  const [first, day, second] = lines as [string, string, string];
  // (A time is printed to the microsecond where its fraction of a second is not nought.)
  for (const time of [first, second]) {
    expect(time).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{6})?$/);
    const whole = time.slice(0, 19);
    expect(
      whole >= before.time && whole <= after.time,
      `${before.time} ≤ ${whole} ≤ ${after.time}`,
    ).toBe(true);
  }
  expect([before.day, after.day]).toContain(day);
  // Read afresh at each asking: the second reading is not earlier than the first.
  expect(second >= first, `${first} then ${second}`).toBe(true);

  // Each reading is noted with the value read (W0703), in the engine's words, and `timer`
  // says how long its expression took.
  const said = await saidOnPage(page, press);
  expect(said).toContain(`note[W0703]: now() read the clock: ${first} (line 1)`);
  expect(said).toContain(`note[W0703]: today() read the clock: ${day} (line 2)`);
  expect(said).toMatch(/note: elapsed time \d+\.\d{3} s \(line 3\)/);
  expect(said).toContain(`note[W0703]: now() read the clock: ${second} (line 4)`);
  // No fault of the engine is said, as it was until release 0.5.
  expect(said).not.toContain("Z9001");

  // The run's own time of day, at the foot, is by the same wall clock.
  const hour = (time: string) => `${Number(time.slice(11, 13))}:${time.slice(14, 16)}`;
  const foot = (await page.getByTestId("foot-run").textContent()) ?? "";
  expect(
    [hour(before.time), hour(after.time)].some((one) => foot.includes(one)),
    foot,
  ).toBe(true);
});

test("an example of Help prints its fixed day, 1 November 2026, whatever day the browser has", async ({
  page,
}) => {
  await page.goto("/#/help/name/today");
  await expect(page.getByTestId("help-title")).toHaveText("today");
  const examples = page.getByTestId("help-page").getByTestId("example");
  await expect.poll(() => examples.count()).toBeGreaterThan(0);
  // The examples of the page run by themselves; those that read the clock print the day of
  // the examples' clock, and the note of each reading names that day.
  const outputs = async () =>
    (await examples.getByTestId("example-output").allTextContents()).join("\n");
  await expect.poll(outputs, { timeout: 30_000 }).toContain("2026-11-01");
  const here = (await wall(page)).day;
  expect(await outputs()).not.toContain(here);
  expect((await wall(page)).day).not.toBe("2026-11-01");
});
