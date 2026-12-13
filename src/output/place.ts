// Where each block of a run stands: directly under its statement (Zemp Specification,
// section 5). From Zeff 0.8.0 the engine says where each statement begins and ends (its
// outline, told as the first event of a run), so a block stands under the last line the
// engine gives its statement; the interface reads no statement's shape of its own
// (docs/decisions.md, 21 November 2026, release 0.2, step 3).
import type { Ranged } from "../engine/messages";
import { blocks, type Block, type Run } from "./run";

export interface Placed {
  /** The line of the script the block stands under, counted from 1. */
  after: number;
  block: Block;
}

/** The lines of the text that ran. A text that ends with a line break has no line after it. */
export function linesOf(run: Run): string[] {
  const lines = run.text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

/**
 * The last line of the statement that holds line `line`, as the engine's ranges give it; the
 * line itself where no statement holds it (a finding of the check on a line the engine could
 * not read as a statement), and where the engine has not yet said.
 */
export function endOf(ranges: readonly Ranged[] | null, line: number): number {
  const holding = ranges?.find((range) => range.line <= line && line <= range.end);
  return holding === undefined ? line : holding.end;
}

/**
 * The blocks to draw under the lines of a script, of those placed: an error the check found
 * on a line of the script is shown on that line itself (open decision #377), so it is left
 * out of its block, and a block left with nothing to say is left out whole. What the check
 * found elsewhere stays as it was: a warning, an error with no line, one in another file.
 */
export function offLines(all: readonly Placed[], script: string): Placed[] {
  return all.flatMap((one): Placed[] => {
    const { block } = one;
    if (block.check !== true) return [one];
    const kept = block.said.filter(
      (said) =>
        said.kind !== "error" || said.line === null || (said.file !== null && said.file !== script),
    );
    if (kept.length === block.said.length) return [one];
    if (kept.length === 0) return [];
    return [
      {
        after: one.after,
        block: {
          ...block,
          said: kept,
          state: kept.some((said) => said.kind === "error") ? "failed" : "done",
        },
      },
    ];
  });
}

/** The blocks of a run, each with the line it stands under. */
export function placed(run: Run): Placed[] {
  const last = Math.max(linesOf(run).length, 1);
  return blocks(run).map((block) => ({
    after: block.line === null ? last : Math.min(endOf(run.ranges, block.line), last),
    block,
  }));
}
