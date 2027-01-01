// **Load the newest version** (release 0.5, step 6; open decision #456, point 2): each way
// it can go, with a browser of the tests' own.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keeperOf } from "../../tools/keep-lib.mjs";
import {
  handOver,
  loadNewest,
  newestBusy,
  newestWords,
  PATIENCE,
  releaseIn,
  type Handover,
  type HostRelease,
  type KeeperLike,
  type Newest,
  type Standing,
  type Surroundings,
} from "./newest";

const OLD: HostRelease = { id: "aaaa1111", version: "0.4.1" };
const NEW: HostRelease = { id: "bbbb2222", version: "0.5.0" };

/** A browser of the tests' own: what it is asked, in order, and what it answers. */
function browser(with_: {
  mine?: string | null;
  host?: (HostRelease | null | "throws")[];
  kept?: boolean;
  bringUp?: boolean | "throws";
  /** How the handover is said to stand before `bringUp` answers. */
  stands?: Standing[];
  removeCopies?: "throws";
}): { surroundings: Surroundings; did: string[] } {
  const did: string[] = [];
  const hosts = [...(with_.host ?? [NEW])];
  const surroundings: Surroundings = {
    mine: with_.mine === undefined ? OLD.id : with_.mine,
    host: () => {
      did.push("host");
      const next = hosts.length > 1 ? hosts.shift() : hosts[0];
      if (next === "throws") return Promise.reject(new Error("no network"));
      return Promise.resolve(next ?? null);
    },
    kept: () => {
      did.push("kept");
      return Promise.resolve(with_.kept ?? true);
    },
    bringUp: async (release, stands) => {
      did.push(`bringUp ${release}`);
      for (const how of with_.stands ?? []) stands(how);
      if (with_.bringUp === "throws") throw new Error("refused");
      // Anything said of the handover once it has answered is said to no one.
      setTimeout(() => stands("waiting"), 0);
      return with_.bringUp ?? true;
    },
    removeCopies: () => {
      did.push("removeCopies");
      if (with_.removeCopies === "throws") return Promise.reject(new Error("refused"));
      return Promise.resolve();
    },
    load: () => {
      did.push("load");
    },
  };
  return { surroundings, did };
}

async function went(
  with_: Parameters<typeof browser>[0],
): Promise<{ did: string[]; said: Newest[] }> {
  const { surroundings, did } = browser(with_);
  const said: Newest[] = [];
  await loadNewest(surroundings, (state) => said.push(state));
  return { did, said };
}

describe("the release a keeper's file is of", () => {
  it("is read from the keeper as the build writes it", () => {
    const release = {
      id: "0123abcd",
      version: "0.5.0",
      page: "/",
      files: [{ path: "/", sha256: "x".repeat(64), bytes: 10, start: true }],
    };
    const text = keeperOf(release as never, { "Cross-Origin-Opener-Policy": "same-origin" });
    expect(releaseIn(text)).toEqual({ id: "0123abcd", version: "0.5.0" });
    // The source itself, with no release put in, is no release's keeper.
    expect(releaseIn("/* global __RELEASE__ */\nconst RELEASE = __RELEASE__;\n")).toBeNull();
  });

  it("is none where the answer is no keeper: a page, nothing, a release with no id", () => {
    for (const text of [
      "",
      "<!doctype html><title>Zemp Lite</title>",
      "const RELEASE = {not json};",
      'const RELEASE = {"id":"","version":"0.5.0"};',
      'const RELEASE = {"id":7,"version":"0.5.0"};',
      'const RELEASE = {"id":"abc"};',
      '  const RELEASE = {"id":"abc","version":"0.5.0"};',
    ]) {
      expect(releaseIn(text), text).toBeNull();
    }
    expect(releaseIn('// a keeper\nconst RELEASE = {"id":"abc","version":"0.5.0"};\nmore')).toEqual(
      {
        id: "abc",
        version: "0.5.0",
      },
    );
  });
});

describe("loading the newest version", () => {
  it("with something newer: the browser keeps it, and the page is loaded again", async () => {
    expect(await went({})).toEqual({
      did: ["host", "kept", `bringUp ${NEW.id}`, "load"],
      said: [
        { state: "asking" },
        { state: "keeping", version: "0.5.0" },
        { state: "loading", version: "0.5.0" },
      ],
    });
  });

  it("with nothing newer: it says so, and nothing is asked of the browser's copies", async () => {
    expect(await went({ mine: NEW.id })).toEqual({
      did: ["host"],
      said: [{ state: "asking" }, { state: "newest" }],
    });
  });

  it("with no answer from the host: nothing is known, and nothing is changed", async () => {
    for (const host of [[null], ["throws" as const]]) {
      expect(await went({ host })).toEqual({
        did: ["host"],
        said: [{ state: "asking" }, { state: "unknown" }],
      });
    }
  });

  it("in a browser with no keeper: the page is loaded again, which is the host's", async () => {
    expect(await went({ kept: false })).toEqual({
      did: ["host", "kept", "load"],
      said: [
        { state: "asking" },
        { state: "keeping", version: "0.5.0" },
        { state: "loading", version: "0.5.0" },
      ],
    });
  });

  it("with a kept copy that will not move: the app's own copies are removed, and the page loaded afresh", async () => {
    for (const bringUp of [false, "throws" as const]) {
      expect(await went({ bringUp })).toEqual({
        did: ["host", "kept", `bringUp ${NEW.id}`, "host", "removeCopies", "load"],
        said: [
          { state: "asking" },
          { state: "keeping", version: "0.5.0" },
          { state: "afresh", version: "0.5.0" },
        ],
      });
    }
    // Where a copy refuses to go, the page is loaded again all the same.
    expect((await went({ bringUp: false, removeCopies: "throws" })).did).toEqual([
      "host",
      "kept",
      `bringUp ${NEW.id}`,
      "host",
      "removeCopies",
      "load",
    ]);
  });

  it("says that the newer version is kept and waits where the handover stands still, and then loads it or removes the copy", async () => {
    // Release 0.5, step 41a (#456): the keeper before it has something in hand.
    const late = (): Promise<void> => new Promise((done) => setTimeout(done, 5));
    const came = await went({ stands: ["fetching", "waiting"] });
    await late();
    expect(came).toEqual({
      did: ["host", "kept", `bringUp ${NEW.id}`, "load"],
      said: [
        { state: "asking" },
        { state: "keeping", version: "0.5.0" },
        { state: "keeping", version: "0.5.0" },
        { state: "waiting", version: "0.5.0" },
        { state: "loading", version: "0.5.0" },
      ],
    });
    const never = await went({ stands: ["waiting"], bringUp: false });
    await late();
    expect(never).toEqual({
      did: ["host", "kept", `bringUp ${NEW.id}`, "host", "removeCopies", "load"],
      said: [
        { state: "asking" },
        { state: "keeping", version: "0.5.0" },
        { state: "waiting", version: "0.5.0" },
        { state: "afresh", version: "0.5.0" },
      ],
    });
  });

  it("removes nothing where the host has stopped answering meanwhile: the kept copy is then the only one", async () => {
    for (const second of [null, "throws" as const]) {
      expect(await went({ bringUp: false, host: [NEW, second] })).toEqual({
        did: ["host", "kept", `bringUp ${NEW.id}`, "host"],
        said: [{ state: "asking" }, { state: "keeping", version: "0.5.0" }, { state: "unknown" }],
      });
    }
  });

  it("on a page that is no built release, whatever the host has is newer", async () => {
    expect((await went({ mine: null, kept: false })).did).toEqual(["host", "kept", "load"]);
  });
});

// The handover itself (release 0.5, step 41a; open decision #456), made to stand still at each
// of its points, on a clock of the tests' own. Each was made to happen in a browser first:
// the decisions of step 41a say how.
describe("the handover from the keeper the browser has to the newer one", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** A keeper of the tests' own: its state, moved by the test, and who listens. */
  class Keeper implements KeeperLike {
    state: string;
    readonly #heard = new Set<() => void>();
    /** The release it says, and how long after an asking its word comes (never: `null`). */
    constructor(
      state: string,
      readonly says: string,
      public after: number | null = 10,
    ) {
      this.state = state;
    }
    addEventListener(_type: "statechange", heard: () => void): void {
      this.#heard.add(heard);
    }
    removeEventListener(_type: "statechange", heard: () => void): void {
      this.#heard.delete(heard);
    }
    /** Whether anything still listens to it. */
    get followed(): boolean {
      return this.#heard.size > 0;
    }
    to(state: string): void {
      this.state = state;
      for (const heard of [...this.#heard]) heard();
    }
  }

  const SEC = 1000;
  const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

  /** A browser with the older keeper answering, and what each look at the host does. */
  function browser(looks: ((site: Site) => Promise<void> | void)[]): Site {
    const site: Site = {
      older: new Keeper("activated", OLD.id),
      installing: null,
      waiting: null,
      active: null,
      looked: 0,
      askings: [],
      stood: [],
      ended: null,
      update: async () => {
        const look = looks[Math.min(site.looked, looks.length - 1)];
        site.looked += 1;
        await look?.(site);
      },
      answers: async (keeper, within) => {
        site.askings.push(Math.round(Date.now() - site.began));
        if (keeper.after === null || keeper.after > within) {
          // Its word comes so much sooner for the next asking, as in a line that moves.
          if (keeper.after !== null) keeper.after -= within;
          await pause(within);
          return null;
        }
        await pause(keeper.after);
        return keeper.says;
      },
      began: Date.now(),
    };
    site.active = site.older;
    return site;
  }
  interface Site {
    older: Keeper;
    installing: Keeper | null;
    waiting: Keeper | null;
    active: Keeper | null;
    looked: number;
    /** When each asking of a keeper was made, in milliseconds from the beginning. */
    askings: number[];
    stood: Standing[];
    /** How it ended, and after how many milliseconds. */
    ended: { brought: boolean; after: number } | null;
    update(): Promise<void>;
    answers(keeper: Keeper, within: number): Promise<string | null>;
    began: number;
  }

  /** Begin a handover in this browser; it goes on as the clock is moved. */
  function begun(site: Site): Site {
    const with_: Handover<Keeper> = {
      registration: site,
      answers: site.answers,
      pause,
      now: () => Date.now(),
    };
    site.began = Date.now();
    void handOver(NEW.id, with_, (how) => site.stood.push(how)).then((brought) => {
      site.ended = { brought, after: Date.now() - site.began };
    });
    return site;
  }
  const passes = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);

  /** A newer keeper arrives at this look, and is fetching its release. */
  const arrives = (site: Site): Keeper => {
    const newer = new Keeper("installing", NEW.id);
    site.installing = newer;
    return newer;
  };
  /** It keeps its release, and waits for the keeper before it. */
  const keeps = (site: Site, newer: Keeper): void => {
    site.installing = null;
    site.waiting = newer;
    newer.to("installed");
  };
  /** The browser changes over to it. */
  const takesOver = (site: Site, newer: Keeper): void => {
    site.waiting = null;
    site.active = newer;
    newer.to("activating");
    newer.to("activated");
  };

  it("with nothing in its way: the newer keeper arrives, keeps its release, takes over and says so", async () => {
    let newer!: Keeper;
    const site = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(300);
    keeps(site, newer);
    await passes(20);
    takesOver(site, newer);
    await passes(20);
    expect(site.ended).toEqual({ brought: true, after: 330 });
    // It was never said to be waiting: a moment at rest is no wait.
    expect(site.stood).toEqual(["fetching"]);
    await passes(10 * SEC);
    expect(site.stood).toEqual(["fetching"]);
    expect(newer.followed).toBe(false);
  });

  it("where the browser's look does not answer: a keeper that arrives meanwhile is followed all the same", async () => {
    let newer!: Keeper;
    const site = begun(
      browser([
        (at) => {
          newer = arrives(at);
          return new Promise(() => {});
        },
      ]),
    );
    await passes(PATIENCE.look - 1);
    expect(site.ended).toBeNull();
    keeps(site, newer);
    takesOver(site, newer);
    await passes(20);
    expect(site.ended).toEqual({ brought: true, after: PATIENCE.look + 10 });
  });

  it("where the look never answers and nothing arrives: the browser is asked three times, and the copy does not move", async () => {
    const site = begun(browser([() => new Promise(() => {})]));
    await passes(5 * 60 * SEC);
    expect(site.looked).toBe(PATIENCE.looks);
    expect(site.ended).toEqual({
      brought: false,
      after: PATIENCE.looks * (PATIENCE.look + 10) + (PATIENCE.looks - 1) * PATIENCE.between,
    });
    expect(site.stood).toEqual([]);
  });

  it("where the look is refused, or the host still has the older file at that place: the browser looks again, and follows what then arrives", async () => {
    for (const first of [() => Promise.reject(new Error("no answer")), () => {}]) {
      let newer!: Keeper;
      const site = begun(browser([first, (at) => void (newer = arrives(at))]));
      await passes(PATIENCE.between + 50);
      expect(site.looked).toBe(2);
      keeps(site, newer);
      takesOver(site, newer);
      await passes(20);
      expect(site.ended?.brought).toBe(true);
      // The older keeper was asked once, and said its own release.
      expect(site.askings.length).toBe(2);
    }
    // Refused each time, with the older keeper answering: it ends after the third look.
    const site = begun(browser([() => Promise.reject(new Error("no answer"))]));
    await passes(60 * SEC);
    expect(site.looked).toBe(PATIENCE.looks);
    expect(site.ended).toEqual({ brought: false, after: 3 * 10 + 2 * PATIENCE.between });
  });

  it("where the newer release does not stop arriving: waited for through the whole patience, and then the copy does not move", async () => {
    let newer!: Keeper;
    const site = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(PATIENCE.whole - 1);
    expect(site.ended).toBeNull();
    await passes(1);
    expect(site.ended).toEqual({ brought: false, after: PATIENCE.whole });
    expect(site.stood).toEqual(["fetching"]);
    expect(newer.followed).toBe(false);
  });

  it("where the newer keeper fails: it ends at once", async () => {
    let newer!: Keeper;
    const site = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(700);
    site.installing = null;
    newer.to("redundant");
    await passes(1);
    expect(site.ended).toEqual({ brought: false, after: 700 });
  });

  it("where the keeper before it has something in hand: the newer one is said to be kept and waiting, and is followed until the browser changes over", async () => {
    let newer!: Keeper;
    const site = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(400);
    keeps(site, newer);
    await passes(PATIENCE.settled - 1);
    expect(site.stood).toEqual(["fetching"]);
    await passes(1);
    expect(site.stood).toEqual(["fetching", "waiting"]);
    // A minute and a half later what was in hand has ended.
    await passes(90 * SEC);
    expect(site.ended).toBeNull();
    // Nothing is asked of either keeper while one waits.
    expect(site.askings).toEqual([]);
    takesOver(site, newer);
    await passes(20);
    expect(site.ended).toEqual({ brought: true, after: 400 + PATIENCE.settled + 90 * SEC + 10 });
    expect(site.stood).toEqual(["fetching", "waiting"]);
  });

  it("where what is in hand never ends: the whole patience, and then the copy does not move", async () => {
    let newer!: Keeper;
    const site = begun(
      browser([
        (at) => {
          newer = arrives(at);
          keeps(at, newer);
        },
      ]),
    );
    await passes(PATIENCE.whole + SEC);
    expect(site.ended).toEqual({ brought: false, after: PATIENCE.whole });
    expect(site.stood).toEqual(["waiting"]);
  });

  it("where the newer keeper stands still as it takes over: likewise", async () => {
    let newer!: Keeper;
    const site = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(100);
    site.installing = null;
    site.active = newer;
    newer.to("activating");
    await passes(PATIENCE.whole);
    expect(site.ended).toEqual({ brought: false, after: PATIENCE.whole });
  });

  it("where the newer keeper's word waits behind a line of questions: it is asked again, and its word is taken when it comes", async () => {
    // Four and a half seconds: the one asking of four seconds that the page made until step
    // 41a ended with no word (seen on GitHub, in WebKit), and a copy in good order was removed.
    let newer!: Keeper;
    const quick = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(0);
    newer.after = 4500;
    keeps(quick, newer);
    takesOver(quick, newer);
    await passes(10 * SEC);
    expect(quick.ended).toEqual({ brought: true, after: 4500 });
    expect(quick.askings).toEqual([0]);
    // Twelve seconds: asked three times, five seconds apart.
    const slow = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(0);
    newer.after = 12 * SEC;
    keeps(slow, newer);
    takesOver(slow, newer);
    await passes(20 * SEC);
    expect(slow.ended).toEqual({ brought: true, after: 12 * SEC });
    expect(slow.askings).toEqual([0, PATIENCE.asking, 2 * PATIENCE.asking]);
  });

  it("where the newer keeper gives no word at all: asked for half a minute, and then the copy does not move", async () => {
    let newer!: Keeper;
    const site = begun(browser([(at) => void (newer = arrives(at))]));
    await passes(0);
    newer.after = null;
    keeps(site, newer);
    takesOver(site, newer);
    await passes(PATIENCE.answer - 1);
    expect(site.ended).toBeNull();
    await passes(1);
    expect(site.ended).toEqual({ brought: false, after: PATIENCE.answer });
    expect(site.askings.length).toBe(PATIENCE.answer / PATIENCE.asking);
    expect(site.looked).toBe(1);
  });

  it("where the keeper that arrived is of a third release: it ends at once, and the host's own is loaded afresh", async () => {
    const site = begun(
      browser([
        (at) => {
          const third = new Keeper("activated", "cccc3333");
          at.active = third;
        },
      ]),
    );
    await passes(60 * SEC);
    // Nothing was arriving when the look answered, so the browser looked its three times.
    expect(site.ended?.brought).toBe(false);
    expect(site.looked).toBe(PATIENCE.looks);
    let third!: Keeper;
    const arrived = begun(
      browser([
        (at) => {
          third = new Keeper("installing", "cccc3333");
          at.installing = third;
        },
      ]),
    );
    await passes(0);
    keeps(arrived, third);
    takesOver(arrived, third);
    await passes(SEC);
    expect(arrived.ended).toEqual({ brought: false, after: 10 });
    expect(arrived.looked).toBe(1);
  });

  it("where the newer keeper took over before the look answered: its word is enough", async () => {
    const site = begun(
      browser([
        (at) => {
          at.active = new Keeper("activated", NEW.id);
        },
      ]),
    );
    await passes(SEC);
    expect(site.ended).toEqual({ brought: true, after: 10 });
  });

  it("in a browser whose keeper has gone meanwhile: nothing answers, and the copy does not move", async () => {
    const site = browser([() => {}]);
    site.active = null;
    begun(site);
    await passes(60 * SEC);
    expect(site.ended).toEqual({ brought: false, after: 2 * PATIENCE.between });
    expect(site.askings).toEqual([]);
  });
});

describe("what Settings says", () => {
  it("of each state, with the version as the screens write it", () => {
    expect(newestWords({ state: "idle" }, "0.5.0")).toEqual({ words: "", good: true });
    expect(newestWords({ state: "asking" }, "0.5.0").words).toBe(
      "Asking the host for the newest version",
    );
    expect(newestWords({ state: "keeping", version: "0.5.1" }, "0.5.0").words).toBe(
      "Zemp Lite 0.5.1 alpha is being fetched: the page loads again when this browser keeps it",
    );
    expect(newestWords({ state: "waiting", version: "0.5.1" }, "0.5.0")).toEqual({
      words:
        "Zemp Lite 0.5.1 alpha is kept in this browser. The page loads again as soon as the browser changes over to it",
      good: true,
    });
    expect(newestWords({ state: "loading", version: "0.6.0" }, "0.5.0").words).toBe(
      "Loading Zemp Lite 0.6 alpha",
    );
    expect(newestWords({ state: "newest" }, "0.5.0")).toEqual({
      words: "This is the newest version: Zemp Lite 0.5 alpha",
      good: true,
    });
    expect(newestWords({ state: "unknown" }, "0.5.0")).toEqual({
      words:
        "The host did not answer, so the newest version is not known. Check the network, then try again",
      good: false,
    });
    expect(newestWords({ state: "afresh", version: "0.5.1" }, "0.5.0").words).toBe(
      "The copy this browser keeps could not be brought up to date. It is being removed, and Zemp Lite 0.5.1 alpha loaded afresh. No project, file or setting is touched",
    );
  });

  it("holds the link while it is at work, and gives it back where the page stays", () => {
    const busy = (state: Newest) => newestBusy(state);
    expect(busy({ state: "idle" })).toBe(false);
    expect(busy({ state: "newest" })).toBe(false);
    expect(busy({ state: "unknown" })).toBe(false);
    expect(busy({ state: "asking" })).toBe(true);
    expect(busy({ state: "keeping", version: "0.5.1" })).toBe(true);
    expect(busy({ state: "waiting", version: "0.5.1" })).toBe(true);
    expect(busy({ state: "loading", version: "0.5.1" })).toBe(true);
    expect(busy({ state: "afresh", version: "0.5.1" })).toBe(true);
  });
});
