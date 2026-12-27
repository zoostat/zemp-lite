// The buttons of the two bars (release 0.4.1, step 15; open decision #403, points 8 and 9):
// each switch kept and read, and what a browser that last ran 0.4 keeps.
import { describe, expect, it } from "vitest";
import {
  BARS_KEY,
  BAR_BUTTONS,
  USUAL_BARS,
  asStarted,
  drawnBar,
  keepBars,
  keptBars,
  shownWords,
  switched,
  type BarName,
  type Bars,
} from "./bars";
import { SETTING_KEYS } from "../app/finish";
import type { Kept } from "./theme";

/** A browser's store, with what it holds read as a plain record. */
function storage(start: Record<string, string> = {}): Kept & { held: Record<string, string> } {
  const map = new Map(Object.entries(start));
  return {
    get held() {
      return Object.fromEntries(map);
    },
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

const usual = (): Bars => ({ script: { ...USUAL_BARS.script }, paper: { ...USUAL_BARS.paper } });

describe("the buttons of the two bars", () => {
  it("start with every button but Outline, in Script's bar and in Paper's", () => {
    expect(shownWords(USUAL_BARS, "script")).toEqual([
      "Open script ▾",
      "Export ▾",
      "A− 14 A+",
      "Fold all",
      "Unfold all",
      "Margin",
      "Help",
      "Check",
      "Run",
    ]);
    expect(shownWords(USUAL_BARS, "paper")).toEqual([
      "Paper ▾",
      "View ▾",
      "Insert ▾",
      "Find",
      "Show in page",
    ]);
    expect(keptBars(storage())).toEqual(USUAL_BARS);
    expect(asStarted(USUAL_BARS)).toBe(true);
  });

  it("name each button of a bar once, and a usual answer for each", () => {
    for (const bar of Object.keys(BAR_BUTTONS) as BarName[]) {
      const names = BAR_BUTTONS[bar].map(([name]) => name as string);
      expect(new Set(names).size, bar).toBe(names.length);
      expect(Object.keys(USUAL_BARS[bar]).sort(), bar).toEqual([...names].sort());
    }
  });

  for (const bar of Object.keys(BAR_BUTTONS) as BarName[]) {
    for (const [button, words] of BAR_BUTTONS[bar]) {
      it(`keep and read the switch of ${words}, in ${bar}'s bar, and nothing else with it`, () => {
        const kept = storage();
        const bars = usual();
        const shown = bars[bar] as Record<string, boolean>;
        const started = shown[button] ?? false;
        shown[button] = !started;
        keepBars(kept, bars);
        // What is kept is that one button, by its bar and its name.
        expect(JSON.parse(kept.held[BARS_KEY] ?? "")).toEqual({ [bar]: { [button]: !started } });
        expect(keptBars(kept)).toEqual(bars);
        expect(shownWords(keptBars(kept), bar).includes(words)).toBe(!started);
        expect(asStarted(keptBars(kept))).toBe(false);
        // Switched back, the bars are as Zemp Lite starts, and nothing is kept at all.
        shown[button] = started;
        keepBars(kept, bars);
        expect(kept.held).toEqual({});
        expect(keptBars(kept)).toEqual(USUAL_BARS);
      });
    }
  }

  it("are drawn as the bars are laid out, a rule only between two groups that both show a button", () => {
    const words = (bars: Bars, bar: BarName) =>
      drawnBar(bars, bar).map((piece) => (typeof piece === "string" ? piece : piece.words));
    expect(words(USUAL_BARS, "script")).toEqual([
      "Open script ▾",
      "space",
      "Export ▾",
      "A− 14 A+",
      "rule",
      "Fold all",
      "Unfold all",
      "Margin",
      "Help",
      "rule",
      "Check",
      "Run",
    ]);
    expect(words(USUAL_BARS, "paper")).toEqual([
      "Paper ▾",
      "View ▾",
      "rule",
      "Insert ▾",
      "Find",
      "Show in page",
    ]);
    const bars = usual();
    bars.script.open = false;
    bars.script.notes = false;
    bars.script.help = false;
    bars.script.fold = false;
    bars.script.unfold = false;
    bars.paper.insert = false;
    bars.paper.find = false;
    bars.paper.show = false;
    expect(words(bars, "script")).toEqual([
      "space",
      "Export ▾",
      "A− 14 A+",
      "rule",
      "Check",
      "Run",
    ]);
    expect(words(bars, "paper")).toEqual(["Paper ▾", "View ▾"]);
    // Every button of a bar switched off: nothing but the room.
    for (const [button] of BAR_BUTTONS.script) bars.script[button] = false;
    for (const [button] of BAR_BUTTONS.paper) bars.paper[button] = false;
    expect(words(bars, "script")).toEqual(["space"]);
    expect(words(bars, "paper")).toEqual([]);
  });

  it("keep several switches of both bars together", () => {
    const kept = storage();
    const bars = usual();
    bars.script.outline = true;
    bars.script.run = false;
    bars.paper.find = false;
    keepBars(kept, bars);
    expect(switched(bars)).toEqual({
      script: { outline: true, run: false },
      paper: { find: false },
    });
    expect(keptBars(kept)).toEqual(bars);
    expect(shownWords(bars, "script")).toEqual([
      "Open script ▾",
      "Outline",
      "Export ▾",
      "A− 14 A+",
      "Fold all",
      "Unfold all",
      "Margin",
      "Help",
      "Check",
    ]);
  });

  it("kept by 0.4.1 are read with nothing lost: Notes, switched off there, is Margin", () => {
    // Every button of Script's bar as a browser of 0.4.1 keeps them, all switched.
    const kept = storage({
      [BARS_KEY]:
        '{"script":{"outline":true,"notes":false,"fold":false,"unfold":false,"export":false,"size":false,"check":false,"run":false},"paper":{"find":false}}',
    });
    const bars = keptBars(kept);
    // What 0.4.1 had no switch for stands as Zemp Lite starts: Open script ▾.
    // (And Help, from release 0.5, step 13.)
    expect(shownWords(bars, "script")).toEqual(["Open script ▾", "Outline", "Help"]);
    expect(shownWords(bars, "paper")).toEqual(["Paper ▾", "View ▾", "Insert ▾", "Show in page"]);
    // Kept again, they are what they were, to the letter.
    const before = JSON.parse(kept.held[BARS_KEY] ?? "") as unknown;
    keepBars(kept, bars);
    expect(JSON.parse(kept.held[BARS_KEY] ?? "")).toEqual(before);
  });

  it("are as Zemp Lite starts in a browser that last ran 0.4, which keeps nothing of them", () => {
    // Everything a browser of 0.4 keeps of Settings, each with an answer chosen there.
    const kept = storage({
      "zeff-theme": "dark",
      "zemp-code-size": "16",
      "zemp-text-size": "larger",
      "zemp-close-brackets": "off",
      "zemp-after-run": "stay",
      "zemp-completion": "on-key",
      "zemp-run-key": "off",
      "zemp-paper-wrap": "one-line",
      "zemp-paper-spelling": "underlined",
    });
    const before = { ...kept.held };
    expect(keptBars(kept)).toEqual(USUAL_BARS);
    // Reading changes nothing of what 0.4 kept, and neither does keeping the bars.
    expect(kept.held).toEqual(before);
    const bars = usual();
    bars.script.outline = true;
    keepBars(kept, bars);
    expect(kept.held).toEqual({ ...before, [BARS_KEY]: '{"script":{"outline":true}}' });
    // The name is none of those 0.4 kept, and it is forgotten with the settings.
    expect(Object.keys(before)).not.toContain(BARS_KEY);
    expect(SETTING_KEYS).toContain(BARS_KEY);
  });

  it("pass over what is kept and is no answer", () => {
    for (const kept of [
      "",
      "not json",
      "null",
      "7",
      "[]",
      '{"script":7}',
      '{"script":{"outline":"yes"}}',
      '{"plots":{"outline":true}}',
      '{"script":{"no-such-button":false}}',
    ]) {
      expect(keptBars(storage({ [BARS_KEY]: kept })), kept).toEqual(USUAL_BARS);
    }
    // What is an answer is read, beside what is not.
    expect(
      keptBars(storage({ [BARS_KEY]: '{"script":{"run":false,"later":true},"paper":{"view":0}}' })),
    ).toEqual({ ...USUAL_BARS, script: { ...USUAL_BARS.script, run: false } });
  });

  it("hold through a browser that refuses to keep anything", () => {
    const refusing: Kept = {
      getItem: () => {
        throw new Error("refused");
      },
      setItem: () => {
        throw new Error("refused");
      },
    };
    expect(keptBars(refusing)).toEqual(USUAL_BARS);
    expect(() => keepBars(refusing, usual())).not.toThrow();
  });
});
