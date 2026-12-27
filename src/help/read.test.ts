// A line of a page's prose in its pieces (`read.ts`): the code it sets between backticks, a
// function named as a call, a code, and in a reference its titles.
import { describe, expect, it } from "vitest";
import { pieces, suggested } from "./read";

describe("a line of prose in its pieces", () => {
  it("sets code apart, a function named as a call, and a code", () => {
    expect(
      pieces("as the base unless `base()` names another, `exper^2` is computed (W1001)."),
    ).toEqual([
      { kind: "text", text: "as the base unless " },
      { kind: "call", text: "base()", name: "base" },
      { kind: "text", text: " names another, " },
      { kind: "code", text: "exper^2" },
      { kind: "text", text: " is computed (" },
      { kind: "coded", text: "W1001" },
      { kind: "text", text: ")." },
    ]);
  });

  it("sets a title apart in a reference alone, where an asterisk is the engine's mark", () => {
    expect(pieces("(2004). *Econometric Theory and Methods*. Oxford.", true)).toEqual([
      { kind: "text", text: "(2004). " },
      { kind: "title", text: "Econometric Theory and Methods" },
      { kind: "text", text: ". Oxford." },
    ]);
    expect(pieces("acos(x) * 180 / PI and x * 2")).toEqual([
      { kind: "text", text: "acos(x) * 180 / PI and x * 2" },
    ]);
  });

  it("gives a line whose backticks do not pair as it is", () => {
    expect(pieces("local xs `xs' 4")).toEqual([{ kind: "text", text: "local xs `xs' 4" }]);
  });

  it("keeps every character but the marks", () => {
    const line = "With `fe:` the effects (Z0802), as `r_squared()` gives.";
    expect(
      pieces(line)
        .map((piece) => piece.text)
        .join(""),
    ).toBe(line.replaceAll("`", ""));
  });

  it("finds the name the engine suggests for one it has not", () => {
    expect(suggested("no function or package is called `lm`. Did you mean `lp`?")).toBe("lp");
    expect(suggested("no function or package is called `nosuch`.")).toBeNull();
  });
});
