// The kind of what a statement made, for the dot before its note (release 0.3.2, step 14; open
// decision #247, K5): a frame, a table, a fit or a plot, by the type the engine names. Anything
// else (a number, a text, a list, nothing) has no dot. The dot adds nothing the note's words do
// not say: the type stands in the note beside it.

export type NoteKind = "frame" | "table" | "fit" | "plot";

/** The kinds in the order they are named, each with the token of its colour. */
export const DOTS: Record<NoteKind, "dot-frame" | "dot-table" | "dot-fit" | "dot-plot"> = {
  frame: "dot-frame",
  table: "dot-table",
  fit: "dot-fit",
  plot: "dot-plot",
};

/** The kind of a result by the engine's name of its type; `null` for one that has no dot. */
export function kindOf(type: string | null): NoteKind | null {
  if (type === null) return null;
  if (type === "Frame") return "frame";
  if (type === "Table") return "table";
  if (type === "Plot") return "plot";
  // A fitted model, whichever function fitted it: `RegFit`, `GlmFit`, `IvFit`.
  if (/^[A-Z][A-Za-z]*Fit$/.test(type)) return "fit";
  return null;
}
