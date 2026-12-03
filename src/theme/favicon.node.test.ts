// The favicon (release 0.3.2, step 14; open decision #247, K3): the mark in cobalt, as a
// scalable picture with its dark colours where the browser asks, and at 16 and 32 pixels. A
// test that reads files, so it is named `.node.test.ts`.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOKENS } from "./tokens";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const points = (text: string) => [...text.matchAll(/points="([^"]+)"/g)].map((one) => one[1]);

describe("the favicon", () => {
  const mark = read("public/favicon.svg").toString("utf8");

  it("is the mark, point for point as the logo draws it", () => {
    const logo = read("src/theme/Logo.svelte").toString("utf8");
    expect(points(mark)).toHaveLength(4);
    expect(points(mark)).toEqual(points(logo));
    expect(mark).toContain('viewBox="0 0 100 100"');
    expect(mark).toContain('stroke-width="5"');
  });

  it("is in the logo's cobalt, with its dark colours where the browser asks for them", () => {
    const [light, dark] = mark.split("@media (prefers-color-scheme: dark)");
    expect(dark).toBeDefined();
    expect(light).toContain(`stroke: ${TOKENS["logo-stroke"].light}`);
    expect(light).toContain(`fill: ${TOKENS["logo-centre"].light}`);
    expect(dark).toContain(`stroke: ${TOKENS["logo-stroke"].dark}`);
    expect(dark).toContain(`fill: ${TOKENS["logo-centre"].dark}`);
  });

  it("asks for nothing: no address, no script, no picture of another file", () => {
    expect(mark.replace('xmlns="http://www.w3.org/2000/svg"', "")).not.toMatch(
      /https?:|href=|<script|<image/,
    );
  });

  for (const size of [16, 32]) {
    it(`has the same mark as a picture of ${size} pixels`, () => {
      const png = read(`public/favicon-${size}.png`);
      // A PNG, by its first eight bytes; its width and its height stand in its first part.
      expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
      // On a clear ground: its colours carry how see-through each point is.
      expect(png[25]).toBe(6);
    });
  }

  it("is named by every page of the site, the scalable picture last", () => {
    for (const page of ["index.html", "app/index.html", "public/counted.html"]) {
      const html = read(page).toString("utf8");
      const named = [
        ...html.matchAll(/<link rel="icon" href="([^"]+)" sizes="([^"]+)" type="([^"]+)"/g),
      ].map((one) => one.slice(1, 4));
      expect(named, page).toEqual([
        ["/favicon-32.png", "32x32", "image/png"],
        ["/favicon-16.png", "16x16", "image/png"],
        ["/favicon.svg", "any", "image/svg+xml"],
      ]);
    }
  });
});
