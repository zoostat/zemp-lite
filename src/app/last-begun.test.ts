// Only the reading begun last is shown (release 0.5, step 6): seen in a browser test, where
// a reading of the list of projects begun before a project was deleted ended after the one
// that followed the deletion, and showed the project again.
import { describe, expect, it } from "vitest";
import { lastBegun } from "./last-begun";

/** Readings that end when the test says, each with what it then gives. */
function readings<T>() {
  const ends: ((value: T) => void)[] = [];
  const fails: ((why: Error) => void)[] = [];
  const read = () =>
    new Promise<T>((end, fail) => {
      ends.push(end);
      fails.push(fail);
    });
  return { read, ends, fails };
}

describe("a reading asked for again before it has ended", () => {
  it("shows each reading that ends before the next begins", async () => {
    const { read, ends } = readings<string[]>();
    const shown: string[][] = [];
    const refresh = lastBegun(read, (rows) => shown.push(rows));
    const first = refresh();
    ends[0]!(["Scratch"]);
    await first;
    const second = refresh();
    ends[1]!([]);
    await second;
    expect(shown).toEqual([["Scratch"], []]);
  });

  it("does not show a reading that ends after a later one began: the project deleted stays gone", async () => {
    const { read, ends } = readings<string[]>();
    const shown: string[][] = [];
    const refresh = lastBegun(read, (rows) => shown.push(rows));
    // Begun after an export, while the project was there; then the project is deleted, and
    // the list read again. The second reading ends first.
    const afterExport = refresh();
    const afterDelete = refresh();
    ends[1]!([]);
    await afterDelete;
    expect(shown).toEqual([[]]);
    ends[0]!(["Scratch"]);
    await afterExport;
    expect(shown).toEqual([[]]);
  });

  it("shows the last begun even where it ends first of three, and none of the others", async () => {
    const { read, ends } = readings<number>();
    const shown: number[] = [];
    const refresh = lastBegun(read, (value) => shown.push(value));
    const all = [refresh(), refresh(), refresh()];
    ends[2]!(3);
    ends[0]!(1);
    ends[1]!(2);
    await Promise.all(all);
    expect(shown).toEqual([3]);
  });

  it("leaves a failure to the caller and shows nothing for it; the next reading is shown", async () => {
    const { read, ends, fails } = readings<number>();
    const shown: number[] = [];
    const refresh = lastBegun(read, (value) => shown.push(value));
    const first = refresh();
    fails[0]!(new Error("the folder is gone"));
    await expect(first).rejects.toThrow("the folder is gone");
    expect(shown).toEqual([]);
    const second = refresh();
    ends[1]!(7);
    await second;
    expect(shown).toEqual([7]);
  });
});
