// The usage of a call as the engine's language server gives it (signature help), read into
// what the strip at the foot and the call's card draw (release 0.5, steps 38 and 39; open
// decision #404). No part of the editor is needed to read it.

export interface Usage {
  /** The usage as the engine writes it: `data.reg(formula, fe: Terms, …)`. */
  usage: string;
  /** Where each of its arguments stands in it, as offsets. */
  parts: [number, number][];
  /** Which of them the cursor is at, or `null`. */
  active: number | null;
  summary: string;
  /** What the engine says of each of them, in their order. */
  docs: string[];
}

/** A signature as the language server sends it. */
export interface Signature {
  label: string;
  documentation?: string;
  parameters?: { label: [number, number]; documentation?: string }[];
  activeParameter?: number;
}

export function usageOf(one: Signature): Usage {
  const parts = (one.parameters ?? []).map((part) => part.label);
  const active = one.activeParameter;
  return {
    usage: one.label,
    parts,
    active: active !== undefined && parts[active] !== undefined ? active : null,
    summary: one.documentation ?? "",
    docs: (one.parameters ?? []).map((part) => part.documentation ?? ""),
  };
}
