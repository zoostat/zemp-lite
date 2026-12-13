// Edits in Variables, written as statements (open decision #266, the row Edits in Variables;
// release 0.4, step 9). A variable's name, its label, its value labels, its type and a
// category's levels may be edited in its row or its card; nothing here changes the frame. Each
// edit is the statement it writes, shown first, and **Add to script** puts that statement
// after the last statement that makes or replaces the frame the row shows, so that every
// later statement sees it (the plan's finding 9.9). Nothing changes until the script runs.

import { named } from "./zeff";

/** The types a variable may be converted to by `to` (Language Reference, section 4). */
export const TYPES = ["Int", "Float", "Str", "Bool", "Category", "Date"] as const;
export type TypeName = (typeof TYPES)[number];

/**
 * The types a variable of a type converts to by `to` (Language Reference, section 3.7, the
 * table of conversions, as the engine of 0.10.0 applies it): no other is offered.
 */
export function convertsTo(type: string): TypeName[] {
  const base = /^[A-Za-z]+/.exec(type)?.[0] ?? "";
  const table: Record<string, TypeName[]> = {
    Int: ["Float", "Bool", "Str"],
    Float: ["Int", "Str"],
    Str: ["Int", "Float", "Bool", "Category", "Date"],
    Bool: ["Int", "Float", "Str"],
    Category: ["Str", "Int"],
    Date: ["Str"],
    DateTime: ["Str", "Date"],
  };
  return table[base] ?? [];
}

/** What the variable carries now, for an edit to be told from no edit and to keep its label. */
export interface Now {
  label: string;
  /** Its value labels, by code; empty where it has none. */
  labels: { code: number; text: string }[];
  /** A category's levels in their order; empty for another type. */
  levels: string[];
  ordered: boolean;
}

/** An edit of one variable, as the row or the card holds it while it is made. */
export type Edit =
  | { kind: "name"; to: string }
  | { kind: "label"; text: string }
  | { kind: "labels"; labels: { code: number; text: string }[] }
  | { kind: "type"; to: TypeName }
  | { kind: "levels"; levels: string[]; ordered: boolean };

/**
 * A text as a Zeff string (Language Reference, section 3.2): in double quotes, with the
 * escapes the language has, `\"`, `\\`, `\n`, `\t` and `\r`, and `\u{…}` for any other
 * character that is not drawn.
 */
export function quoted(text: string): string {
  let said = "";
  for (const one of text) {
    if (one === '"') said += '\\"';
    else if (one === "\\") said += "\\\\";
    else if (one === "\n") said += "\\n";
    else if (one === "\t") said += "\\t";
    else if (one === "\r") said += "\\r";
    else if ((one.codePointAt(0) ?? 32) < 32) {
      said += `\\u{${(one.codePointAt(0) ?? 0).toString(16)}}`;
    } else said += one;
  }
  return `"${said}"`;
}

/** Whether a text is a name a variable may be given: an identifier of Zeff. */
export const isName = (text: string): boolean => /^[A-Za-z_][A-Za-z0-9_]*$/.test(text);

/**
 * Why an edit cannot be written, in words for under its field; `null` where it can. A name is
 * an identifier that no other variable of the frame has; value labels are every one a text;
 * and an edit that changes nothing writes nothing.
 */
export function refusal(
  variable: string,
  edit: Edit,
  others: readonly string[],
  now: Now,
): string | null {
  switch (edit.kind) {
    case "name": {
      const to = edit.to.trim();
      if (to === "") return "Type the new name.";
      if (!isName(to)) return "A name is letters, digits and _, and does not begin with a digit.";
      if (to === variable) return "That is its name now.";
      if (others.includes(to)) return `The frame already has a variable named ${to}.`;
      return null;
    }
    case "label":
      return edit.text.trim() === now.label.trim() ? "That is its label now." : null;
    case "labels": {
      if (edit.labels.length === 0) return "It has no values to label.";
      if (edit.labels.some((one) => one.text.trim() === "")) return "Give every value its label.";
      const same =
        edit.labels.length === now.labels.length &&
        edit.labels.every((one, at) => one.text.trim() === now.labels[at]?.text);
      return same ? "Those are its labels now." : null;
    }
    case "type":
      return null;
    case "levels": {
      if (edit.levels.length === 0) return "It has no levels.";
      const same =
        edit.ordered === now.ordered &&
        edit.levels.length === now.levels.length &&
        edit.levels.every((one, at) => one === now.levels[at]);
      return same ? "That is their order now." : null;
    }
  }
}

/**
 * The statement an edit writes, binding the frame again under its own name:
 *
 * - a name: `let wages = wages.rename(gross = wage)`, the new name on the left;
 * - a label: `let wages = wages.label(wage, "Hourly wage")`;
 * - value labels: `let wages = wages.label(female, [0 => "male", 1 => "female"])`;
 * - a type: `let wages = wages.add(educ = educ.to(Float))`;
 * - a category's levels, in their new order: `let wages = wages.add(industry =
 *   category(industry, levels: ["Retail", "Mining"]))`, with `ordered: true` where it is ordered.
 *
 * `add` makes the variable anew, and the engine of 0.10.0 gives the new one no label; so where
 * the variable has a label, a type or a set of levels is written with the label after it,
 * `.label(educ, "Years of schooling")`, and the dictionary keeps what it said.
 */
export function statementFor(frame: string, variable: string, edit: Edit, label = ""): string {
  const f = named(frame);
  const v = named(variable);
  const kept = label.trim() === "" ? "" : `.label(${v}, ${quoted(label.trim())})`;
  const call = (() => {
    switch (edit.kind) {
      case "name":
        return `rename(${named(edit.to.trim())} = ${v})`;
      case "label":
        return `label(${v}, ${quoted(edit.text.trim())})`;
      case "labels":
        return `label(${v}, [${edit.labels
          .map((one) => `${one.code} => ${quoted(one.text.trim())}`)
          .join(", ")}])`;
      case "type":
        return `add(${v} = ${v}.to(${edit.to}))${kept}`;
      case "levels":
        return `add(${v} = category(${v}, levels: [${edit.levels.map(quoted).join(", ")}]${
          edit.ordered ? ", ordered: true" : ""
        }))${kept}`;
    }
  })();
  return `let ${f} = ${f}.${call}`;
}

/**
 * What an edit by `add` does not carry, in words for under the statement; `""` where it
 * carries everything. The new variable has no unit, and one made by `to` has no value labels.
 */
export function notCarried(edit: Edit, unit: string, labelled: boolean): string {
  if (edit.kind !== "type" && edit.kind !== "levels") return "";
  const lost = [
    ...(unit.trim() === "" ? [] : [`its unit (${unit.trim()})`]),
    ...(edit.kind === "type" && labelled ? ["its value labels"] : []),
  ];
  if (lost.length === 0) return "";
  return `add makes the variable anew: ${lost.join(" and ")} ${lost.length > 1 ? "are" : "is"} not carried.`;
}

/** A statement of a script, by its lines and its text. */
export interface Placed {
  line: number;
  end: number;
  text: string;
}

/** Whether a statement makes or replaces a frame: it binds the frame's name with `let`. */
function makes(statement: Placed, frame: string): boolean {
  const name = named(frame).replace(/[.*+?^${}()|[\]\\`]/g, "\\$&");
  // The statement's own first line of code: comments over it are not it.
  const code = statement.text
    .split("\n")
    .find((line) => line.trim() !== "" && !line.trim().startsWith("//"));
  return new RegExp(`^\\s*let\\s+${name}\\s*=(?!=)`).test(code ?? "");
}

/**
 * Where an edit's statement goes (the plan's finding 9.9): after the last statement that makes
 * or replaces the frame the row shows, on the line after that statement's last line; so it
 * stands before every statement that reads the frame as the row shows it, and a statement
 * that read the frame before it was made again is left as it was. `null` where no statement
 * of the script makes the frame (one made by the console line): the statement can be copied,
 * and is not added.
 *
 * `before` counts the statements that read the frame's name before that place: they read it
 * as it was then, and do not see the edit.
 */
export function placeFor(
  statements: readonly Placed[],
  frame: string,
): { after: number; made: number; before: number } | null {
  const last = statements.filter((one) => makes(one, frame)).at(-1);
  if (last === undefined) return null;
  const name = named(frame).replace(/[.*+?^${}()|[\]\\`]/g, "\\$&");
  const word = new RegExp(`(^|[^A-Za-z0-9_.])${name}(?![A-Za-z0-9_])`);
  const bare = (text: string) => text.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/\/\/.*$/gm, "");
  const before = statements.filter(
    (one) => one.end < last.line && !makes(one, frame) && word.test(bare(one.text)),
  ).length;
  return { after: last.end, made: last.line, before };
}
