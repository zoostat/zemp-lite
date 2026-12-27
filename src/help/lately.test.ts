import { describe, expect, it } from "vitest";
import type { Stop } from "./history";
import { LATELY, isRead, keptLately, latelyOf, readNow } from "./lately";

const name = (of: string): Stop => ({ kind: "name", name: of });

describe("the pages of Help read lately (release 0.5, step 12; open decision #387, point 5)", () => {
  it("puts a page read first, and keeps it once where it was read before", () => {
    let lately: Stop[] = [];
    for (const of of ["reg", "glm", "mean"]) lately = readNow(lately, name(of));
    expect(lately).toEqual([name("mean"), name("glm"), name("reg")]);
    // Read again, it moves to the front: the others keep their order.
    expect(readNow(lately, name("reg"))).toEqual([name("reg"), name("mean"), name("glm")]);
    // The page already first leaves the list as it is, the same list.
    expect(readNow(lately, name("mean"))).toBe(lately);
  });

  it("counts a page that is read, and not Home nor a list that leads to pages", () => {
    const read: Stop[] = [
      name("reg"),
      { kind: "name", name: "summary", form: { package: "data", on: "Frame" } },
      { kind: "code", code: "W0201" },
      { kind: "method", name: "Adjustment sets" },
      { kind: "language", name: "Missing values" },
      { kind: "using", page: "the-notes" },
      { kind: "coming" },
    ];
    const lists: Stop[] = [
      { kind: "home" },
      { kind: "packages" },
      { kind: "package", name: "regress" },
      { kind: "codes", family: null },
      { kind: "codes", family: "Z01xx" },
      { kind: "method", name: null },
      { kind: "topic", name: "Causal graphs" },
      { kind: "language", name: null },
      { kind: "using", page: null },
    ];
    expect(read.map(isRead)).toEqual(read.map(() => true));
    expect(lists.map(isRead)).toEqual(lists.map(() => false));
    const lately = [name("reg")];
    for (const list of lists) expect(readNow(lately, list)).toBe(lately);
  });

  it("tells one function of a name from the other, and from the name alone", () => {
    const frame: Stop = { kind: "name", name: "summary", form: { package: "data", on: "Frame" } };
    const result: Stop = {
      kind: "name",
      name: "summary",
      form: { package: "results", on: "Result" },
    };
    const lately = readNow(readNow(readNow([], frame), result), name("summary"));
    expect(lately).toEqual([name("summary"), result, frame]);
  });

  it("forgets the page read longest ago past the number it keeps", () => {
    let lately: Stop[] = [];
    for (let at = 0; at < LATELY + 3; at += 1) lately = readNow(lately, name(`f${at}`));
    expect(lately).toHaveLength(LATELY);
    expect(lately[0]).toEqual(name(`f${LATELY + 2}`));
    expect(lately.at(-1)).toEqual(name("f3"));
  });

  it("is kept with the project as addresses, and read back as it was", () => {
    const lately: Stop[] = [
      { kind: "method", name: "Adjustment sets" },
      { kind: "name", name: "histogram", form: { package: "plot", on: "Frame" } },
      { kind: "code", code: "Z0406" },
      { kind: "language", name: "`for` loops" },
    ];
    const kept = keptLately(lately);
    expect(kept).toEqual([
      "#/help/methods/Adjustment%20sets",
      "#/help/name/histogram/plot/Frame",
      "#/help/code/Z0406",
      "#/help/language/%60for%60%20loops",
    ]);
    expect(latelyOf(kept)).toEqual(lately);
    // Through the project's file, as text.
    expect(latelyOf(JSON.parse(JSON.stringify(kept)))).toEqual(lately);
  });

  it("passes over what a file holds that is not the address of a page read", () => {
    expect(
      latelyOf([
        "#/help/name/reg",
        "#/help",
        "#/help/packages",
        "#/help/topic/Causal%20graphs",
        "#/settings",
        "reg",
        42,
        null,
        { kind: "name", name: "glm" },
        "#/help/name/reg",
        "#/help/code/W0201",
      ]),
    ).toEqual([name("reg"), { kind: "code", code: "W0201" }]);
    for (const none of [undefined, null, "all", 3, { 0: "#/help/name/reg" }]) {
      expect(latelyOf(none)).toEqual([]);
    }
    // A file with more than are kept: the first of them, which were read last.
    const many = Array.from({ length: LATELY + 4 }, (_, at) => `#/help/name/f${at}`);
    expect(latelyOf(many)).toEqual(Array.from({ length: LATELY }, (_, at) => name(`f${at}`)));
  });
});
