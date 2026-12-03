// The dot before a note (release 0.3.2, step 14; open decision #247, K5): the kind of what a
// statement made, and the four colours, each apart from the accent, from the teal of a
// function's name, from the colours of state and from the other three, in both themes.
import { describe, expect, it } from "vitest";
import { contrast, TOKENS, type ThemeName, type Token } from "../theme/tokens";
import { DOTS, kindOf } from "./kind";

/** A colour written `#rrggbb` in CIE L*a*b*, by which two colours are told apart as the eye tells them. */
function lab(colour: string): [number, number, number] {
  const linear = [1, 3, 5].map((at) => {
    const unit = parseInt(colour.slice(at, at + 2), 16) / 255;
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const [r, g, b] = linear;
  const curve = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = curve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = curve(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = curve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** How far apart two colours are (CIE76): some 2 is the least the eye sees; 20 is plainly another colour. */
function apart(a: string, b: string): number {
  const [one, two] = [lab(a), lab(b)];
  return Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]);
}

const THEMES: ThemeName[] = ["light", "dark"];
const KINDS = Object.keys(DOTS) as (keyof typeof DOTS)[];
/** What a dot must never be taken for: what can be pressed, a function's name, and a state. */
const OTHERS: Token[] = ["accent", "code-function", "ok", "warning", "error"];
/** The grounds a note stands on: the window, and the soft ground of a note pointed at. */
const GROUNDS: Token[] = ["window", "soft", "softer"];

describe("the kind of what a statement made", () => {
  it("is a frame, a table, a fit or a plot, by the engine's name of its type", () => {
    expect(kindOf("Frame")).toBe("frame");
    expect(kindOf("Table")).toBe("table");
    expect(kindOf("Plot")).toBe("plot");
    for (const fit of ["RegFit", "GlmFit", "IvFit"]) expect(kindOf(fit), fit).toBe("fit");
  });

  it("is none for anything else", () => {
    for (const type of [
      "Float",
      "Int",
      "Str",
      "List<Float>",
      "Mapping<Str, Float>",
      "Nothing",
      "Fit",
      "Outfit",
      "",
    ]) {
      expect(kindOf(type), type).toBeNull();
    }
    expect(kindOf(null)).toBeNull();
  });
});

describe("the four colours of the dots", () => {
  it("are four, one for each kind", () => {
    expect(KINDS).toEqual(["frame", "table", "fit", "plot"]);
    for (const theme of THEMES) {
      expect(new Set(KINDS.map((kind) => TOKENS[DOTS[kind]][theme])).size).toBe(4);
    }
  });

  for (const theme of THEMES) {
    it(`are plainly apart from each other, in the ${theme} theme`, () => {
      for (const one of KINDS) {
        for (const other of KINDS) {
          if (one === other) continue;
          const far = apart(TOKENS[DOTS[one]][theme], TOKENS[DOTS[other]][theme]);
          expect(far, `${one} and ${other}`).toBeGreaterThanOrEqual(20);
        }
      }
    });

    it(`are plainly apart from the accent, the teal of a function's name and the colours of state, in the ${theme} theme`, () => {
      for (const kind of KINDS) {
        for (const other of OTHERS) {
          const far = apart(TOKENS[DOTS[kind]][theme], TOKENS[other][theme]);
          expect(far, `${kind} and ${other}`).toBeGreaterThanOrEqual(20);
        }
      }
    });

    it(`are seen on the note's ground, at 3 to 1 or more, in the ${theme} theme`, () => {
      // A dot is a mark, not text: 3 to 1 is what a mark needs to be seen (WCAG 1.4.11).
      for (const kind of KINDS) {
        for (const ground of GROUNDS) {
          const ratio = contrast(TOKENS[DOTS[kind]][theme], TOKENS[ground][theme]);
          expect(ratio, `${kind} on ${ground}`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }
});
