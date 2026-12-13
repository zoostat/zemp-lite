// Where each block of a run stands: directly under its statement (Zemp Specification,
// section 5). From Zeff 0.8.0 the engine says where each statement begins and ends (its
// outline, told as the first event of a run), so a block stands under the last line the
// engine gives its statement; the interface reads no statement's shape of its own
// (docs/decisions.md, 21 November 2026, release 0.2, step 3).
import type { Ranged } from "../engine/messages";
import { ranError } from "./problems";
import { blocks, boundPlots, type Block, type Run, type Said } from "./run";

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
 * The blocks to draw under the lines of a script, of those placed. What the engine says of a
 * line of the script is shown on that line itself (open decision #377): an error or a warning
 * the check found there, the error that stopped a run at a statement, a warning a statement
 * gave. So it is left out of its block, a statement's block that is left with nothing to show
 * is left out whole, and one that failed is no longer always open: what it printed before it
 * failed is its output, as any statement's. What is said elsewhere stays as it was: a note,
 * what the check found with no line or in another file, an error raised in a module.
 */
export function offLines(all: readonly Placed[], script: string, run: Run): Placed[] {
  const ours = (one: Said) => one.file === null || one.file === script;
  const bound = boundPlots(run);
  return all.flatMap((one): Placed[] => {
    const { block } = one;
    if (block.line === null) return [one];
    // The record of the error that stopped the run here, where it is on a line of the script.
    const end = run.info.find((info) => info.line === block.line)?.end ?? block.line;
    const stopped =
      block.state === "failed" &&
      ranError(block.error, block.line, end, script, run.text).length > 0;
    const kept = block.said.filter((said) =>
      block.check === true
        ? !((said.kind === "error" || said.kind === "warning") && said.line !== null && ours(said))
        : !(said.kind === "warning" && ours(said)) &&
          !(said.kind === "error" && stopped && ours(said)),
    );
    if (kept.length === block.said.length) return [one];
    const failed = kept.some((said) => said.kind === "error");
    const nothing =
      kept.length === 0 &&
      block.printed === "" &&
      block.passes.length === 0 &&
      block.state !== "running" &&
      (block.check === true || !bound.has(block.line));
    if (nothing) return [];
    return [
      {
        after: one.after,
        block: {
          ...block,
          said: kept,
          state: block.state === "running" ? "running" : failed ? "failed" : "done",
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
