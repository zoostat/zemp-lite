// The changes of a project's view made before its kept view is read (`early.ts`).
import { describe, expect, it } from "vitest";
import { lay, noteEarly, takeEarly, type Early } from "./early";
import {
  BESIDE_WIDTH,
  LEFT_WIDTH,
  PAGE_SHARE,
  RIGHT_WIDTH,
  readViews,
  usual,
  writeViews,
} from "./views";

function kept(fails = false) {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key: string) => all.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (fails) throw new Error("the record is full");
      all.set(key, value);
    },
  };
}

/** A view the project keeps that is not the usual one in any part a change can touch. */
function keptView() {
  const state = usual();
  state.panes.script = { outline: true, notes: false, help: false };
  state.panes.plots = { about: false };
  state.left.width = 300;
  state.right.width = 400;
  state.beside.width = 500;
  state.paper = { ...state.paper, share: 0.4 };
  state.folded = ["data", "scripts"];
  state.files = "latest";
  state.tabs = ["file:scripts/main.zeff", "view:Data"];
  state.active = "file:scripts/main.zeff";
  return state;
}

describe("a change laid over a view", () => {
  it("changes its own part of the view and nothing else", () => {
    const changes: [Early, (state: ReturnType<typeof usual>) => void][] = [
      [
        { kind: "pane", place: "script", pane: "notes", open: true },
        (state) => (state.panes.script.notes = true),
      ],
      [
        { kind: "pane", place: "script", pane: "help", open: true },
        (state) => (state.panes.script.help = true),
      ],
      [
        { kind: "pane", place: "plots", pane: "about", open: true },
        (state) => (state.panes.plots.about = true),
      ],
      [{ kind: "width", of: "left", width: 222 }, (state) => (state.left.width = 222)],
      [{ kind: "width", of: "right", width: 333 }, (state) => (state.right.width = 333)],
      [{ kind: "width", of: "beside", width: 498 }, (state) => (state.beside.width = 498)],
      [{ kind: "share", share: 0.55 }, (state) => (state.paper.share = 0.55)],
      [
        { kind: "fold", path: "paper", folded: true },
        (state) => (state.folded = ["data", "scripts", "paper"]),
      ],
      [{ kind: "fold", path: "data", folded: false }, (state) => (state.folded = ["scripts"])],
      [{ kind: "files", view: "tree" }, (state) => (state.files = "tree")],
    ];
    for (const [change, expected] of changes) {
      const state = keptView();
      lay(state, change);
      const wanted = keptView();
      expected(wanted);
      expect(state, JSON.stringify(change)).toEqual(wanted);
    }
  });

  it("brings a width and a share within their limits, as a drag does", () => {
    const state = keptView();
    lay(state, { kind: "width", of: "left", width: 5 });
    lay(state, { kind: "width", of: "right", width: 5000 });
    lay(state, { kind: "width", of: "beside", width: 301.4 });
    lay(state, { kind: "share", share: 7 });
    expect(state.left.width).toBe(LEFT_WIDTH.least);
    expect(state.right.width).toBe(RIGHT_WIDTH.most);
    expect(state.beside.width).toBe(301);
    expect(state.beside.width).toBeGreaterThanOrEqual(BESIDE_WIDTH.least);
    expect(state.paper.share).toBe(PAGE_SHARE.most);
  });

  it("passes over a pane this build does not have, and a fold already as asked", () => {
    const state = keptView();
    lay(state, { kind: "pane", place: "script", pane: "project", open: true });
    lay(state, { kind: "pane", place: "nowhere", pane: "notes", open: true });
    lay(state, { kind: "pane", place: "help", pane: "topics", open: true });
    lay(state, { kind: "fold", path: "data", folded: true });
    lay(state, { kind: "fold", path: "paper", folded: false });
    expect(state.panes).toEqual(keptView().panes);
    expect([...state.folded].sort()).toEqual(["data", "scripts"]);
    // And the view is still one the project's file holds whole.
    expect(readViews(writeViews(state))).toEqual(state);
  });

  it("is laid in the order the changes were made, the later standing", () => {
    const state = keptView();
    const changes: Early[] = [
      { kind: "pane", place: "script", pane: "notes", open: true },
      { kind: "width", of: "beside", width: 600 },
      { kind: "pane", place: "script", pane: "notes", open: false },
      { kind: "width", of: "beside", width: 320 },
      { kind: "pane", place: "script", pane: "notes", open: true },
    ];
    for (const change of changes) lay(state, change);
    expect(state.panes.script).toEqual({ outline: true, notes: true, help: false });
    expect(state.beside.width).toBe(320);
  });
});

describe("the changes noted as a page is left before its project's view is read", () => {
  const pane: Early = { kind: "pane", place: "script", pane: "notes", open: false };
  const width: Early = { kind: "width", of: "beside", width: 498 };
  const fold: Early = { kind: "fold", path: "data", folded: true };

  it("are taken up by the next opening of that project, once and in order", () => {
    const record = kept();
    noteEarly(record, "wages", [pane, width, fold]);
    expect(takeEarly(record, "wages")).toEqual([pane, width, fold]);
    expect(takeEarly(record, "wages")).toEqual([]);
  });

  it("follow what an earlier page noted and nobody took up, and are each project's own", () => {
    const record = kept();
    noteEarly(record, "wages", [pane]);
    noteEarly(record, "scratch", [fold]);
    noteEarly(record, "wages", [width]);
    expect(takeEarly(record, "scratch")).toEqual([fold]);
    expect(takeEarly(record, "wages")).toEqual([pane, width]);
    expect(takeEarly(record, "other")).toEqual([]);
  });

  it("note nothing where nothing was changed", () => {
    const record = kept();
    noteEarly(record, "wages", []);
    expect(record.all.size).toBe(0);
  });

  it("are every kind of change, read back as it was noted", () => {
    const record = kept();
    const all: Early[] = [
      pane,
      { kind: "width", of: "left", width: 200 },
      { kind: "width", of: "right", width: 300 },
      width,
      { kind: "share", share: 0.6 },
      fold,
      { kind: "files", view: "latest" },
    ];
    noteEarly(record, "wages", all);
    expect(takeEarly(record, "wages")).toEqual(all);
  });

  it("are nothing where the record holds no note, or what it holds is not one", () => {
    const record = kept();
    expect(takeEarly(record, "wages")).toEqual([]);
    for (const bad of [
      "not json",
      '["a list"]',
      '{"wages":"a text"}',
      '{"wages":{"kind":"pane"}}',
    ]) {
      record.all.set("zemp-views-early", bad);
      expect(takeEarly(record, "wages"), bad).toEqual([]);
    }
  });

  it("leave out what is not a change, and keep the changes beside it", () => {
    const record = kept();
    record.all.set(
      "zemp-views-early",
      JSON.stringify({
        wages: [
          pane,
          null,
          "a text",
          { kind: "pane", place: "script", pane: "notes", open: "yes" },
          { kind: "width", of: "top", width: 300 },
          { kind: "width", of: "left", width: "wide" },
          { kind: "width", of: "left", width: null },
          { kind: "share", share: "half" },
          { kind: "fold", path: 3, folded: true },
          { kind: "files", view: "pictures" },
          { kind: "console", part: "colour", on: true },
          { kind: "console", part: "open", on: "yes" },
          { kind: "console-size", of: "depth", size: 200 },
          { kind: "console-size", of: "height", size: "tall" },
          { kind: "colour", value: "blue" },
          width,
        ],
      }),
    );
    expect(takeEarly(record, "wages")).toEqual([pane, width]);
  });

  it("are forgotten, and nothing fails, where the browser keeps no record", () => {
    const record = kept(true);
    expect(() => noteEarly(record, "wages", [pane])).not.toThrow();
    expect(takeEarly(record, "wages")).toEqual([]);
    // A note is taken up though the record can no longer be written.
    record.all.set("zemp-views-early", JSON.stringify({ wages: [pane] }));
    expect(takeEarly(record, "wages")).toEqual([pane]);
  });
});

describe("a change of how the console stands", () => {
  it("is laid on the view, and kept for the next visit", () => {
    const state = usual();
    const changes: Early[] = [
      { kind: "console", part: "open", on: true },
      { kind: "console", part: "beside", on: true },
      { kind: "console-size", of: "height", size: 412.4 },
      { kind: "console-size", of: "width", size: 10 },
    ];
    for (const change of changes) lay(state, change);
    // A size asked for under the least is the least.
    expect(state.console).toEqual({
      open: true,
      beside: true,
      names: true,
      height: 412,
      width: 340,
    });
    const record = kept();
    noteEarly(record, "wages", changes);
    expect(takeEarly(record, "wages")).toEqual(changes);
  });
});
