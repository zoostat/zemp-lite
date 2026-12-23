// The pictures of the notation as the app draws them (release 0.4.1, step 16b): the file the
// build made is read, a piece's picture found, and its measures worked out for the room it is
// drawn in.
import { describe, expect, it } from "vitest";
import { drawn, pictureOf, read, type Picture } from "./pictures";

const SVG =
  '<svg viewBox="0 0 22 11" xmlns="http://www.w3.org/2000/svg"><path d="M 0 0h 22"/></svg>';
const FILE = JSON.stringify({
  typst: "0.15.1",
  size: 11,
  pictures: {
    "line:hat(x)": { w: 22, h: 11, base: 8.8, svg: SVG },
    "apart:y &= a \\ &= b": { w: 33, h: 22, base: null, svg: SVG },
  },
});

describe("the file of the pictures", () => {
  it("is read as the build made it", () => {
    const all = read(FILE);
    expect(all?.typst).toBe("0.15.1");
    expect(all?.size).toBe(11);
    expect(Object.keys(all?.pictures ?? {})).toEqual(["line:hat(x)", "apart:y &= a \\ &= b"]);
  });

  it("is refused where it is not that file", () => {
    expect(read("not a file of pictures")).toBeNull();
    expect(read("null")).toBeNull();
    expect(read('{"typst":"0.15.1","size":11}')).toBeNull();
    expect(read('{"typst":"0.15.1","size":0,"pictures":{}}')).toBeNull();
    // A picture that is no picture: no width, or what is not Typst's SVG.
    const one = (picture: unknown) =>
      read(JSON.stringify({ typst: "0.15.1", size: 11, pictures: { "line:x": picture } }));
    expect(one({ w: 0, h: 11, base: 1, svg: SVG })).toBeNull();
    expect(one({ w: 5, h: 11, base: 1, svg: "<script>" })).toBeNull();
    expect(one({ w: 5, h: 11, svg: SVG })).toBeNull();
    expect(one({ w: 5, h: 11, base: null, svg: SVG })).not.toBeNull();
  });
});

describe("the picture of a piece", () => {
  const all = read(FILE);

  it("is found by how it is set and by its text, however the text is spaced", () => {
    expect(pictureOf(all, false, "hat(x)")?.w).toBe(22);
    expect(pictureOf(all, true, "y &= a \\\n  &= b")?.w).toBe(33);
    expect(pictureOf(all, true, "hat(x)")).toBeNull();
    expect(pictureOf(all, false, "hat(y)")).toBeNull();
  });

  it("is none before the pictures are here", () => {
    expect(pictureOf(null, false, "hat(x)")).toBeNull();
  });
});

describe("a picture as it is drawn", () => {
  const all = read(FILE);
  const hat = pictureOf(all, false, "hat(x)") as Picture;
  const lines = pictureOf(all, true, "y &= a \\ &= b") as Picture;

  it("has its measures in ems of the letters it was set in, and is set down to its line", () => {
    expect(drawn(hat, 11, { letters: 14 })).toEqual({
      letters: 14,
      width: "2.000em",
      height: "1.000em",
      lowered: "-0.200em",
      shape: `url("data:image/svg+xml,${encodeURIComponent(SVG)}")`,
    });
    // A piece set apart stands on no line.
    expect(drawn(lines, 11, { letters: 14 }).lowered).toBe("0");
  });

  it("is drawn smaller where it would be higher or wider than its room, and never larger", () => {
    // 22 points high at 11: two ems, 28 pixels at 14, into a room of 20 pixels.
    expect(drawn(lines, 11, { letters: 14, high: 20 }).letters).toBe(10);
    expect(drawn(lines, 11, { letters: 14, high: 40 }).letters).toBe(14);
    // 33 points wide: three ems, 42 pixels at 14, into 30.
    expect(drawn(lines, 11, { letters: 14, wide: 30 }).letters).toBe(10);
    expect(drawn(lines, 11, { letters: 14, high: 20, wide: 21 }).letters).toBe(7);
  });

  it("is drawn from one address however often it is drawn", () => {
    expect(drawn(hat, 11, { letters: 14 }).shape).toBe(drawn(hat, 11, { letters: 9 }).shape);
    expect(drawn(hat, 11, { letters: 14 }).shape).not.toContain("<");
    expect(drawn(hat, 11, { letters: 14 }).shape).not.toContain('"<');
  });
});
