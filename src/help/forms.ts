// A name with two functions (release 0.2.3, step 9g; open decision #215, the owner's choice of
// 24 November 2026): `histogram` is a layer of a plot and a plot of a frame's variable in one
// call; `min` is of two or more values and of a frame's column. Each function has a page of
// its own, told from the other by what it is called on: "histogram · of a frame",
// "histogram · of a plot". The bare name opens a short chooser of the two.
//
// The words are the engine's own (release 0.4, step 2; Zeff 0.10.0): its index gives each
// function the words it tells it from the other by, and `zeff help histogram of a frame`
// prints that function's page alone, under the title "histogram · of a frame". (Until then the
// engine printed both pages one after the other; the print was cut by function here, and the
// words were made here from the type of the function's first value.)
import type { HelpIndex, IndexedFunction } from "../engine/messages";
import { readPage, type HelpDoc } from "./read";

/** Which function of a name: the package that has it, and the type of the value it is called on. */
export interface Form {
  package: string;
  on: string;
}

/** A function of a name that has several: which it is, what the index says of it, and its words. */
export interface Formed {
  form: Form;
  function: IndexedFunction;
  /** What tells it from the others of its name: "of a frame". */
  words: string;
}

/** The type of the value a function is called on, as the index gives it; empty where it takes none. */
export const onOf = (one: IndexedFunction): string => one.first?.type ?? "";

/**
 * The functions of a name, in the index's order, each with the engine's words for it. Where
 * two would read the same (two functions of a frame, in two packages) each says its package too.
 */
export function formsOf(index: HelpIndex | null, name: string): Formed[] {
  const found: Formed[] = [];
  for (const one of index?.packages ?? []) {
    for (const each of one.functions) {
      if (each.name !== name) continue;
      const on = onOf(each);
      found.push({ form: { package: one.name, on }, function: each, words: each.called });
    }
  }
  for (const one of found) {
    const plain = one.function.called;
    if (found.filter((other) => other.function.called === plain).length > 1) {
      one.words = `${plain}, in ${one.form.package}`;
    }
  }
  return found;
}

/**
 * What the engine is asked for the page of one function of a name that has several: the name
 * and the engine's words for it, as `zeff help summary of a frame` is written.
 */
export const askedFor = (one: Formed): string => `${one.function.name} ${one.function.called}`;

/**
 * What the engine is asked for the page a name of the Help place shows: the name; or, for one
 * function of a name that has several, the name and what it is called on.
 */
export function askedOf(index: HelpIndex | null, name: string, form: Form | undefined): string {
  const forms = formsOf(index, name);
  const one = form === undefined ? undefined : forms.find((each) => sameForm(each.form, form));
  return forms.length < 2 || one === undefined ? name : askedFor(one);
}

/** The names of the index that name several functions. */
export function severalOf(index: HelpIndex | null): Set<string> {
  const seen = new Set<string>();
  const several = new Set<string>();
  for (const one of index?.packages ?? []) {
    for (const each of one.functions) {
      if (seen.has(each.name)) several.add(each.name);
      seen.add(each.name);
    }
  }
  return several;
}

/** Whether two forms are the same function of a name. */
export const sameForm = (a: Form | undefined, b: Form | undefined): boolean =>
  a === undefined || b === undefined ? a === b : a.package === b.package && a.on === b.on;

/** One function of a name among those the index has, or none. */
export function formed(index: HelpIndex | null, name: string, form: Form): Formed | null {
  return formsOf(index, name).find((one) => sameForm(one.form, form)) ?? null;
}

/**
 * What a page of a name shows, from the engine's print and the index: the print as it is,
 * where the name is one function (or the print is not of the index's functions); one
 * function's page, where a form is asked for and the print is its page; or the chooser, where
 * the bare name has several. A function of the project's own that has the name is printed in
 * the engine's place, under the bare name, and is shown as it came.
 */
export type Shown =
  | { kind: "whole"; doc: HelpDoc }
  | { kind: "one"; doc: HelpDoc; of: Formed }
  | { kind: "chooser"; forms: Formed[] };

export function shownOf(
  doc: HelpDoc,
  index: HelpIndex | null,
  name: string,
  form: Form | undefined,
): Shown {
  const forms = formsOf(index, name);
  if (forms.length < 2) return { kind: "whole", doc };
  const of = form === undefined ? undefined : forms.find((one) => sameForm(one.form, form));
  if (of === undefined) {
    // The bare name (or a function the index has not): the chooser, in the place of the
    // engine's own; a page of that very name is the project's own function, shown as it came.
    const own = doc.entries.some((entry) => entry.name === name && entry.of === null);
    return own ? { kind: "whole", doc } : { kind: "chooser", forms };
  }
  // One function: its page, which says in its first line which of the name it is.
  const [entry] = doc.entries;
  const its =
    doc.entries.length === 1 &&
    entry !== undefined &&
    entry.name === name &&
    entry.of === of.function.called;
  return its ? { kind: "one", doc, of } : { kind: "whole", doc };
}

/**
 * The form a hover of the script speaks of. The engine's hover on a function's name is the
 * page of the function the call would run, as `zeff help` prints it: its first line says the
 * name, what it does and its package, and the form is the one of that package that does so.
 * None where the hover is not one function's page, or is of none of them.
 */
export function formIn(hover: string, forms: Formed[]): Formed | null {
  const doc = readPage(hover);
  const [entry] = doc.entries;
  if (entry === undefined || doc.entries.length !== 1) return null;
  const ofPackage = forms.filter(
    (one) => one.function.name === entry.name && one.form.package === entry.facts[0],
  );
  if (ofPackage.length === 1) return ofPackage[0] ?? null;
  // Two of one package: the one that does what the first line says.
  const found = ofPackage.filter((one) => one.function.summary === entry.does);
  return found.length === 1 ? (found[0] ?? null) : null;
}
