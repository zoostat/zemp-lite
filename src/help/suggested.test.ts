import { describe, expect, it } from "vitest";
import { suggested } from "./read";

describe("a name the engine suggests", () => {
  it("is read from its sentence that it has no such name", () => {
    // As the released command line of 0.11.0 says them (`zeff help lm`, `zeff help /reg`).
    expect(suggested("no function or package is called `lm`. Did you mean `lp`?")).toBe("lp");
    expect(suggested("no function or package is called `/reg`. Did you mean `reg`?")).toBe("reg");
    // And inside a sentence, as a message of a script has it.
    expect(suggested("no function is called `sumary`; did you mean `summary`?")).toBe("summary");
  });

  it("is none where the sentence suggests nothing, or is no such sentence", () => {
    expect(suggested("no function or package is called `zzzz`")).toBeNull();
    expect(suggested("Did you mean it?")).toBeNull();
    expect(suggested("")).toBeNull();
  });
});
