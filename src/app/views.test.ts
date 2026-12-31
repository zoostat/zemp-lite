import { describe, expect, it } from "vitest";
import {
  fileTab,
  firstScript,
  leftWidth,
  readViews,
  rightWidth,
  started,
  startedAt,
  tabPath,
  unfoldToggled,
  usual,
  withTab,
  writeViews,
  pageShare,
  pageSizeStep,
  BESIDE_WIDTH,
  besideShown,
  consoleFits,
  consoleMost,
  besideWidth,
} from "./views";

describe("the view state of a project", () => {
  it("is written and read back as it was", () => {
    const state = usual();
    state.script = {
      unfolded: { "scripts/main.zeff": [8, 13] },
      ran: { "scripts/main.zeff": 1_798_300_000_000 },
    };
    state.panes = {
      script: { outline: true, notes: false, help: true },
      data: { variables: true },
      plots: { about: false },
      paper: { outline: true, page: false },
      help: {},
    };
    state.beside = { width: 520 };
    state.paper = {
      open: "paper/returns.typ",
      share: 0.62,
      size: 125,
      settings: true,
      references: false,
    };
    state.right = { width: 400 };
    state.left = { width: 312 };
    state.tabs = [fileTab("scripts/main.zeff"), fileTab("scripts/second.zeff"), "view:plots"];
    state.active = "view:plots";
    state.folded = ["data"];
    state.plots = {
      order: ["shape", "schooling"],
      pinned: ["shape", "schooling"],
      shown: "shape",
      script: "scripts/second.zeff",
      page: "slide",
    };
    state.data = {
      frame: "wages",
      variable: "wage",
      hidden: { wages: ["firm"] },
      frozen: { wages: ["worker", "year"], "scripts/main.zeff\nw": [] },
      shown: {
        wages: { where: "year >= 2010", sort: { variable: "wage", desc: true }, search: "" },
        w2010: { where: "", sort: null, search: "Mining" },
      },
      putOff: { "scripts/main.zeff\nw": ["female:yes / no", "firm:a code"] },
    };
    expect(readViews(writeViews(state))).toEqual(state);
  });

  it("reads the suggested kinds put off for each frame, and passes over what is no list of them", () => {
    const read = readViews(
      JSON.stringify({
        version: 7,
        data: {
          putOff: {
            "scripts/main.zeff\nw": ["female:yes / no", "female:yes / no", 3, "firm:a code"],
            other: "firm",
            none: [],
          },
        },
      }),
    );
    expect(read.data.putOff).toEqual({
      "scripts/main.zeff\nw": ["female:yes / no", "firm:a code"],
    });
  });

  it("reads the columns frozen for each frame, an empty list among them, and passes over the rest", () => {
    const read = readViews(
      JSON.stringify({
        version: 7,
        data: {
          frozen: {
            "scripts/main.zeff\nw": ["educ", "educ", 3, "wage"],
            other: "educ",
            none: [],
          },
        },
      }),
    );
    expect(read.data.frozen).toEqual({ "scripts/main.zeff\nw": ["educ", "wage"], none: [] });
    // A file of a build before step 27b says none: every frame has the usual ones.
    expect(readViews(JSON.stringify({ version: 7, data: {} })).data.frozen).toEqual({});
  });

  it("reads each frame's view in the data viewer, and passes over one it cannot read", () => {
    const read = readViews(
      JSON.stringify({
        data: {
          shown: {
            wages: { where: "female == 1", sort: { variable: "age", desc: "yes" } },
            odd: { sort: { desc: true } },
            plain: { where: "", search: "" },
            broken: 3,
          },
        },
      }),
    );
    expect(read.data.shown).toEqual({
      wages: { where: "female == 1", sort: { variable: "age", desc: false }, search: "" },
    });
  });

  it("is the usual one where there is no file, or one that cannot be read", () => {
    for (const text of [null, "", "not json", "[]", "3", "null"]) {
      expect(readViews(text), String(text)).toEqual(usual());
    }
    expect(usual().tabs).toEqual(["file:scripts/main.zeff"]);
  });

  it("replaces each part it cannot read by the usual one, and keeps the rest", () => {
    const read = readViews(
      JSON.stringify({
        left: { tab: "methods", width: "wide", shown: false },
        right: { width: "narrow" },
        tabs: ["file:a.zeff", 7],
        folded: "data",
        later: { anything: true },
      }),
    );
    expect(read).toEqual({
      ...usual(),
      left: { width: 268 },
      right: { width: 310 },
      others: { later: { anything: true } },
    });
  });

  it("opens a project with every output folded and the notes shown", () => {
    expect(usual().script).toEqual({ unfolded: {}, ran: {} });
    expect(usual().panes.script.notes).toBe(true);
  });

  it("opens each place with the panes of open decision #203", () => {
    expect(usual().panes).toEqual({
      script: { outline: false, notes: true, help: false },
      data: { variables: false },
      plots: { about: true },
      paper: { outline: false, page: true },
      help: {},
    });
    expect(usual().right).toEqual({ width: 310 });
  });

  it("reads the panes a file of version 3 names, and leaves the others as they open", () => {
    const read = readViews(
      JSON.stringify({
        version: 3,
        panes: {
          script: { outline: true, notes: "no", unknown: true },
          data: "all",
          plots: { about: false },
          later: { pane: true },
        },
        right: { width: 5000 },
      }),
    );
    expect(read.panes).toEqual({
      script: { outline: true, notes: true, help: false },
      data: { variables: false },
      plots: { about: false },
      paper: { outline: false, page: true },
      help: {},
    });
    expect(read.right).toEqual({ width: 560 });
  });

  it("reads from a file of version 2 the three panes it said where the viewers kept them", () => {
    const read = readViews(
      JSON.stringify({
        version: 2,
        script: { notes: false },
        data: { list: false },
        plots: { list: false },
      }),
    );
    expect(read.panes.script).toEqual({ outline: false, notes: false, help: false });
    // (Until 0.3.1 the list of frames was a pane, and a file of version 2 said whether it was
    // open; the frames are a menu now, open decision #245, and that word is passed over.)
    expect(read.panes.data).toEqual({ variables: false });
    // (And the plots of a run are a strip of the Plots place's row, not a pane.)
    expect(read.panes.plots).toEqual({ about: true });
    // A file of version 3 says them under `panes` alone.
    const later = readViews(
      JSON.stringify({ version: 3, panes: {}, script: { notes: false }, plots: { list: false } }),
    );
    expect(later.panes.script.notes).toBe(true);
    expect(later.panes.plots).toEqual({ about: true });
  });

  it("passes over the layouts an earlier file names, which are gone, and does not keep them", () => {
    for (const layout of ["inline", "panes", "margin"]) {
      const read = readViews(
        JSON.stringify({
          version: 2,
          layout,
          output: { share: 0.3, shown: false },
          left: { tab: "objects", width: 300, shown: false },
        }),
      );
      expect(read).toEqual({ ...usual(), left: { width: 300 } });
      const written = JSON.parse(writeViews(read)) as Record<string, unknown>;
      expect(Object.keys(written)).not.toContain("layout");
      expect(Object.keys(written)).not.toContain("output");
      expect(written["left"]).toEqual({ width: 300 });
    }
  });

  it("passes over what a file says of the panes of Help, which has none", () => {
    // (Release 0.5, step 12; open decision #387: the index at the left of Help is gone.)
    // A file of 0.2.1 or 0.2.2 called the panes of Help Outline and Related functions; one
    // of 0.2.3 to 0.4.1 said Topics.
    for (const help of [
      { outline: false, related: true },
      { outline: true },
      { topics: false, outline: true, page: false, related: true },
      { topics: true },
    ]) {
      const read = readViews(JSON.stringify({ version: 4, panes: { help } }));
      expect(read.panes.help).toEqual({});
      // Written back, the old keys are gone.
      const written = JSON.parse(writeViews(read)) as { panes: { help: object } };
      expect(written.panes.help).toEqual({});
    }
  });

  it("keeps the pages of Help read lately, and passes over what is not the address of a page", () => {
    const state = usual();
    expect(state.help).toEqual({ lately: [] });
    state.help.lately = ["#/help/name/reg", "#/help/code/W0201", "#/help/using/the-notes"];
    const read = readViews(writeViews(state));
    expect(read.help).toEqual({
      lately: ["#/help/name/reg", "#/help/code/W0201", "#/help/using/the-notes"],
    });
    // Home, a list, another place's address and what is no text are passed over, and a page
    // named twice is there once, where it first stood.
    expect(
      readViews(
        JSON.stringify({
          help: {
            lately: [
              "#/help",
              "#/help/packages",
              "#/settings",
              7,
              "#/help/name/reg",
              "#/help/methods/Ordinary%20least%20squares",
              "#/help/name/reg",
            ],
          },
        }),
      ).help,
    ).toEqual({ lately: ["#/help/name/reg", "#/help/methods/Ordinary%20least%20squares"] });
    // What a file of 0.4.1 says of the sections of Topics is passed over.
    expect(readViews(JSON.stringify({ help: { topics: { packages: false } } })).help).toEqual({
      lately: [],
    });
    expect(readViews(JSON.stringify({ help: { lately: "all" } })).help).toEqual({ lately: [] });
    expect(readViews(JSON.stringify({ help: "all" })).help).toEqual({ lately: [] });
  });

  it("opens a view file of 0.4 with nothing lost: the Project pane it names is passed over, the rest kept", () => {
    // (Release 0.4.1, step 6; open decision #403: the files are a window, and no pane.)
    const kept = {
      version: 7,
      panes: {
        script: { project: true, outline: true, notes: false },
        data: { variables: true },
        plots: { about: false },
        paper: { project: true, outline: false, page: false },
        help: { topics: false },
      },
      right: { width: 400 },
      left: { width: 312 },
      script: { unfolded: { "scripts/main.zeff": [8, 13] } },
      data: {
        frame: "scripts/main.zeff\nwages",
        variable: "wage",
        hidden: { "scripts/main.zeff\nwages": ["firm"] },
        frozen: { "scripts/main.zeff\nwages": ["educ"] },
        shown: {},
        putOff: {},
      },
      help: { topics: { codes: true } },
      paper: { open: "paper/paper.typ", share: 0.6, size: 125, settings: true, references: false },
      tabs: ["file:scripts/main.zeff", "file:scripts/second.zeff", "view:paper"],
      active: "file:scripts/second.zeff",
      folded: ["data", "output"],
      plots: {
        order: ["a"],
        pinned: ["a"],
        shown: "a",
        script: "scripts/main.zeff",
        page: "slide",
      },
    };
    const read = readViews(JSON.stringify(kept));
    const rest: Record<string, unknown> = { ...kept };
    delete rest["panes"];
    delete rest["version"];
    // (What it says of Topics is passed over from release 0.5, step 12.)
    delete rest["help"];
    expect(read).toMatchObject(rest);
    expect(read.help).toEqual({ lately: [] });
    expect(read.panes).toEqual({
      script: { outline: true, notes: false, help: false },
      data: { variables: true },
      plots: { about: false },
      paper: { outline: false, page: false },
      help: {},
    });
    // The window lists the files as it does where nothing is said: the one changed last first.
    expect(read.files).toBe("latest");
    // Written again, the file is of this version and says nothing of the pane.
    const written = JSON.parse(writeViews(read)) as {
      version: number;
      panes: { script: object; paper: object };
    };
    expect(written.version).toBe(9);
    expect(written.panes.script).not.toHaveProperty("project");
    expect(written.panes.paper).not.toHaveProperty("project");
    expect(Object.keys(read.others)).toEqual([]);
  });

  it("keeps how the window of all the files lists them, and passes over what is neither way", () => {
    expect(usual().files).toBe("latest");
    expect(readViews(JSON.stringify({ version: 8, files: "tree" })).files).toBe("tree");
    expect(readViews(JSON.stringify({ version: 8, files: "latest" })).files).toBe("latest");
    expect(readViews(JSON.stringify({ version: 8, files: "size" })).files).toBe("latest");
    expect(readViews(JSON.stringify({ version: 8, files: ["tree"] })).files).toBe("latest");
    const state = usual();
    state.files = "tree";
    expect(readViews(writeViews(state)).files).toBe("tree");
  });

  it("writes its version, and keeps what a later build wrote that this one does not know", () => {
    const read = readViews(JSON.stringify({ version: 9, report: { file: "p.zmd" } }));
    const written = JSON.parse(writeViews(read)) as Record<string, unknown>;
    expect(written["version"]).toBe(9);
    expect(written["report"]).toEqual({ file: "p.zmd" });
    expect(Object.keys(written)).not.toContain("others");
  });

  it("opens a file of version 5, which had the frames of a run as a pane, with nothing lost", () => {
    // Release 0.3.1 (open decision #245): the frames are a menu of the Data place's row. What
    // a file of version 5 says of that pane is passed over; everything else it says is read.
    const read = readViews(
      JSON.stringify({
        version: 5,
        panes: {
          data: { frames: false, variables: true },
          plots: { list: false, about: false },
          script: { outline: true },
        },
        data: { frame: "w2010", variable: "wage", hidden: { w2010: ["firm"] } },
      }),
    );
    expect(read.panes.data).toEqual({ variables: true });
    expect(read.panes.plots).toEqual({ about: false });
    expect(read.panes.script.outline).toBe(true);
    expect(read.data.frame).toBe("w2010");
    expect(read.data.variable).toBe("wage");
    expect(read.data.hidden).toEqual({ w2010: ["firm"] });
    expect(read.data.putOff).toEqual({});
    expect(JSON.parse(writeViews(read))).toMatchObject({
      version: 9,
      panes: { data: { variables: true } },
    });
    expect(
      (JSON.parse(writeViews(read)) as { panes: { data: object } }).panes.data,
    ).not.toHaveProperty("frames");
  });

  it("reads the paper the Paper place has open and the page's share, within its limits", () => {
    expect(usual().paper).toEqual({
      open: null,
      share: 0.5,
      size: "fit",
      settings: false,
      references: false,
    });
    expect(usual().panes.paper).toEqual({ outline: false, page: true });
    const read = readViews(
      JSON.stringify({
        version: 5,
        panes: { paper: { outline: true, page: false, later: true } },
        paper: { open: "paper/returns.typ", share: 0.9, size: 150, later: 1 },
      }),
    );
    expect(read.panes.paper).toEqual({ outline: true, page: false });
    expect(read.paper).toEqual({
      open: "paper/returns.typ",
      share: 0.75,
      size: 150,
      settings: false,
      references: false,
    });
    // Whether the source shown is the paper's settings file (release 0.4, step 20).
    expect(readViews(JSON.stringify({ paper: { settings: true } })).paper.settings).toBe(true);
    expect(readViews(JSON.stringify({ paper: { settings: "yes" } })).paper.settings).toBe(false);
    // Or its file of references (step 21); never both, the settings first.
    expect(readViews(JSON.stringify({ paper: { references: true } })).paper).toMatchObject({
      settings: false,
      references: true,
    });
    expect(
      readViews(JSON.stringify({ paper: { settings: true, references: true } })).paper,
    ).toMatchObject({ settings: true, references: false });
    // What is not a path, a share or a size the page is drawn at is passed over.
    for (const paper of [
      { open: 3, share: "half", size: "large" },
      { open: "", size: 123 },
      "none",
      null,
    ]) {
      expect(readViews(JSON.stringify({ paper })).paper).toEqual({
        open: null,
        share: 0.5,
        size: "fit",
        settings: false,
        references: false,
      });
    }
    // A step smaller or larger from a size, or from the size a fitted page happens to have.
    expect(pageSizeStep(100, 1)).toBe(110);
    expect(pageSizeStep(100, -1)).toBe(90);
    expect(pageSizeStep(83.4, 1)).toBe(90);
    expect(pageSizeStep(83.4, -1)).toBe(80);
    expect(pageSizeStep(200, 1)).toBe(200);
    expect(pageSizeStep(31, -1)).toBe(50);
    expect(pageSizeStep(31, 1)).toBe(50);
    expect(pageSizeStep(260, -1)).toBe(200);
    expect(pageShare(0.1)).toBe(0.25);
    expect(pageShare(0.4449)).toBe(0.44);
    // A file of an earlier version names no paper, and opens as a first one does.
    expect(
      readViews(JSON.stringify({ version: 4, panes: { script: { notes: false } } })).paper,
    ).toEqual({ open: null, share: 0.5, size: "fit", settings: false, references: false });
  });

  it("reads what is unfolded, each script's lines whole numbers, once each and in order", () => {
    const read = readViews(
      JSON.stringify({
        script: {
          notes: "no",
          unfolded: { "a.zeff": [13, 8, 8, 0, 2.5, "x"], "b.zeff": "all", c: [] },
          ran: { "a.zeff": 1_798_300_000_000, "b.zeff": "today", "c.zeff": -1, "d.zeff": null },
        },
      }),
    );
    expect(read.script).toEqual({
      unfolded: { "a.zeff": [8, 13] },
      ran: { "a.zeff": 1_798_300_000_000 },
    });
    expect(read.panes.script.notes).toBe(true);
  });

  it("unfolds and folds one output", () => {
    const state = usual();
    state.script.unfolded["s.zeff"] = [8];
    expect(unfoldToggled(state, "s.zeff", 13)).toEqual([8, 13]);
    expect(unfoldToggled(state, "s.zeff", 8)).toEqual([]);
    expect(unfoldToggled(state, "t.zeff", 4)).toEqual([4]);
  });

  it("holds the width of the left pane and of the right inside their limits", () => {
    expect(leftWidth(20)).toBe(180);
    expect(leftWidth(9000)).toBe(520);
    expect(leftWidth(300.4)).toBe(300);
    expect(rightWidth(20)).toBe(240);
    expect(rightWidth(9000)).toBe(560);
    expect(rightWidth(333.6)).toBe(334);
    const read = readViews(JSON.stringify({ left: { width: 5 }, right: { width: 7 } }));
    expect(read.left.width).toBe(180);
    expect(read.right.width).toBe(240);
  });

  it("keeps the column of Help beside the script: closed and 450 pixels wide until the project says otherwise", () => {
    // Release 0.5, step 13 (open decision #387, point 3).
    expect(usual().panes.script.help).toBe(false);
    expect(usual().beside).toEqual({ width: 450 });
    // A file of before this step says neither: the column is closed, at its usual width.
    const before = readViews(
      JSON.stringify({ version: 9, panes: { script: { outline: true, notes: false } } }),
    );
    expect(before.panes.script).toEqual({ outline: true, notes: false, help: false });
    expect(before.beside).toEqual({ width: 450 });
    // Open, and at the width it was dragged to, within its limits and to a whole pixel.
    const kept = readViews(
      JSON.stringify({ version: 9, panes: { script: { help: true } }, beside: { width: 512.4 } }),
    );
    expect(kept.panes.script.help).toBe(true);
    expect(kept.beside).toEqual({ width: 512 });
    expect(readViews(JSON.stringify({ beside: { width: 20 } })).beside.width).toBe(300);
    expect(readViews(JSON.stringify({ beside: { width: 9000 } })).beside.width).toBe(640);
    // What is no width is passed over, and nothing of it is kept as an unknown part.
    for (const said of [{ width: "wide" }, { width: null }, "wide", null, 450]) {
      const read = readViews(JSON.stringify({ beside: said }));
      expect(read.beside, JSON.stringify(said)).toEqual({ width: 450 });
      expect(read.others, JSON.stringify(said)).toEqual({});
    }
    const state = usual();
    state.panes.script.help = true;
    state.beside = { width: 380 };
    expect(readViews(writeViews(state))).toEqual(state);
  });

  it("draws the column at the width it was given, and at no more than leaves the window 664 pixels", () => {
    expect(BESIDE_WIDTH).toEqual({ least: 300, most: 640, usual: 450 });
    expect(besideWidth(450.2)).toBe(450);
    // 450 pixels in a window of 1,280 and of 1,180, and 360 in one of 1,024 (#387, point 3).
    expect(besideShown(450, 1280)).toBe(450);
    expect(besideShown(450, 1180)).toBe(450);
    expect(besideShown(450, 1024)).toBe(360);
    expect(besideShown(450, 1114)).toBe(450);
    expect(besideShown(450, 1100)).toBe(436);
    // A column dragged wider is held to the same room, and a narrower one stands as given.
    expect(besideShown(640, 1280)).toBe(616);
    expect(besideShown(640, 1440)).toBe(640);
    expect(besideShown(320, 1024)).toBe(320);
    // Never narrower than its least, however narrow the window.
    expect(besideShown(450, 900)).toBe(300);
    expect(besideShown(450, 0)).toBe(300);
  });

  it("reads the plot viewer's state, at most four plots pinned, an unknown page passed over", () => {
    const read = readViews(
      JSON.stringify({
        plots: { order: ["a", "b"], pinned: ["a", "b", "c", "d", "e"], shown: 3, page: "poster" },
      }),
    );
    expect(read.plots).toEqual({
      order: ["a", "b"],
      pinned: ["a", "b", "c", "d"],
      shown: null,
      script: null,
      page: "fit",
    });
    expect(read.panes.plots).toEqual({ about: true });
  });

  it("reads the script whose plots the strip shows alone; a view file of 0.3.2 has none, and shows every script's", () => {
    // Open decision #298, point 3 (release 0.4, step 6): the choice of **Every script ▾**.
    const kept = readViews(
      JSON.stringify({
        plots: { order: [], pinned: [], shown: null, script: "scripts/plots.zeff" },
      }),
    );
    expect(kept.plots.script).toBe("scripts/plots.zeff");
    // As 0.3.2 wrote it: its plots named by their statements alone, and no script chosen.
    const before = readViews(
      JSON.stringify({ plots: { order: ["shape"], pinned: [], shown: "shape", page: "slide" } }),
    );
    expect(before.plots).toEqual({
      order: ["shape"],
      pinned: [],
      shown: "shape",
      script: null,
      page: "slide",
    });
    expect(readViews(JSON.stringify({ plots: { script: 7 } })).plots.script).toBeNull();
  });

  it("drops a tab written twice and one of no known kind, and shows a tab that is open", () => {
    const read = readViews(
      JSON.stringify({
        tabs: ["file:a.zeff", "file:a.zeff", "dialog:reg", "view:plots"],
        active: "dialog:reg",
      }),
    );
    expect(read.tabs).toEqual(["file:a.zeff", "view:plots"]);
    expect(read.active).toBe("file:a.zeff");
    expect(readViews(JSON.stringify({ tabs: [] })).active).toBeNull();
  });
});

describe("the views a start begins from", () => {
  const left = (active: string | null, tabs: string[]) => ({
    ...usual(),
    tabs,
    active,
    help: { lately: ["#/help/name/reg"] },
    panes: { ...usual().panes, data: { variables: true } },
  });

  it("are on the Script place, with the file it last showed, whatever place was left", () => {
    const tabs = ["file:data/wages.csv", "file:scripts/main.zeff", "file:scripts/iv.zeff"];
    for (const view of ["view:help", "view:data", "view:plots"]) {
      // Left on a place: the first script open is shown.
      expect(started(left(view, [...tabs, view])).active).toBe("file:scripts/main.zeff");
    }
    // Left on a file: that file, a script or not.
    expect(started(left("file:scripts/iv.zeff", tabs)).active).toBe("file:scripts/iv.zeff");
    expect(started(left("file:data/wages.csv", tabs)).active).toBe("file:data/wages.csv");
    // No script among the files open: a file; no file at all: none, and the place is Script.
    expect(started(left("view:data", ["file:data/wages.csv", "view:data"])).active).toBe(
      "file:data/wages.csv",
    );
    expect(started(left("view:help", ["view:help"])).active).toBeNull();
  });

  it("keep a place the reader turned to while the kept view was being read, and no file", () => {
    const tabs = ["file:scripts/main.zeff", "file:scripts/iv.zeff"];
    const kept = left("file:scripts/iv.zeff", tabs);
    // A place pressed meanwhile is shown, its tab added, the files open as the project has them.
    const paper = startedAt(kept, "view:paper");
    expect(paper.active).toBe("view:paper");
    expect(paper.tabs).toEqual([...tabs, "view:paper"]);
    expect(startedAt(left("view:help", [...tabs, "view:help"]), "view:help").tabs).toEqual([
      ...tabs,
      "view:help",
    ]);
    // The usual view's file is no choice of the reader's: the project's own file is shown.
    expect(startedAt(kept, "file:scripts/main.zeff")).toEqual(started(kept));
    expect(startedAt(kept, null)).toEqual(started(kept));
    // Everything else is as a start has it.
    expect({ ...paper, tabs, active: "file:scripts/iv.zeff" }).toEqual(started(kept));
  });

  it("keep the pages of Help read lately, and everything else as the project has it", () => {
    const before = left("view:help", ["file:scripts/main.zeff", "view:help"]);
    const now = started(before);
    // (Until release 0.5, step 12, a start also closed every section of Topics.)
    expect(now.help).toEqual({ lately: ["#/help/name/reg"] });
    // The tabs, the panes, what is unfolded and the rest are the project's own.
    expect(now.tabs).toEqual(before.tabs);
    expect(now.panes).toEqual(before.panes);
    expect({ ...now, active: null }).toEqual({ ...before, active: null });
    // The state given is not changed: the start is a view of it.
    expect(before.active).toBe("view:help");
  });
});

describe("the script a project opens on where none is open and it has no main script", () => {
  it("is the first of its scripts by name, as a study's are numbered", () => {
    expect(
      firstScript([
        "README.md",
        "zeff.toml",
        "data/flights.csv",
        "scripts/3_the_launch.zeff",
        "scripts/1_the_flights.zeff",
        "scripts/2_the_model.zeff",
        "paper/paper.typ",
      ]),
    ).toBe("scripts/1_the_flights.zeff");
  });

  it("is a script of `scripts/` before one of any other folder, whatever their names", () => {
    expect(
      firstScript(["data/make_data.zeff", "a.zeff", "scripts/4_afterwards.zeff", "scripts/z.zeff"]),
    ).toBe("scripts/4_afterwards.zeff");
    expect(firstScript(["scripts/more/a.zeff", "scripts/b.zeff"])).toBe("scripts/b.zeff");
    expect(firstScript(["scripts/a/z.zeff", "scripts/a/b.zeff"])).toBe("scripts/a/b.zeff");
  });

  it("is a script elsewhere where `scripts/` has none, and none where the project has no script", () => {
    expect(firstScript(["data/make_data.zeff", "analysis.zeff", "README.md"])).toBe(
      "analysis.zeff",
    );
    expect(firstScript(["README.md", "data/pay.csv", "paper/paper.typ"])).toBeNull();
    expect(firstScript([])).toBeNull();
  });

  it("is never a file of the interface's own or of the engine's", () => {
    expect(firstScript([".zemp/kept.zeff", ".zeff/cache/a.zeff"])).toBeNull();
    expect(firstScript([".zemp/kept.zeff", "scripts/main.zeff"])).toBe("scripts/main.zeff");
  });

  it("does not change the list it is given", () => {
    const paths = ["scripts/b.zeff", "scripts/a.zeff"];
    expect(firstScript(paths)).toBe("scripts/a.zeff");
    expect(paths).toEqual(["scripts/b.zeff", "scripts/a.zeff"]);
  });
});

describe("the tabs", () => {
  const state = { ...usual(), tabs: ["file:a", "file:b", "file:c"], active: "file:b" };

  it("name a file by its path", () => {
    expect(fileTab("scripts/main.zeff")).toBe("file:scripts/main.zeff");
    expect(tabPath("file:scripts/main.zeff")).toBe("scripts/main.zeff");
    expect(tabPath("view:plots")).toBeNull();
  });

  it("open a tab once and show it", () => {
    expect(withTab(state, "file:d")).toEqual({
      tabs: ["file:a", "file:b", "file:c", "file:d"],
      active: "file:d",
    });
    expect(withTab(state, "file:a")).toEqual({
      tabs: ["file:a", "file:b", "file:c"],
      active: "file:a",
    });
  });
});

describe("the console in the view kept", () => {
  it("opens as it was left, and closed where the file says nothing of it", () => {
    const state = usual();
    expect(state.console).toEqual({
      open: false,
      beside: false,
      names: true,
      height: 300,
      width: 470,
    });
    state.console = { open: true, beside: true, names: false, height: 240, width: 520 };
    expect(readViews(writeViews(state)).console).toEqual(state.console);
    const before = JSON.parse(writeViews(usual())) as Record<string, unknown>;
    delete before["console"];
    expect(readViews(JSON.stringify(before)).console).toEqual(usual().console);
    expect(
      readViews(
        JSON.stringify({
          ...before,
          console: { open: "yes", beside: true, height: 5, width: null },
        }),
      ).console,
    ).toEqual({ open: false, beside: true, names: true, height: 130, width: 470 });
  });

  it("stands beside a place only where the window leaves both their room", () => {
    expect(consoleFits(1280)).toBe(true);
    expect(consoleFits(1279)).toBe(false);
    expect(consoleMost("width", 1440)).toBe(500);
    expect(consoleMost("height", 900)).toBe(640);
    // A low window still gives it the least height.
    expect(consoleMost("height", 300)).toBe(130);
  });
});
