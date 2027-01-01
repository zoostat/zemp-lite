// The usage of a call on one line of the strip at the foot of the script (release 0.5, step
// 38; open decision #404, point 6): whole where it fits, and otherwise cut between its
// arguments, so that the one being written stays in view with as many of those round it as
// there is room for.
import type { Usage } from "./signature";

/** The line, in its three pieces: what stands before the argument being written, it, and the rest. */
export interface Line {
  before: string;
  now: string;
  after: string;
}

/** What stands for the arguments left out, where the usage is cut short. */
const LEFT_OUT = "…";

const tidy = (text: string): string => text.replace(/\s+/g, " ");

/** The usage in `room` characters. Where no argument inside the brackets is being written, its beginning is kept. */
export function lineOf({ usage, parts: told, active: at }: Usage, room: number): Line {
  // The engine counts the value before the dot among the arguments (`data` of `data.reg(`),
  // and `...` after every other, wherever it is written: here, those inside the brackets, in
  // the order they are written.
  const bracket = usage.indexOf("(");
  const parts = told.filter(([from]) => from > bracket).sort((a, b) => a[0] - b[0]);
  const now = at === null ? -1 : parts.indexOf(told[at] as [number, number]);
  const active = now < 0 ? null : now;
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (first === undefined || last === undefined) {
    return { before: tidy(usage), now: "", after: "" };
  }
  const head = tidy(usage.slice(0, first[0])).trimEnd();
  const tail = tidy(usage.slice(last[1])).replace(/\s+\)/g, ")").trimStart();
  const names = parts.map(([from, to]) => tidy(usage.slice(from, to)));
  // What stands between two arguments, as the engine has it: `, `, or `, ..., `.
  const between = parts.map(([, to], at) =>
    at === parts.length - 1 ? "" : tidy(usage.slice(to, (parts[at + 1] as [number, number])[0])),
  );
  /** The line with the arguments from one to another, and an ellipsis for those left out. */
  const cut = (from: number, to: number): Line => {
    const run = (a: number, b: number) =>
      names
        .slice(a, b)
        .map((name, at) => name + (a + at < to ? (between[a + at] as string) : ""))
        .join("");
    const opens = head + (from > 0 ? `${LEFT_OUT}, ` : "");
    const closes = (to < names.length - 1 ? `, ${LEFT_OUT}` : "") + tail;
    if (active === null) return { before: opens + run(from, to + 1) + closes, now: "", after: "" };
    return {
      before: opens + run(from, active),
      now: names[active] as string,
      after: (active < to ? (between[active] as string) : "") + run(active + 1, to + 1) + closes,
    };
  };
  const long = (line: Line) => [...(line.before + line.now + line.after)].length;
  let from = active ?? 0;
  let to = active ?? 0;
  // One more at the right, then one more at the left, while there is room for either.
  for (;;) {
    const right = to < names.length - 1 && long(cut(from, to + 1)) <= room;
    if (right) to += 1;
    const left = from > 0 && long(cut(from - 1, to)) <= room;
    if (left) from -= 1;
    if (!right && !left) break;
  }
  // The whole may fit where one more at a time, with its ellipsis, did not.
  const whole = cut(0, names.length - 1);
  return long(whole) <= room ? whole : cut(from, to);
}

/** The sign after an argument that is written, and after one that is written wrongly. */
export const TICKS = { written: "✓", wrong: "✕" } as const;
export type Tick = keyof typeof TICKS;

/**
 * The usage with a sign after each argument the call writes (release 0.5, step 39; #404,
 * point 6): a tick, or a cross where what is written is wrong. `ticks` is by the arguments'
 * places in the usage's parts, from the card's reading (`ticksOf` of `card.ts`). The sign is
 * made part of its argument, so that the two are cut from the line together.
 */
export function ticked(usage: Usage, ticks: Readonly<Record<number, Tick>>): Usage {
  const order = usage.parts.map((part, at) => ({ part, at })).sort((a, b) => a.part[0] - b.part[0]);
  const parts = usage.parts.map((part): [number, number] => [part[0], part[1]]);
  let text = "";
  let from = 0;
  for (const { part, at } of order) {
    text += usage.usage.slice(from, part[0]);
    const begins = text.length;
    text += usage.usage.slice(part[0], part[1]);
    const tick = ticks[at];
    if (tick !== undefined) text += ` ${TICKS[tick]}`;
    parts[at] = [begins, text.length];
    from = part[1];
  }
  return { ...usage, usage: text + usage.usage.slice(from), parts };
}

/** A piece of the strip's line in its pieces: the words, and each sign apart, to be coloured. */
export function signsIn(text: string): { text: string; tick: Tick | null }[] {
  return text
    .split(/(✓|✕)/)
    .filter((piece) => piece !== "")
    .map((piece) => ({
      text: piece,
      tick: piece === TICKS.written ? "written" : piece === TICKS.wrong ? "wrong" : null,
    }));
}
