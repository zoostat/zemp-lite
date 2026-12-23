// The pictures of the four looks (release 0.4.1, step 17b): the small table the build sets
// for each look is the table the bar writes in that look, so the picture is of what the
// choice writes.
import { expect, test } from "vitest";
import { LOOKS, lookOf, looked } from "./changes";
import { LOOK_TABLES, lookKey, lookPage } from "./looks";
import { readTable, writeTable } from "./table";

test("there is a table to picture for each look the bar offers, in the bar's order", () => {
  expect(Object.keys(LOOK_TABLES)).toEqual(LOOKS.map((one) => one.look));
});

test("each look's table is the one the bar writes when that look is chosen", () => {
  for (const from of LOOKS) {
    const table = readTable(LOOK_TABLES[from.look], 0);
    expect(table, from.look).not.toBeNull();
    if (table === null) continue;
    // It is read as that look, and is written back as it stands.
    expect(lookOf(table)).toBe(from.look);
    expect(writeTable(table, "")).toBe(LOOK_TABLES[from.look]);
    // From any look, choosing another writes that other's table.
    for (const to of LOOKS) {
      expect(writeTable(looked(table, to.look), ""), `${from.look} to ${to.look}`).toBe(
        LOOK_TABLES[to.look],
      );
    }
  }
});

test("a look's picture is kept under its name, and set small as it is written", () => {
  expect(lookKey("three")).toBe("look:three");
  const page = lookPage(LOOK_TABLES.all);
  expect(page.endsWith(`#${LOOK_TABLES.all}`)).toBe(true);
  expect(page).toContain("#set text(size: 5pt");
});
