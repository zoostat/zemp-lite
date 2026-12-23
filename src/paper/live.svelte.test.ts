import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Stand } from "./live-fixture";
import { LivePage, PAUSE, TRY_PAUSE } from "./live.svelte";

const MAIN = "paper/paper.typ";
const TEXT = "= One\nA page.\n#pagebreak()\nTwo.\n";
/** Where a line written at the end of the first page begins. */
const at = TEXT.indexOf("#pagebreak");
/** `TEXT` with a line written at the end of its first page. */
const withLine = (line: string) => `${TEXT.slice(0, at)}${line}\n${TEXT.slice(at)}`;
const encode = (text: string) => new TextEncoder().encode(text);

/** Everything that waits on nothing but what has been answered goes on. */
async function flush(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
}

/** A paper of two pages, set, with both its pages drawn. */
async function opened(text = TEXT, files: Record<string, string> = {}) {
  const module = new Stand();
  const page = new LivePage(
    module,
    (path) => Promise.resolve(files[path] === undefined ? null : encode(files[path])),
    MAIN,
    text,
  );
  await page.settled();
  page.want(0);
  page.want(1);
  await flush();
  const tries = () => module.asked.filter((one) => one.startsWith("try "));
  return { module, page, files, tries };
}

/** Point at a change and wait until it is tried and shown, or refused. */
async function pointed(page: LivePage, text: string, from: number, to: number): Promise<void> {
  page.try(text, from, to);
  await vi.advanceTimersByTimeAsync(TRY_PAUSE);
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a change tried on the page (release 0.4.1, step 16a)", () => {
  it("of ten choices pointed at in quick succession, sets one: the last", async () => {
    const { page, tries } = await opened();
    for (let choice = 0; choice < 10; choice += 1) {
      page.try(withLine(`= Tried ${choice}`), at, at + 9);
      await vi.advanceTimersByTimeAsync(TRY_PAUSE - 20);
    }
    // The pointer has rested on none of them yet.
    expect(tries()).toEqual([]);
    expect(page.trial).toBeNull();
    await vi.advanceTimersByTimeAsync(TRY_PAUSE);
    await flush();
    expect(tries()).toEqual([`try ${MAIN} ${at} ${at + 9}`]);
    expect(page.trial?.text).toBe(withLine("= Tried 9"));
    // The same one pointed at again asks for nothing.
    page.try(withLine("= Tried 9"), at, at + 9);
    await vi.advanceTimersByTimeAsync(TRY_PAUSE);
    await flush();
    expect(tries()).toHaveLength(1);
  });

  it("tries one at a time: of those pointed at while one is being set, only the last is set next", async () => {
    const { module, page, tries } = await opened();
    let release: () => void = () => undefined;
    module.hold = new Promise<void>((resolve) => (release = resolve));
    page.try(withLine("= Tried 0"), at, at + 9);
    await vi.advanceTimersByTimeAsync(TRY_PAUSE);
    await flush();
    expect(tries()).toHaveLength(1);
    for (let choice = 1; choice < 10; choice += 1) {
      page.try(withLine(`= Tried ${choice}`), at, at + 9);
      await vi.advanceTimersByTimeAsync(TRY_PAUSE + 30);
      await flush();
      // Each has waited out its pause, and Typst is still at the first.
      expect(tries()).toHaveLength(1);
      expect(page.trial).toBeNull();
    }
    release();
    await flush();
    // The first came too late to be shown, and of the nine after it the last alone is set.
    expect(tries()).toHaveLength(2);
    expect(page.trial?.text).toBe(withLine("= Tried 9"));
    expect(page.trial?.areas).toEqual([{ page: 0, x: 72, y: 100, width: 100, height: 14 }]);
  });

  it("draws the pages as they would be and leaves the paper's own as they were, and moving away puts them back with nothing set again", async () => {
    const { module, page } = await opened();
    const before = {
      outcome: page.outcome,
      shown: [...page.shown],
      pictures: { ...page.pictures },
    };
    expect(before.shown.every((one) => one !== undefined)).toBe(true);
    const asked = module.asked.length;
    await pointed(page, withLine("= Tried"), at, at + 7);
    const trial = page.trial;
    expect(trial?.ok).toBe(true);
    expect(trial?.pages.map((one) => one.mark)).toEqual([
      "mark:= One\nA page.\n= Tried\n",
      "mark:Two.\n\n",
    ]);
    // The page the change stands on is drawn before the trial is shown, and it is its own
    // page: the second, which the change does not reach, is the paper's own picture.
    expect(page.triedShown.map((one) => one.own)).toEqual([true, true]);
    expect(page.triedShown[0]?.picture).not.toBe(before.shown[0]);
    expect(page.triedShown[1]?.picture).toBe(before.shown[1]);
    // Typst was asked to try the text and for the one page that is new: nothing was set.
    expect(module.asked.slice(asked)).toEqual([`try ${MAIN} ${at} ${at + 7}`, "tried page 0"]);
    // The paper's own state is the very state it had.
    expect(page.outcome).toBe(before.outcome);
    expect(page.shown).toEqual(before.shown);
    expect(page.pictures).toEqual(before.pictures);
    expect(page.busy).toBe(false);

    page.untry();
    await flush();
    expect(page.trial).toBeNull();
    expect(page.triedShown).toEqual([]);
    expect(page.outcome).toBe(before.outcome);
    expect(page.shown).toEqual(before.shown);
    expect(page.pictures).toEqual(before.pictures);
    // The module let the trial go, and that is all: no setting, no page drawn again.
    expect(module.asked.slice(asked)).toEqual([
      `try ${MAIN} ${at} ${at + 7}`,
      "tried page 0",
      "untry",
    ]);
    // Moving away from nothing asks for nothing.
    page.untry();
    await flush();
    expect(module.asked.slice(asked)).toHaveLength(3);
  });

  it("a choice pointed at and left before it is tried is never tried", async () => {
    const { page, tries } = await opened();
    page.try(withLine("= Tried"), at, at + 7);
    await vi.advanceTimersByTimeAsync(TRY_PAUSE - 10);
    page.untry();
    await vi.advanceTimersByTimeAsync(TRY_PAUSE * 3);
    await flush();
    expect(tries()).toEqual([]);
    expect(page.trial).toBeNull();
  });

  it("a change written as it was tried stays on the pages until the paper is set from it, and its picture is the paper's", async () => {
    const { module, page } = await opened();
    const text = withLine("= Tried");
    await pointed(page, text, at, at + 7);
    const picture = page.triedShown[0]?.picture;
    expect(picture).toBeDefined();
    expect(page.triedWritten).toBe(false);
    // The click writes the text that was tried.
    page.edit(text);
    expect(page.trial?.text).toBe(text);
    // It is a trial no more, though its pages stay.
    expect(page.triedWritten).toBe(true);
    // The menu closing takes nothing away.
    page.untry();
    expect(page.trial?.text).toBe(text);
    expect(page.triedShown[0]?.picture).toBe(picture);
    await vi.advanceTimersByTimeAsync(PAUSE);
    await flush();
    // The paper is set from it: the trial is gone, and its page is the paper's page, the
    // very picture, with no page asked of Typst again.
    expect(page.trial).toBeNull();
    expect(page.triedWritten).toBe(false);
    expect(page.outcome?.text).toBe(text);
    expect(page.outcome?.pages[0]?.mark).toBe("mark:= One\nA page.\n= Tried\n");
    expect(page.shown[0]).toBe(picture);
    expect(page.pictures["mark:= One\nA page.\n= Tried\n"]).toBe(picture);
    expect(module.asked.filter((one) => one.startsWith("page "))).toEqual(["page 0", "page 1"]);
    expect(module.asked.filter((one) => one === "untry")).toHaveLength(1);
  });

  it("anything else typed takes the trial away at once, and what waited to be tried is forgotten", async () => {
    const { page, tries } = await opened();
    await pointed(page, withLine("= Tried"), at, at + 7);
    expect(page.trial).not.toBeNull();
    page.edit(`${TEXT}More.\n`);
    expect(page.trial).toBeNull();
    expect(page.triedShown).toEqual([]);
    // One pointed at, and then a key before it is tried.
    await vi.advanceTimersByTimeAsync(PAUSE);
    await flush();
    page.try(withLine("= Other"), at, at + 7);
    page.edit(`${TEXT}More, and more.\n`);
    await vi.advanceTimersByTimeAsync(PAUSE + TRY_PAUSE);
    await flush();
    expect(tries()).toHaveLength(1);
    expect(page.trial).toBeNull();
    expect(page.outcome?.text).toBe(`${TEXT}More, and more.\n`);
  });

  it("a text just typed is set before a change is tried on it", async () => {
    const { module, page } = await opened();
    const typed = `${TEXT}More.\n`;
    page.edit(typed);
    const tried = `${typed}= Tried\n`;
    page.try(tried, typed.length, typed.length + 7);
    await vi.advanceTimersByTimeAsync(TRY_PAUSE);
    await flush();
    // The pause of the typing is not over: nothing is tried yet.
    expect(module.asked.filter((one) => one.startsWith("try "))).toEqual([]);
    await vi.advanceTimersByTimeAsync(PAUSE);
    await flush();
    const order = module.asked.filter((one) => one === "set" || one.startsWith("try "));
    expect(order).toEqual(["set", "set", `try ${MAIN} ${typed.length} ${typed.length + 7}`]);
    expect(page.outcome?.text).toBe(typed);
    expect(page.trial?.text).toBe(tried);
  });

  it("a change Typst refuses has no pages: the paper's own stay, with what Typst said", async () => {
    const { page } = await opened();
    const shown = [...page.shown];
    await pointed(page, withLine("#nosuch()"), at, at + 9);
    expect(page.trial?.ok).toBe(false);
    expect(page.trial?.pages).toEqual([]);
    expect(page.trial?.said[0]?.message).toBe("unknown variable: nosuch");
    expect(page.triedShown).toEqual([]);
    expect(page.shown).toEqual(shown);
    // A file the project does not hold is named.
    await pointed(page, withLine('#include "tables/none.typ"'), at, at + 26);
    expect(page.trial?.ok).toBe(false);
    expect(page.trial?.absent).toEqual(["paper/tables/none.typ"]);
  });

  it("is tried again where the paper is set again under it: a run wrote a file the paper reads", async () => {
    const text = `#include "fit.typ"\n${TEXT}`;
    const { page, files, tries } = await opened(text, { "paper/fit.typ": "A table." });
    const from = text.length;
    await pointed(page, `${text}= Tried\n`, from, from + 7);
    expect(page.trial?.pages[0]?.mark).toBe("mark:A table.\n\n= One\nA page.\n");
    expect(tries()).toHaveLength(1);
    files["paper/fit.typ"] = "A new table.";
    page.wrote(["paper/fit.typ"]);
    await flush();
    // The paper is set from the file as it now is, and the trial is still the one shown,
    // until the change has been tried on the paper as it now is.
    expect(page.outcome?.pages[0]?.mark).toBe("mark:A new table.\n\n= One\nA page.\n");
    expect(page.trial).not.toBeNull();
    await vi.advanceTimersByTimeAsync(TRY_PAUSE);
    await flush();
    expect(tries()).toHaveLength(2);
    expect(page.trial?.pages[0]?.mark).toBe("mark:A new table.\n\n= One\nA page.\n");
    expect(page.trial?.pages[1]?.mark).toBe("mark:Two.\n= Tried\n\n");
  });

  it("asks for a page of the trial that comes near the view, once, and keeps what was drawn there until it comes", async () => {
    const { module, page } = await opened();
    // A change on the second page: the first is the paper's own.
    const text = `${TEXT}= Tried\n`;
    await pointed(page, text, TEXT.length, TEXT.length + 7);
    expect(page.triedShown.map((one) => one.own)).toEqual([true, true]);
    // Another, on the first page this time: the second page is the paper's own again.
    await pointed(page, withLine("= Tried"), at, at + 7);
    expect(page.triedShown.map((one) => one.own)).toEqual([true, true]);
    expect(page.triedShown[1]?.picture).toBe(page.shown[1]);
    page.want(0);
    page.want(1);
    await flush();
    expect(module.asked.filter((one) => one.startsWith("tried page"))).toEqual([
      "tried page 1",
      "tried page 0",
    ]);
  });

  it("is gone with the paper, and nothing is tried for a paper that is left", async () => {
    const { page, tries } = await opened();
    await pointed(page, withLine("= Tried"), at, at + 7);
    page.close();
    expect(page.trial).toBeNull();
    expect(page.triedShown).toEqual([]);
    page.try(withLine("= Other"), at, at + 7);
    await vi.advanceTimersByTimeAsync(TRY_PAUSE * 2);
    await flush();
    expect(tries()).toHaveLength(1);
  });
});

describe("the cells of a table on the pages (release 0.4.1, step 17b)", () => {
  const TABLE = "= One\nA page.\n#figure(\n  table(\n    columns: 2,\n    [a], [b],\n  ),\n)\n";
  const table = TABLE.indexOf("table(");

  it("are found for a text without the paper being set again or a trial being touched", async () => {
    const { module, page } = await opened(TABLE);
    const sets = module.asked.filter((one) => one === "set").length;
    const outcome = page.outcome;
    const cells = await page.cells(TABLE, table);
    expect(cells.map((cell) => [cell.page, cell.column, cell.row])).toEqual([
      [0, 0, 0],
      [0, 1, 0],
    ]);
    expect(module.asked.filter((one) => one === "set")).toHaveLength(sets);
    expect(page.outcome).toBe(outcome);
    expect(page.trial).toBeNull();
  });

  it("are none where no table begins there, where the module fails, and for a paper that is left", async () => {
    const { module, page } = await opened(TABLE);
    expect(await page.cells(TABLE, 0)).toEqual([]);
    module.cells = () => Promise.reject(new Error("the worker is gone"));
    expect(await page.cells(TABLE, table)).toEqual([]);
    const again = await opened(TABLE);
    again.page.close();
    const asked = again.module.asked.length;
    expect(await again.page.cells(TABLE, table)).toEqual([]);
    expect(again.module.asked).toHaveLength(asked);
  });
});
