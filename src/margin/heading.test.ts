import { describe, expect, it } from "vitest";
import { LONGEST, headingOf, lastCall } from "./heading";

describe("the heading of a result", () => {
  it("is the name the statement binds", () => {
    expect(headingOf("let m1 = wages.reg(lwage ~ educ)", "m1")).toBe("m1");
    expect(headingOf("let f = frame(x = [2, 5, 7])", "f")).toBe("f");
  });

  it("is, with no name bound, the function the statement calls last", () => {
    // The owner's script of 29 November 2026 (open decision #255).
    expect(headingOf("type_of(f)", null)).toBe("type_of");
    expect(headingOf("f.mean(x)", null)).toBe("mean");
    expect(headingOf("f.sd(x)", null)).toBe("sd");
    // A chain: its last method; over several lines too.
    expect(headingOf("wages.where(year > 2012).summary(lwage)", null)).toBe("summary");
    expect(headingOf("wages\n    .where(year >= 2012 && age >= 25)\n    .n_rows()", null)).toBe(
      "n_rows",
    );
    // A call around another: the outer one, which is called last.
    expect(headingOf("print(mean([1, 2, 3]))", null)).toBe("print");
    expect(headingOf("report([m1, m2, m3])", null)).toBe("report");
    // A function handed to another is not the one called last.
    expect(headingOf("xs.map(fn(x) x + 1)", null)).toBe("map");
  });

  it("is the statement itself where it calls nothing, cut short where it is long", () => {
    expect(headingOf("xs[1]", null)).toBe("xs[1]");
    expect(headingOf("xs[2..5]", null)).toBe("xs[2..5]");
    expect(headingOf('f["x"][3]', null)).toBe('f["x"][3]');
    expect(headingOf("1 + 1", null)).toBe("1 + 1");
    // Its spaces run together and its comment left out.
    expect(headingOf("xs[1]   // the first", null)).toBe("xs[1]");
    const long = "a_long_name + another_long_name + a_third_long_name + one_more";
    const cut = headingOf(long, null);
    expect([...cut]).toHaveLength(LONGEST);
    expect(cut.endsWith("…")).toBe(true);
    expect(long.startsWith(cut.slice(0, -1))).toBe(true);
    // A statement of exactly the longest length is whole.
    const fits = "x".repeat(LONGEST);
    expect(headingOf(fits, null)).toBe(fits);
  });

  it("is never what the statement printed: the print is not asked for", () => {
    // Nothing of a print goes in: two statements that print the same are headed apart.
    expect(headingOf("f.mean(x)", null)).not.toBe(headingOf("f.median(x)", null));
  });
});

describe("the function a statement calls last", () => {
  it("passes over what stands in brackets, in a text and in a comment", () => {
    expect(lastCall('print("mean(x) is here")')).toBe("print");
    expect(lastCall("f[g(1)]")).toBeNull();
    expect(lastCall("xs[1] // not a call(x)")).toBeNull();
    expect(lastCall("f.mean(x) // then sd(x)")).toBe("mean");
    expect(lastCall("for i in 1..3 {\n    print(i)\n}")).toBeNull();
    expect(lastCall("`odd name`.summary()")).toBe("summary");
  });

  it("is none where a bracket follows no name", () => {
    expect(lastCall("(1 + 2) * 3")).toBeNull();
    expect(lastCall("2(3)")).toBeNull();
    expect(lastCall("")).toBeNull();
  });
});
