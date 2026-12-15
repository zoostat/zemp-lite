// The trail at the head of a page of Help (release 0.2.3, steps 3b and 9c; open decision #211,
// part 3 and item 13): where the page stands, each step before the last a link. It stands
// beside **Home** and begins with the first step under it: _Packages › stats › t_test_;
// _Errors and warnings › Z01xx › Z0101_; _Using Zemp Lite › Finding help_; _Methods ›
// Adjustment sets_; _The language › for loops_. Home itself has no
// trail: its button is marked as the page open. The steps are worked out from the index of
// the help and the codes by family, which are the engine's; a page the index does not know (a
// function of a later release, a name mistyped) is its own name alone.
import type { CodeFamily, HelpIndex } from "../engine/messages";
import { USING_TITLE, usingPage } from "../using/pages";
import { COMING_TITLE } from "./coming";
import { formed } from "./forms";
import { LANGUAGE, METHODS } from "./methods";
import { CODES, untitled, type Stop } from "./history";

/**
 * A step of the trail: its words; the page it opens, or none for the page shown, which is
 * the last; whether it is a name of the engine's (a package, a function, a code), set in the
 * code's type; and whether it stands beside the step before it, not under it (the second
 * package of a name two packages have).
 */
export interface Step {
  label: string;
  to: Stop | null;
  name: boolean;
  beside: boolean;
}

const word = (label: string, to: Stop | null): Step => ({ label, to, name: false, beside: false });
const name = (label: string, to: Stop | null, beside = false): Step => ({
  label,
  to,
  name: true,
  beside,
});

/** The packages of the index that have a function, or a dataset, of a name. */
export function homesOf(index: HelpIndex | null, of: string): string[] {
  if (index === null) return [];
  const homes = index.packages
    .filter((one) => one.functions.some((f) => f.name === of))
    .map((one) => one.name);
  const shipped = index.datasets.some((one) => one.name === of);
  const datasets = index.packages.some((one) => one.name === "datasets");
  if (shipped && datasets && !homes.includes("datasets")) homes.push("datasets");
  return homes;
}

/** The family a code is of, by its pattern (`Z01xx`), or none where no family lists it. */
export function familyOf(families: CodeFamily[] | null, code: string): string | null {
  return families?.find((one) => one.codes.some((c) => c.code === code))?.name ?? null;
}

/** The trail of a page. Its last step is the page itself and opens nothing. */
export function trailOf(
  stop: Stop,
  index: HelpIndex | null,
  families: CodeFamily[] | null,
): Step[] {
  const packages = (last: boolean) => word("Packages", last ? null : { kind: "packages" });
  const codes = (last: boolean) => word(CODES, last ? null : { kind: "codes", family: null });
  switch (stop.kind) {
    case "home":
      return [];
    case "packages":
      return [packages(true)];
    case "package":
      return [packages(false), name(stop.name, null)];
    case "name": {
      // One function of a name that has two: under its own package, then the name, which
      // opens the chooser of the two, then what this one is called on.
      const one = stop.form === undefined ? null : formed(index, stop.name, stop.form);
      if (one !== null) {
        return [
          packages(false),
          name(one.form.package, { kind: "package", name: one.form.package }),
          name(stop.name, { kind: "name", name: stop.name }),
          word(one.words, null),
        ];
      }
      const homes = homesOf(index, stop.name);
      if (homes.length === 0) return [name(stop.name, null)];
      return [
        packages(false),
        ...homes.map((home, at) => name(home, { kind: "package", name: home }, at > 0)),
        name(stop.name, null),
      ];
    }
    case "codes":
      return stop.family === null ? [codes(true)] : [codes(false), name(stop.family, null)];
    case "using":
      return stop.page === null
        ? [word(USING_TITLE, null)]
        : [
            word(USING_TITLE, { kind: "using", page: null }),
            word(usingPage(stop.page)?.title ?? stop.page, null),
          ];
    case "method":
      return stop.name === null
        ? [word(METHODS, null)]
        : [word(METHODS, { kind: "method", name: null }), word(untitled(stop.name), null)];
    case "language":
      return stop.name === null
        ? [word(LANGUAGE, null)]
        : [word(LANGUAGE, { kind: "language", name: null }), word(untitled(stop.name), null)];
    case "coming":
      return [word(COMING_TITLE, null)];
    case "code": {
      const family = familyOf(families, stop.code);
      return [
        codes(false),
        ...(family === null ? [] : [name(family, { kind: "codes", family })]),
        name(stop.code, null),
      ];
    }
  }
}
