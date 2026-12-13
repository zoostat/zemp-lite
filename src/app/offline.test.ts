import { describe, expect, it } from "vitest";
import { keptWords, saidOf, standing, withoutTheApp } from "./offline";

describe("what the keeper says", () => {
  it("is read where it is what a keeper says, and not otherwise", () => {
    expect(saidOf({ release: "a", releases: ["a", "b"], bytes: 12 })).toEqual({
      release: "a",
      releases: ["a", "b"],
      bytes: 12,
    });
    expect(saidOf({ release: "a", releases: ["a"] })?.bytes).toBe(0);
    expect(saidOf({ release: "a", releases: ["a"], bytes: -1 })?.bytes).toBe(0);
    expect(saidOf(null)).toBeNull();
    expect(saidOf("kept")).toBeNull();
    expect(saidOf({ release: 1, releases: [] })).toBeNull();
    expect(saidOf({ release: "a", releases: "a" })).toBeNull();
    expect(saidOf({ release: "a", releases: ["a", 2] })).toBeNull();
  });
});

describe("how a window stands", () => {
  const said = (release: string, releases: string[]) => ({ release, releases, bytes: 0 });

  it("is kept where its own release is kept and the keeper answers with it", () => {
    expect(standing("a", said("a", ["a"]), false)).toEqual({ kept: "kept", newer: false });
  });

  it("is being kept while a keeper is at work, and a newer release is not yet said", () => {
    expect(standing("a", null, true)).toEqual({ kept: "keeping", newer: false });
    expect(standing("b", said("a", ["a"]), true)).toEqual({ kept: "keeping", newer: false });
    expect(standing("a", said("a", ["a"]), true)).toEqual({ kept: "kept", newer: false });
  });

  it("has a newer release ready once the keeper answers with another and none is at work", () => {
    expect(standing("a", said("b", ["a", "b"]), false)).toEqual({ kept: "kept", newer: true });
    expect(standing("a", said("b", ["b"]), false)).toEqual({ kept: "not", newer: true });
  });

  it("is not kept where no keeper answers and none is at work", () => {
    expect(standing("a", null, false)).toEqual({ kept: "not", newer: false });
  });
});

describe("the words of Settings", () => {
  it("say each standing, the good ones marked so", () => {
    expect(keptWords("kept", false)).toEqual({
      words: "Kept in this browser: it opens and runs with no network",
      good: true,
    });
    expect(keptWords("kept", true).words).toContain("A newer version has arrived");
    expect(keptWords("kept", true).good).toBe(true);
    expect(keptWords("keeping", false)).toEqual({
      words: "Being fetched, to be kept in this browser",
      good: true,
    });
    expect(keptWords("not", false).good).toBe(false);
    expect(keptWords("not", false).words).toContain("fetched again at the next visit");
    expect(keptWords("cannot", false)).toEqual({
      words: "Not kept: in this browser it needs the network to open",
      good: false,
    });
  });
});

describe("the space the projects take", () => {
  it("is the site's less what is kept of the app, and never less than nothing", () => {
    expect(withoutTheApp({ usage: 25_000_000, quota: 100 }, 20_000_000)).toEqual({
      usage: 5_000_000,
      quota: 100,
    });
    expect(withoutTheApp({ usage: 1000 }, 20_000_000)).toEqual({ usage: 0 });
    expect(withoutTheApp({ usage: 1000 }, 0)).toEqual({ usage: 1000 });
  });

  it("is left as the browser gave it where it gave no figure", () => {
    expect(withoutTheApp(null, 5)).toBeNull();
    expect(withoutTheApp(undefined, 5)).toBeUndefined();
    expect(withoutTheApp({ quota: 9 }, 5)).toEqual({ quota: 9 });
  });
});
