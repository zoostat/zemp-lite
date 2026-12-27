// The frames of every script's latest run, as the Data place lists them (release 0.4, step 7;
// open decision #298, point 6): grouped by script in the order of the project's tree, each
// group headed by its script and the time of its run, and each frame named with its script,
// since two scripts may bind one name to different frames (in the Scratch project `wages` is
// 15,571 rows of 13 variables in `main.zeff` and 18,201 rows of 12 in `plots.zeff`).
//
// A frame is known by its script and its name, written as one key, the script's path and the
// name on two lines. The view file of Zemp Lite 0.3.2 (version 6) knew a frame by its name
// alone; a name of that file is still matched, to the frame of that name of the script the
// page shows first, then of any script, so that a project opened again loses nothing.

import { counted } from "../margin/notes";
import type { FrameInfo } from "../engine/messages";
import type { Run } from "../output/run";
import { shortName } from "../plots/viewer";

/** A frame's key: its script and its name, on two lines. */
export function frameKey(script: string, name: string): string {
  return `${script}\n${name}`;
}

/** A frame's script and name from its key; the script is `null` for a name of 0.3.2's file. */
export function ofFrameKey(key: string): { script: string | null; name: string } {
  const cut = key.indexOf("\n");
  return cut < 0
    ? { script: null, name: key }
    : { script: key.slice(0, cut), name: key.slice(cut + 1) };
}

/** The frames a script's latest run made, the text that made them, and the run. */
export interface FramesOf {
  frames: FrameInfo[];
  /** The text whose run made them: a run of it makes them again. */
  text: string;
  run: Run;
}

/** One frame of a script's latest run, as the menu lists it. */
export interface KeptFrame extends FrameInfo {
  key: string;
  script: string;
  /** The line of the statement that made it, where the run says. */
  line: number | null;
}

/** The frames of one script's latest run. */
export interface FrameGroup {
  script: string;
  /** The script's name as the menu heads its group: the file's name, or its path where two share one. */
  name: string;
  /** The time of day its run began, `H:MM`. */
  clock: string;
  frames: KeptFrame[];
}

/** The line of the statement of a run that made the frame `name`. */
export function lineOf(run: Run, name: string): number | null {
  return run.info.find((one) => one.name === name && one.frame !== null)?.line ?? null;
}

/**
 * The frames of every script's latest run, grouped by script in the order of `scripts` (the
 * project's tree); a script with no frame has no group, and one that is not in the project
 * any more is left out.
 */
export function frameGroups(scripts: string[], kept: Record<string, FramesOf>): FrameGroup[] {
  const ran = scripts.filter((script) => (kept[script]?.frames.length ?? 0) > 0);
  return ran.map((script) => {
    const of = kept[script] as FramesOf;
    return {
      script,
      name: shortName(script, ran),
      clock: of.run.clock,
      frames: of.frames.map((frame) => ({
        ...frame,
        key: frameKey(script, frame.name),
        script,
        line: lineOf(of.run, frame.name),
      })),
    };
  });
}

/**
 * The frame the place shows: the one `wanted` names, by its key or, for a name of 0.3.2's
 * file, by its name in the script `prefer` (the page's) first and then in any script; where
 * it names none that is kept, the first frame of `prefer`'s run, or else the first of all.
 */
export function chosenFrame(
  groups: FrameGroup[],
  wanted: string | null,
  prefer: string | null,
): KeptFrame | null {
  const all = groups.flatMap((group) => group.frames);
  if (wanted !== null) {
    const exact = all.find((frame) => frame.key === wanted);
    if (exact !== undefined) return exact;
    const { script, name } = ofFrameKey(wanted);
    if (script === null) {
      const named = all.filter((frame) => frame.name === name);
      const found = named.find((frame) => frame.script === prefer) ?? named[0];
      if (found !== undefined) return found;
    }
  }
  return all.find((frame) => frame.script === prefer) ?? all[0] ?? null;
}

/**
 * What a view file keeps of a frame (its view, its hidden variables): by the frame's key, or
 * by its name alone where a file of 0.3.2 kept it so.
 */
export function keptFor<T>(kept: Record<string, T>, frame: KeptFrame): T | undefined {
  return kept[frame.key] ?? kept[frame.name];
}

/** The same record with the frame's entry under its key, the entry of 0.3.2 under its name gone. */
export function keptAs<T>(
  kept: Record<string, T>,
  frame: KeptFrame,
  value: T | null,
): Record<string, T> {
  const others = Object.entries(kept).filter(([key]) => key !== frame.key && key !== frame.name);
  return Object.fromEntries(value === null ? others : [...others, [frame.key, value]]);
}

/** How many frames the project's scripts made, each in its latest run: "11 frames", "1 frame". */
export function framesCount(groups: readonly FrameGroup[]): string {
  const count = groups.reduce((sum, group) => sum + group.frames.length, 0);
  return `${counted(count)} ${count === 1 ? "frame" : "frames"}`;
}

/** The line at the head of **Open frame ▾**: "11 frames from 3 scripts". */
export const framesHead = (groups: readonly FrameGroup[]): string =>
  `${framesCount(groups)} from ${groups.length} ${groups.length === 1 ? "script" : "scripts"}`;

/**
 * The frames of a script as **Open frame ▾** lists them (release 0.5, step 10; open decision
 * #476, point 3): each by its name, with its size and the line that made it at its end, under
 * the script and the time of its run.
 */
export function framesOffered(
  group: FrameGroup,
): { id: string; name: string; note: string; group: string }[] {
  return group.frames.map((frame) => ({
    id: frame.key,
    name: frame.name,
    note: `${counted(frame.rows)} × ${counted(frame.variables)}${
      frame.line === null ? "" : `, line ${frame.line}`
    }`,
    group: `${group.name}, run at ${group.clock}`,
  }));
}
