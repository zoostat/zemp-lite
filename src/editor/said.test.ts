// Where a name stands in a line of a paper, as a citation or a reference (`@name`) or as a
// label (`<name>`): the places the editor underlines, and writes the nearest name into
// (release 0.4, step 21). The press itself is held in the browser
// (`tests/browser/paper-references.spec.ts`).
import { describe, expect, it } from "vitest";
import { namedIn } from "./said";

const at = (line: string, name: string): string[] =>
  namedIn(line, name).map(
    (place) => `${place.from}-${place.to}:${line.slice(place.from, place.to)}`,
  );

describe("the places of a name in a line", () => {
  it("are after @, and between < and >, each time it stands there", () => {
    expect(at("As @mincr1974 says, see #cite(<mincr1974>) and @mincr1974.", "mincr1974")).toEqual([
      "4-13:mincr1974",
      "31-40:mincr1974",
      "48-57:mincr1974",
    ]);
  });

  it("are not within a longer name, nor where the name stands as plain words", () => {
    expect(
      at("See @tbl-main1 and @tbl-main-b, tbl-main, @tbl-main.x and <tbl-mains>.", "tbl-main"),
    ).toEqual([]);
    // A full stop or a colon that ends the sentence is no part of the name.
    expect(at("See @tbl-main. Then @tbl-main: and @tbl-main, too.", "tbl-main")).toEqual([
      "5-13:tbl-main",
      "21-29:tbl-main",
      "36-44:tbl-main",
    ]);
  });

  it("take a name with signs of its own as it is written", () => {
    expect(at("See @fig:wage.1 here.", "fig:wage.1")).toEqual(["5-15:fig:wage.1"]);
    expect(at("Nothing here.", "x")).toEqual([]);
  });
});
