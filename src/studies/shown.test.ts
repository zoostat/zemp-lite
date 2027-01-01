// Which studies the projects screen shows, the state of each, and what is said of one that
// could not be downloaded (release 0.4.1, step 19; open decision #433, amended, points 1 and 2).
import { describe, expect, it } from "vitest";
import { FetchError } from "../paper/fetching";
import { slipsIn } from "../using/style";
import { STUDIES, type Study } from "./list";
import { NotHere } from "./studies";
import {
  FIVE,
  NO_NETWORK,
  SHOWN,
  copied,
  downloaded,
  notDownloaded,
  notMade,
  shownOf,
  someOf,
  type Coming,
} from "./shown";

/** A source of numbers that gives the same ones each time it is made from the same seed. */
function seeded(seed: number): () => number {
  let now = seed >>> 0;
  return () => {
    now = (Math.imul(now, 1664525) + 1013904223) >>> 0;
    return now / 2 ** 32;
  };
}

const eight = ["a", "b", "c", "d", "e", "f", "g", "h"];

describe("five of the eight studies, drawn at random", () => {
  it("are five, none twice, in the order the list has them", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const drawn = someOf(eight, seeded(seed), 5);
      expect(drawn.length, String(seed)).toBe(5);
      expect(new Set(drawn).size, String(seed)).toBe(5);
      expect(drawn, String(seed)).toEqual(eight.filter((one) => drawn.includes(one)));
    }
  });

  it("are another five from another draw, and each of the 56 fives comes as often as any other", () => {
    const draws = new Map<string, number>();
    const random = seeded(1855);
    const times = 56_000;
    for (let draw = 0; draw < times; draw += 1) {
      const drawn = someOf(eight, random, 5).join("");
      draws.set(drawn, (draws.get(drawn) ?? 0) + 1);
    }
    // Five of eight can be chosen in 56 ways: each is expected 1,000 times of 56,000, with a
    // standard deviation of 31, and every one is within five of them.
    expect(draws.size).toBe(56);
    for (const [drawn, count] of draws) expect(Math.abs(count - 1000), drawn).toBeLessThan(155);
  });

  it("are the same five from the same numbers, and fair: each study is shown about five times in eight", () => {
    expect(someOf(eight, seeded(7), 5)).toEqual(someOf(eight, seeded(7), 5));
    const times = new Map(eight.map((one) => [one, 0]));
    const draws = 8000;
    const random = seeded(2026);
    for (let draw = 0; draw < draws; draw += 1) {
      for (const one of someOf(eight, random, 5)) times.set(one, (times.get(one) ?? 0) + 1);
    }
    for (const [one, count] of times) {
      // 5,000 expected of 8,000, with a standard deviation of 43: within five of them.
      expect(Math.abs(count - 5000), one).toBeLessThan(215);
    }
  });

  it("are all of a list that has no more, and none of an empty one", () => {
    expect(someOf(["a", "b", "c"], seeded(1), 5)).toEqual(["a", "b", "c"]);
    expect(someOf([], seeded(1), 5)).toEqual([]);
    expect(someOf(eight, seeded(1), 0)).toEqual([]);
  });

  it("the screen's five are drawn once, when the page is loaded: five of the eight, the same each time they are read", async () => {
    expect(SHOWN).toBe(5);
    expect(FIVE.length).toBe(5);
    expect(new Set(FIVE.map((study) => study.name)).size).toBe(5);
    expect(FIVE).toEqual(STUDIES.filter((study) => FIVE.includes(study)));
    // Read again, by another screen of the same page: the same five.
    const again = await import("./shown");
    expect(again.FIVE).toBe(FIVE);
  });
});

const study = STUDIES.find((one) => one.name === "orings") as Study;
const none: Record<string, Coming | undefined> = {};

describe("a study's three states", () => {
  it("is not here until it is kept: Download, greyed where there is no network", () => {
    expect(shownOf(study, [], none, true)).toEqual({ kind: "there", network: true });
    expect(shownOf(study, [], none, false)).toEqual({ kind: "there", network: false });
    expect(shownOf(study, ["star"], none, true)).toEqual({ kind: "there", network: true });
  });

  it("is on its way while it is fetched: how far, then checking, whatever is kept meanwhile", () => {
    const coming = (now: Coming) => shownOf(study, [], { orings: now }, true);
    expect(coming({ share: 0, checking: false, again: false })).toEqual({
      kind: "coming",
      share: 0,
      words: "Downloading",
    });
    expect(coming({ share: 0.4, checking: false, again: false })).toEqual({
      kind: "coming",
      share: 0.4,
      words: "Downloading",
    });
    expect(coming({ share: 1, checking: true, again: false })).toEqual({
      kind: "coming",
      share: 1,
      words: "Checking",
    });
    // The host does not have the file yet, and is asked again.
    expect(coming({ share: 0, checking: false, again: true })).toEqual({
      kind: "coming",
      share: 0,
      words: "Waiting for the server",
    });
    // A share out of its bounds is brought within them.
    expect(coming({ share: 1.2, checking: false, again: false })).toMatchObject({ share: 1 });
    expect(coming({ share: -1, checking: false, again: false })).toMatchObject({ share: 0 });
    // It is on its way even where an older copy is here, and with the network gone meanwhile.
    expect(
      shownOf(study, ["orings"], { orings: { share: 0.5, checking: false, again: false } }, false)
        .kind,
    ).toBe("coming");
  });

  it("is here once it is kept: Open and Fresh copy, with a network or with none", () => {
    expect(shownOf(study, ["orings"], none, true)).toEqual({ kind: "here" });
    expect(shownOf(study, ["orings"], none, false)).toEqual({ kind: "here" });
    // Another study on its way changes nothing of this one.
    expect(
      shownOf(study, ["orings"], { star: { share: 0.5, checking: false, again: false } }, true),
    ).toEqual({ kind: "here" });
  });
});

describe("what is said of a study that could not be downloaded", () => {
  const whys = ["no-answer", "not-yet", "updated", "refused", "stopped", "wrong"] as const;

  it("says each reason in its own words, names the study, and says what to do", () => {
    const said = whys.map((why) =>
      notDownloaded(study, new FetchError("the particulars", why), true),
    );
    expect(new Set(said).size).toBe(whys.length);
    for (const words of said) {
      expect(words).toContain("“The O-rings of the Challenger”");
      expect(words).toMatch(/Press Download again|then press Download/);
      // The particulars are for a report, not for the row.
      expect(words).not.toContain("the particulars");
    }
    const of = (why: (typeof whys)[number]) => notDownloaded(study, new FetchError("x", why), true);
    expect(of("no-answer")).toBe(
      "“The O-rings of the Challenger” was not downloaded, because nothing answered. Check the network, then press Download again.",
    );
    expect(of("not-yet")).toBe(
      "“The O-rings of the Challenger” could not be downloaded just now. Press Download again in a minute.",
    );
    expect(of("refused")).toBe(
      "“The O-rings of the Challenger” was not downloaded, because the server refused it. Press Download again in a minute.",
    );
    expect(of("stopped")).toBe(
      "“The O-rings of the Challenger” stopped arriving before all of it had come, and nothing of it was kept. Press Download again.",
    );
    expect(of("wrong")).toBe(
      "What came for “The O-rings of the Challenger” was not the study of this version, so nothing of it was kept. Press Download again.",
    );
  });

  it("tells a reader who is to load the page again that their work is kept, or to export it first where the browser does not keep it", () => {
    const updated = new FetchError("x", "updated");
    expect(notDownloaded(study, updated, true)).toBe(
      "Zemp Lite was updated while this window was open, and the server no longer has this window's copy of “The O-rings of the Challenger”. Load the page again to use the new version, then press Download. Your work is kept in this browser.",
    );
    // A private window keeps a project only for the life of the page: loading it again
    // would lose the reader's work, so they are told to export first.
    expect(notDownloaded(study, updated, false)).toBe(
      "Zemp Lite was updated while this window was open, and the server no longer has this window's copy of “The O-rings of the Challenger”. This browser keeps a project only until the page is loaded again. Export your projects first, then load the page again.",
    );
    // No other reason sends the reader to load the page again, in either kind of browser.
    for (const why of whys) {
      if (why === "updated") continue;
      for (const lasting of [true, false]) {
        expect(notDownloaded(study, new FetchError("x", why), lasting)).not.toMatch(
          /[Ll]oad the page/,
        );
      }
    }
  });

  it("says in the browser's own words why a study that came could not be kept", () => {
    expect(
      notDownloaded(
        study,
        new DOMException("The quota has been exceeded.", "QuotaExceededError"),
        true,
      ),
    ).toBe(
      "“The O-rings of the Challenger” was downloaded, and this browser could not keep it (The quota has been exceeded). Nothing of it was kept.",
    );
    expect(notMade(study, new Error("That name is taken."))).toBe(
      "A project could not be made of “The O-rings of the Challenger” (That name is taken). The study is still in this browser.",
    );
  });

  it("says that a study is gone from the browser, where it is, and how to have it again", () => {
    expect(notMade(study, new NotHere(study))).toBe(
      "“The O-rings of the Challenger” is no longer in this browser, so no project was made of it. Press Download to have it again.",
    );
  });

  it("is in the house style, every sentence of it", () => {
    const all = [
      NO_NETWORK,
      ...whys.map((why) => notDownloaded(study, new FetchError("x", why), true)),
      notDownloaded(study, new FetchError("x", "updated"), false),
      notDownloaded(study, new Error("No room"), true),
      notMade(study, new Error("No room")),
      notMade(study, new NotHere(study)),
      downloaded(study, study.title),
      downloaded(study, `${study.title} 2`),
      copied(study, study.title),
      copied(study, `${study.title} 2`),
    ];
    for (const words of all) expect(slipsIn([words]), words).toEqual([]);
  });
});

describe("what is said of a study that came, and of a fresh copy of it", () => {
  const study = STUDIES.find((one) => one.name === "orings")!;

  it("says that the study is among the projects, and names the project only where its name is not the study's title", () => {
    expect(downloaded(study, "The O-rings of the Challenger")).toBe(
      "The O-rings of the Challenger downloaded, and among your projects",
    );
    // The reader had a project of that name already: theirs of the study has the next free one.
    expect(downloaded(study, "The O-rings of the Challenger 2")).toBe(
      "The O-rings of the Challenger downloaded, and among your projects as The O-rings of the Challenger 2",
    );
  });

  it("says under which name a fresh copy stands beside the reader's own", () => {
    expect(copied(study, "The O-rings of the Challenger 2")).toBe(
      "A fresh copy of The O-rings of the Challenger added to your projects as The O-rings of the Challenger 2",
    );
    // The reader has none of this study left: the fresh copy has the study's title.
    expect(copied(study, "The O-rings of the Challenger")).toBe(
      "A fresh copy of The O-rings of the Challenger added to your projects",
    );
  });
});
