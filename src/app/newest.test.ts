// **Load the newest version** (release 0.5, step 6; open decision #456, point 2): each way
// it can go, with a browser of the tests' own.
import { describe, expect, it } from "vitest";
import { keeperOf } from "../../tools/keep-lib.mjs";
import {
  loadNewest,
  newestBusy,
  newestWords,
  releaseIn,
  type HostRelease,
  type Newest,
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
    bringUp: (release) => {
      did.push(`bringUp ${release}`);
      if (with_.bringUp === "throws") return Promise.reject(new Error("refused"));
      return Promise.resolve(with_.bringUp ?? true);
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

describe("what Settings says", () => {
  it("of each state, with the version as the screens write it", () => {
    expect(newestWords({ state: "idle" }, "0.5.0")).toEqual({ words: "", good: true });
    expect(newestWords({ state: "asking" }, "0.5.0").words).toBe(
      "Asking the host for the newest version",
    );
    expect(newestWords({ state: "keeping", version: "0.5.1" }, "0.5.0").words).toBe(
      "Zemp Lite 0.5.1 alpha is being fetched: the page loads again when this browser keeps it",
    );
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
    expect(busy({ state: "loading", version: "0.5.1" })).toBe(true);
    expect(busy({ state: "afresh", version: "0.5.1" })).toBe(true);
  });
});
