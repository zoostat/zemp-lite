// A test that reads the studies of the repository through the build's own tool, under Node,
// so it is named `.node.test.ts`.
//
// The list of the example projects as the page has it (release 0.4.1, step 18b; open decision
// #433, as amended): the list the build makes of the studies kept, in the order of their
// places, each with the words the owner approved in the mockup of Zemp Lite 0.5 and with its
// zip's address, size and digest.
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { listOf, recordOf } from "../../tools/studies-lib.mjs";
import { STUDIES, type Study } from "./list";

const root = fileURLToPath(new URL("../../", import.meta.url));

describe("the list of the example projects, as the page has it", () => {
  it("is the list the build makes of the studies kept, each with its zip's address, size and digest", async () => {
    const { list, zips } = await listOf(root);
    const made: Study[] = list;
    expect(STUDIES).toEqual(made);
    for (const study of STUDIES) {
      const zip = zips.get(study.url);
      expect(zip?.length, study.name).toBe(study.bytes);
      const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(zip ?? []));
      expect(
        [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join(""),
        study.name,
      ).toBe(study.sha256);
    }
  });

  it("is the eight studies, in the order the mockup of 0.5 lists them, with its words", () => {
    expect(
      STUDIES.map(({ name, title, question, study, data, licence }) => [
        name,
        title,
        question,
        study,
        data,
        licence,
      ]),
    ).toEqual([
      [
        "cholera",
        "Cholera and the water companies",
        "Was cholera carried by the water?",
        "Snow, 1855",
        "5 printed tables",
        "Public domain",
      ],
      [
        "two-drugs-for-sleep",
        "Two drugs for sleep",
        "Is the second drug better, or was it luck?",
        "Cushny and Peebles, 1905; Student, 1908",
        "11 patients, 3,000 cards",
        "Public domain",
      ],
      [
        "orings",
        "The O-rings of the Challenger",
        "Could the damage in the cold have been foreseen?",
        "Dalal, Fowlkes and Hoadley, 1989",
        "23 flights",
        "CC BY 4.0",
      ],
      [
        "star",
        "Small classes in Tennessee",
        "Do children learn more in a small class?",
        "Project STAR; Krueger, 1999",
        "11,601 pupils",
        "CC0",
      ],
      [
        "working-from-home",
        "Working from home at a call centre",
        "Do people do more work at home, or less?",
        "Bloom, Liang, Roberts and Ying, 2015",
        "249 people, week by week",
        "CC0",
      ],
      [
        "return-to-schooling",
        "The return to schooling",
        "What does a year of school add to the wage?",
        "After Mincer, 1974; made for Zeff, with a known answer",
        "3,653 workers",
        "CC0",
      ],
      [
        "training",
        "What a training course is worth",
        "Does a course raise output when those who take it differ from those who do not?",
        "Made for Zeff, with a known answer",
        "2,400 people",
        "CC0",
      ],
      [
        "engagement",
        "Six statements about work",
        "Do the statements of a questionnaire measure one thing?",
        "Made for Zeff, with a known answer",
        "1,200 people",
        "CC0",
      ],
    ]);
  });

  it("gives each study an address of its own among the built files, named by the head of its digest", () => {
    expect(new Set(STUDIES.map((study) => study.url)).size).toBe(STUDIES.length);
    for (const study of STUDIES) {
      expect(study.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(study.url).toBe(`/assets/study-${study.name}-${study.sha256.slice(0, 10)}.zip`);
      // The keeper knows it by this shape for a file that is fetched only when asked for.
      expect(study.url).toMatch(/^\/assets\/study-[^/]+\.zip$/);
    }
  });

  it("gives each a title that can be a project's name, and no two the same", () => {
    const titles = STUDIES.map((study) => study.title);
    expect(new Set(titles.map((title) => title.toLowerCase())).size).toBe(titles.length);
    for (const title of titles) {
      expect([...title].length, title).toBeLessThanOrEqual(80);
      expect(title.toLowerCase()).not.toBe("scratch");
      // A fresh copy is the title with a number after it, which must fit too.
      expect([...`${title} 99`].length, title).toBeLessThanOrEqual(80);
    }
  });

  it("travels light: working from home, with its thirteen Stata files, under 3.5 MB as its zip, no other study over 600 kB, and the seven others under 1.2 MB together", () => {
    const large = "working-from-home";
    for (const study of STUDIES) {
      expect(study.bytes, study.name).toBeLessThan(study.name === large ? 3_500_000 : 600_000);
      expect(study.bytes, study.name).toBeLessThan(study.unpacked / 2);
      // Its own files, and of its author's record the first page and a run of each script.
      expect(study.files, study.name).toBeGreaterThanOrEqual(20);
    }
    const others = STUDIES.filter((study) => study.name !== large);
    expect(others).toHaveLength(7);
    expect(others.reduce((sum, study) => sum + study.bytes, 0)).toBeLessThan(1_200_000);
  });

  it("gives each the record of its author's runs, one of each script, as a replication package has them", async () => {
    for (const study of STUDIES) {
      const { files, runs, said } = await recordOf(root, study.name);
      expect(said, study.name).toEqual([]);
      const paths = files.map((file) => file.path);
      expect(paths, study.name).toContain("REPLICATION.md");
      expect(runs.length, study.name).toBeGreaterThanOrEqual(3);
      for (const run of runs) expect(paths, study.name).toContain(`.zeff/runs/${run}/run.json`);
    }
  });
});
