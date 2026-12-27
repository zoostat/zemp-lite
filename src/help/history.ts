// The history of the Help place (release 0.2.3, step 3a; open decision #211, part 3): the
// pages this reader opened, in order, with where they now stand among them. **Back** and
// **Forward** go through it as a web browser's do: a page opened after going back drops what
// lay forward, and the same page opened twice in a row is there once. It lasts as long as
// the window; nothing of it is kept with the project.
import { USING_TITLE, usingPage } from "../using/pages";
import type { HelpIndex } from "../engine/messages";
import { formed, sameForm, type Form } from "./forms";
import { COMING_TITLE } from "./coming";
import { LANGUAGE, METHODS } from "./methods";

/** A title as words alone, without the backticks it sets code between: "`for` loops", "for loops". */
export const untitled = (title: string): string => title.replaceAll("`", "");

/**
 * A page of the Help place: Home, where Help starts; what `zeff help <name>` prints for a
 * name (a function's page or a dataset's), and, where the name has two functions (#215),
 * one of them by its `form`, the bare name being the chooser of the two; a package's page, its functions listed from the
 * index of the help; the codes by family, shown from one family where one is named; a
 * code's explained page; a page of the app's own, Using Zemp Lite; a method's page or a page
 * of the language, or the list of either.
 */
export type Stop =
  | { kind: "home" }
  | { kind: "name"; name: string; form?: Form }
  /** The list of the packages the engine ships. */
  | { kind: "packages" }
  | { kind: "package"; name: string }
  | { kind: "codes"; family: string | null }
  | { kind: "code"; code: string }
  /** A page of Using Zemp Lite, by the name of its file; or, with none, the list of them. */
  | { kind: "using"; page: string | null }
  /**
   * A method's page, by its name; or, with none, the methods by topic (release 0.4, step 4;
   * #211, stage 2).
   */
  | { kind: "method"; name: string | null }
  /**
   * The methods of one topic, by the topic's name (release 0.5, step 12; open decision #387,
   * point 5): the front of Help lists the topics, and each opens here.
   */
  | { kind: "topic"; name: string }
  /** A page of the language, by its name; or, with none, the list of them (#211, item 8). */
  | { kind: "language"; name: string | null }
  /**
   * The page "Coming from R or Stata": every function beside what it is in R and in Stata,
   * made by the build from the engine's pages (release 0.4, step 24; #247, K1).
   */
  | { kind: "coming" };

/**
 * What the page of the codes by family is called, in the trail and on its buttons: **Messages**
 * from release 0.5 (step 12; the front of Help as #387 draws it), as the part of a function's
 * page that lists its codes is. It was "Errors and warnings".
 */
export const CODES = "Messages";

/**
 * What the page of the packages is called: **Functions**, from release 0.5 (step 12), since
 * it is where every function is found, by its package. It was "Packages".
 */
export const FUNCTIONS = "Functions";

/** The pages opened, oldest first, and the one shown; `at` is -1 before any is opened. */
export interface History {
  stops: Stop[];
  at: number;
}

/** The pages a history keeps: opening one more forgets the oldest. */
export const KEPT = 200;

export const HOME: Stop = { kind: "home" };

/** A history with nothing opened yet. */
export function begun(): History {
  return { stops: [], at: -1 };
}

/** Whether two stops are the same page. */
export function same(a: Stop, b: Stop): boolean {
  switch (a.kind) {
    case "home":
      return b.kind === "home";
    case "packages":
      return b.kind === "packages";
    case "name":
      return b.kind === "name" && a.name === b.name && sameForm(a.form, b.form);
    case "package":
      return b.kind === "package" && a.name === b.name;
    case "codes":
      return b.kind === "codes" && a.family === b.family;
    case "code":
      return b.kind === "code" && a.code === b.code;
    case "using":
      return b.kind === "using" && a.page === b.page;
    case "method":
      return b.kind === "method" && a.name === b.name;
    case "topic":
      return b.kind === "topic" && a.name === b.name;
    case "language":
      return b.kind === "language" && a.name === b.name;
    case "coming":
      return b.kind === "coming";
  }
}

/** The page shown, or none before any is opened. */
export function here(history: History): Stop | null {
  return history.stops[history.at] ?? null;
}

/**
 * A page opened: it follows the one shown, and what lay forward of that is dropped. The page
 * already shown is not entered again. Past `KEPT` pages the oldest is forgotten.
 */
export function opened(history: History, stop: Stop): History {
  const shown = here(history);
  if (shown !== null && same(shown, stop)) return history;
  const stops = [...history.stops.slice(0, history.at + 1), stop].slice(-KEPT);
  return { stops, at: stops.length - 1 };
}

/** The page Back goes to, or none where this is the first. */
export function before(history: History): Stop | null {
  return history.at > 0 ? (history.stops[history.at - 1] ?? null) : null;
}

/** The page Forward goes to, or none where this is the last. */
export function after(history: History): Stop | null {
  return history.stops[history.at + 1] ?? null;
}

/** One page back; the same history where there is nowhere to go. */
export function back(history: History): History {
  return before(history) === null ? history : { stops: history.stops, at: history.at - 1 };
}

/** One page forward; the same history where there is nowhere to go. */
export function forward(history: History): History {
  return after(history) === null ? history : { stops: history.stops, at: history.at + 1 };
}

/**
 * What a stop is called, for a button that goes to it: `Home`, a name, a family, or a code;
 * one function of a name that has two, with the engine's words for it from the index
 * (`summary of a frame`).
 */
export function called(stop: Stop, index: HelpIndex | null = null): string {
  switch (stop.kind) {
    case "home":
      return "Home";
    case "packages":
      return FUNCTIONS;
    case "topic":
      return stop.name;
    case "name": {
      const one = stop.form === undefined ? null : formed(index, stop.name, stop.form);
      return one === null ? stop.name : `${stop.name} ${one.words}`;
    }
    case "package":
      return stop.name;
    case "codes":
      return stop.family ?? CODES;
    case "code":
      return stop.code;
    case "using":
      return stop.page === null ? USING_TITLE : (usingPage(stop.page)?.title ?? stop.page);
    case "method":
      return stop.name === null ? METHODS : untitled(stop.name);
    case "language":
      return stop.name === null ? LANGUAGE : untitled(stop.name);
    case "coming":
      return COMING_TITLE;
  }
}
