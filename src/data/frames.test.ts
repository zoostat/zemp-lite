import { describe, expect, it } from "vitest";
import {
  chosenFrame,
  frameGroups,
  frameKey,
  framesCount,
  framesHead,
  framesOffered,
  keptAs,
  keptFor,
  ofFrameKey,
  type FramesOf,
} from "./frames";
import { typeInWords } from "./properties";
import { begin, type Run } from "../output/run";
import type { FrameInfo, StatementInfo } from "../engine/messages";
import { readViews, writeViews } from "../app/views";

const MAIN = "scripts/main.zeff";
const PLOTS = "scripts/plots.zeff";
const scripts = ["scripts/instruments.zeff", MAIN, "scripts/paper.zeff", PLOTS];

/** A run of a script at a time of day, whose statements made frames on these lines. */
function ranOf(script: string, clock: string, made: [number, string][]): Run {
  const run = begin(script, "", 0, clock);
  run.info = made.map(
    ([line, name]) =>
      ({
        line,
        end: line,
        kind: "statement",
        name,
        frame: { rows: 1, variables: 1 },
      }) as unknown as StatementInfo,
  );
  return run;
}
const frame = (name: string, rows: number, variables: number): FrameInfo => ({
  name,
  rows,
  variables,
});
/** The Scratch project's two scripts, as they ran: `main.zeff` first, then `plots.zeff`. */
function kept(): Record<string, FramesOf> {
  return {
    [PLOTS]: {
      frames: [frame("wages", 18_201, 12), frame("firms", 400, 4)],
      text: "plots",
      run: ranOf(PLOTS, "10:20", [
        [6, "wages"],
        [20, "firms"],
      ]),
    },
    [MAIN]: {
      frames: [frame("wages", 15_571, 13), frame("y2019", 1_518, 13)],
      text: "main",
      run: ranOf(MAIN, "10:12", [
        [5, "wages"],
        [9, "y2019"],
      ]),
    },
  };
}

describe("the frames of every script's latest run (open decision #298, point 6)", () => {
  it("are grouped by script in the order of the Project pane, each with the time of its run, each frame with its script and its line", () => {
    const groups = frameGroups(scripts, kept());
    expect(groups.map((group) => [group.name, group.clock])).toEqual([
      ["main.zeff", "10:12"],
      ["plots.zeff", "10:20"],
    ]);
    expect(
      groups.flatMap((group) =>
        group.frames.map((one) => [one.script, one.name, one.rows, one.line]),
      ),
    ).toEqual([
      [MAIN, "wages", 15_571, 5],
      [MAIN, "y2019", 1_518, 9],
      [PLOTS, "wages", 18_201, 6],
      [PLOTS, "firms", 400, 20],
    ]);
    // The two `wages` are two frames, each known by its script.
    const keys = groups.flatMap((group) => group.frames.map((one) => one.key));
    expect(new Set(keys).size).toBe(4);
    expect(ofFrameKey(frameKey(PLOTS, "wages"))).toEqual({ script: PLOTS, name: "wages" });
    // A name of 0.3.2's view file has no script.
    expect(ofFrameKey("wages")).toEqual({ script: null, name: "wages" });
    // A script that made no frame, or is no longer in the project, has no group.
    expect(frameGroups([MAIN], kept()).map((group) => group.script)).toEqual([MAIN]);
    expect(frameGroups(scripts, {})).toEqual([]);
  });

  it("show the frame chosen by its key; a name of 0.3.2's file is the page's script's frame first", () => {
    const groups = frameGroups(scripts, kept());
    expect(chosenFrame(groups, frameKey(PLOTS, "wages"), MAIN)?.rows).toBe(18_201);
    // As 0.3.2 named it: the frame of that name of the script on the page, then any script's.
    expect(chosenFrame(groups, "wages", MAIN)?.rows).toBe(15_571);
    expect(chosenFrame(groups, "wages", PLOTS)?.rows).toBe(18_201);
    expect(chosenFrame(groups, "firms", MAIN)?.script).toBe(PLOTS);
    // Nothing chosen, or a frame no longer made: the first of the page's script, or the first.
    expect(chosenFrame(groups, null, PLOTS)?.key).toBe(frameKey(PLOTS, "wages"));
    expect(chosenFrame(groups, frameKey(MAIN, "gone"), null)?.key).toBe(frameKey(MAIN, "wages"));
    expect(chosenFrame([], "wages", MAIN)).toBeNull();
  });

  it("keep what the view file says of a frame under its key, and still read what 0.3.2 said under its name", () => {
    const [wages] = frameGroups(scripts, kept())[0]?.frames ?? [];
    if (wages === undefined) throw new Error("no frame");
    // A file of 0.3.2: the hidden variables under the frame's name alone.
    const before = { wages: ["firm"], y2019: ["age"] };
    expect(keptFor(before, wages)).toEqual(["firm"]);
    // Written again, under its key, the name of 0.3.2 gone and the others kept.
    const after = keptAs(before, wages, ["firm", "age"]);
    expect(after).toEqual({ y2019: ["age"], [frameKey(MAIN, "wages")]: ["firm", "age"] });
    expect(keptFor(after, wages)).toEqual(["firm", "age"]);
    expect(keptAs(after, wages, null)).toEqual({ y2019: ["age"] });
  });

  it("a view file of 0.3.2 (version 6) opens with nothing lost, and is written again at this build's version", () => {
    const file = JSON.stringify({
      version: 6,
      data: {
        frame: "wages",
        variable: "wage",
        hidden: { wages: ["firm"] },
        shown: {
          wages: { where: "year >= 2015", sort: { variable: "wage", desc: true }, search: "" },
        },
      },
    });
    const read = readViews(file);
    expect(read.data).toEqual({
      frame: "wages",
      variable: "wage",
      hidden: { wages: ["firm"] },
      shown: {
        wages: { where: "year >= 2015", sort: { variable: "wage", desc: true }, search: "" },
      },
      // A file of 0.3.2 put no suggestion off: there were none (release 0.4, step 10).
      putOff: {},
      // Nor froze a column: every frame has the usual ones (release 0.4, step 27b).
      frozen: {},
    });
    const groups = frameGroups(scripts, kept());
    const shown = chosenFrame(groups, read.data.frame, MAIN);
    expect(shown?.key).toBe(frameKey(MAIN, "wages"));
    if (shown === null) throw new Error("no frame");
    expect(keptFor(read.data.hidden, shown)).toEqual(["firm"]);
    expect(keptFor(read.data.shown, shown)?.where).toBe("year >= 2015");
    expect((JSON.parse(writeViews(read)) as { version: number }).version).toBe(9);
  });
});

describe("a variable's type in words (open decision #266)", () => {
  const of = (type: string, codes: { code: number; shown: string }[] | null = null) =>
    typeInWords({ type, codes });
  it("says each type as the head of its column says it", () => {
    expect(of("Int")).toBe("whole number");
    expect(of("Int", [{ code: 2010, shown: "2010" }])).toBe("whole number");
    expect(
      of("Int", [
        { code: 0, shown: "male" },
        { code: 1, shown: "female" },
      ]),
    ).toBe("labelled");
    expect(of("Float")).toBe("decimal");
    expect(of("Category")).toBe("category");
    expect(of("Date")).toBe("date");
    expect(of("Str")).toBe("text");
    expect(of("Bool")).toBe("true or false");
    expect(of("Duration")).toBe("Duration");
  });
});

describe("Open frame ▾, and the count beside it (release 0.5, step 10; open decision #476, point 3)", () => {
  it("lists each frame by its name, with its size and its line at its end, under its script and the time of its run", () => {
    const groups = frameGroups(scripts, kept());
    expect(groups.flatMap(framesOffered)).toEqual([
      {
        id: frameKey(MAIN, "wages"),
        name: "wages",
        note: "15,571 × 13, line 5",
        group: "main.zeff, run at 10:12",
      },
      {
        id: frameKey(MAIN, "y2019"),
        name: "y2019",
        note: "1,518 × 13, line 9",
        group: "main.zeff, run at 10:12",
      },
      {
        id: frameKey(PLOTS, "wages"),
        name: "wages",
        note: "18,201 × 12, line 6",
        group: "plots.zeff, run at 10:20",
      },
      {
        id: frameKey(PLOTS, "firms"),
        name: "firms",
        note: "400 × 4, line 20",
        group: "plots.zeff, run at 10:20",
      },
    ]);
  });

  it("leaves the line out where the run does not say it", () => {
    const of = kept()[MAIN]!;
    of.run.info = [];
    expect(framesOffered(frameGroups([MAIN], { [MAIN]: of })[0]!)[0]!.note).toBe("15,571 × 13");
  });

  it("counts the frames of every script, and says of how many scripts", () => {
    const groups = frameGroups(scripts, kept());
    expect(framesCount(groups)).toBe("4 frames");
    expect(framesHead(groups)).toBe("4 frames from 2 scripts");
    const one = [{ ...groups[0]!, frames: groups[0]!.frames.slice(0, 1) }];
    expect(framesCount(one)).toBe("1 frame");
    expect(framesHead(one)).toBe("1 frame from 1 script");
  });
});
