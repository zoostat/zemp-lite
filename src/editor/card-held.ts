// The reading of a half-written call, held to the engine the app carries (release 0.5, step
// 39; open decision #404, point 4: "reading a half-written call must be exact"). The card of
// a call says which arguments are written and which is being written from the text alone
// (`card.ts`, `help/call.ts`). Every script of the sample project and of the studies is cut
// after each of its characters, as it stands while it is typed, and each cut is read twice:
// by the card's reading, and by the engine's language server, asked at the cursor. The
// engine is the worker as it is built for the browser (`npm run build:worker`). The scripts
// are shared among three files of tests, which run side by side (`card-cuts-*.node.test.ts`).
import { scripts } from "../../tools/formatted-lib.mjs";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { argAt, callsAround, callsOf, inside, withoutComments, type Call } from "../help/call";
import { functionOf, listed, nowOf, paramsOf, type Param } from "./card";
import { errorsOf, type LineError } from "./errors";
import { usageOf, type Signature, type Usage } from "./usage";

interface Built {
  Project: new (name: string) => {
    language(body: string): string;
    check(path: string, text: string): string;
  };
}

/** What the engine's check finds in a script, as the app reads it onto the script's lines. */
export function problemsOf(text: string): LineError[] {
  const path = "scripts/main.zeff";
  const project = new (wholeEngine<Built>().Project)("card");
  const checked = JSON.parse(project.check(path, text)) as {
    findings: Record<string, unknown>[];
  };
  return errorsOf(checked.findings, path, text);
}

/** Every script of this repository and of the engine's samples, by its name. */
export const everyScript = (): Map<string, string> => scripts();

/**
 * The scripts in six parts of about the same length, each by the folders its scripts are in:
 * a part is one test file, and the files run side by side. A test holds that every script is
 * in exactly one part.
 */
export const PARTS: readonly (readonly string[])[] = [
  ["tests/sandbox/", "examples/studies/cholera/", "examples/studies/engagement/"],
  [
    "examples/studies/orings/",
    "examples/studies/return-to-schooling/",
    "examples/studies/working-from-home/",
  ],
  ["examples/studies/star/", "examples/studies/training/", "examples/studies/two-drugs-for-sleep/"],
  [
    "zeff/samples/binary/",
    "zeff/samples/causal_graph/",
    "zeff/samples/data_cleaning/",
    "zeff/samples/first_engine/",
    "zeff/samples/instruments/",
    "zeff/samples/panel/",
    "zeff/samples/plots/",
  ],
  [
    "zeff/samples/regression/",
    "zeff/samples/replication/",
    "zeff/samples/simulation/",
    "zeff/samples/tests/",
    "zeff/samples/user_functions/",
    "docs/",
  ],
  ["tests/scratch-of-old/", "tests/scripts/", "tests/records/"],
];

/** A conversation with the language server about one script. */
export function server() {
  const project = new (wholeEngine<Built>().Project)("card");
  const textDocument = { uri: "file:///project/scripts/main.zeff" };
  let count = 0;
  const send = (body: object) =>
    (JSON.parse(project.language(JSON.stringify({ jsonrpc: "2.0", ...body }))) as string[]).map(
      (one) => JSON.parse(one) as { id?: number; result?: unknown },
    );
  send({ id: 0, method: "initialize", params: { capabilities: {} } });
  send({ method: "initialized", params: {} });
  const opened = { ...textDocument, languageId: "zeff", version: 1, text: "" };
  send({ method: "textDocument/didOpen", params: { textDocument: opened } });
  let starts = [0];
  return {
    tell(text: string): void {
      count += 1;
      const changed = { textDocument: { ...textDocument, version: count + 1 } };
      send({
        method: "textDocument/didChange",
        params: { ...changed, contentChanges: [{ text }] },
      });
      starts = [0];
      for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) {
        starts.push(at + 1);
      }
    },
    /** The usage the engine gives at a place of the text told last. */
    usage(at: number): Usage | null {
      count += 1;
      let line = starts.length - 1;
      while ((starts[line] as number) > at) line -= 1;
      const position = { line, character: at - (starts[line] as number) };
      const found = send({
        id: count,
        method: "textDocument/signatureHelp",
        params: { textDocument, position },
      }).find((one) => one.id === count)?.result as { signatures?: Signature[] } | null;
      const one = found?.signatures?.[0];
      return one === undefined ? null : usageOf(one);
    },
  };
}

/**
 * Whether the usage writes `...` before another argument (`print(x, ..., sep: Str = " ")`).
 * The engine numbers `...` after every other, and so names the argument after it where the
 * second value without a name is written, which is one of the further values. (Told to the
 * engine's side in the release's record of what was built.)
 */
const restWithin = (params: readonly Param[]): boolean => {
  const rest = params.findIndex((param) => param.kind === "rest");
  return rest >= 0 && rest < params.length - 1;
};

/** What the cuts came to: how many of each kind were met, and every cut read wrongly. */
export interface Held {
  cuts: number;
  /** The cursor in an argument, and the argument being written the one the engine names. */
  inArgument: number;
  /** In an empty room after an argument with its name, where the reading names none. */
  afterNamed: number;
  /** Between plain brackets or braces inside a call, where the engine is silent at the cursor. */
  within: number;
  /** A further value of `print`, which the engine numbers otherwise. */
  rest: number;
  /** A call whose arguments the engine does not list. */
  bare: number;
  /** After a comment with a comma in it, which the engine counts as the end of a value. */
  comment: number;
  wrong: string[];
}

/**
 * Whether a comment stands before a place. The engine counts a comma inside a comment as the
 * end of a value, in the call and in the lines of comment just over its statement, and then
 * names a later argument than is being written. Where the two disagree after a comment, the
 * engine is asked again about the same text with its comments blanked, which it must read as
 * the reading does.
 */
const commented = (text: string, at: number): boolean =>
  withoutComments(text).slice(0, at) !== text.slice(0, at);

/**
 * Cut each script whose name begins with one of `folders` after each of its characters, and
 * hold the reading of each cut to the engine's.
 */
export function cutsHeld(folders: readonly string[]): Held {
  const one = server();
  const held: Held = {
    cuts: 0,
    inArgument: 0,
    afterNamed: 0,
    within: 0,
    rest: 0,
    bare: 0,
    comment: 0,
    wrong: [],
  };
  for (const [name, text] of everyScript()) {
    if (!folders.some((folder) => name.startsWith(folder))) continue;
    const whole = callsOf(text);
    for (let k = 1; k <= text.length; k += 1) {
      const cut = text.slice(0, k);
      const hold = (right: boolean, what: string): void => {
        if (right || held.wrong.length >= 20) return;
        const end = JSON.stringify(cut.slice(Math.max(0, k - 60)));
        held.wrong.push(`${name}, cut after ${k} characters, ${what}: ${end}`);
      };
      one.tell(cut);
      const engine = one.usage(k);
      const around = callsAround(cut, k);
      held.cuts += 1;
      if (around.length === 0) {
        hold(engine === null, `outside every call, where the engine reads ${engine?.usage}`);
        continue;
      }
      const call = around[0] as Call;
      // What is written so far is what the whole call has there: each argument before the
      // last of the cut is as it is in the whole script.
      const full = whole.find((other) => other.open === call.open);
      hold(full?.name === call.name, `a call of ${call.name} the whole script has not`);
      call.args.slice(0, -1).forEach((arg, at) => {
        const same = full?.args[at];
        hold(
          same?.from === arg.from &&
            same.to === arg.to &&
            same.name === arg.name &&
            same.written === arg.written,
          `${arg.written} read otherwise than in the whole script`,
        );
      });
      // Just inside the call's own bracket the engine answers for the call: how the app asks.
      const asked = one.usage(call.open + 1);
      hold(
        asked === null || functionOf(asked.usage) === call.name,
        `${call.name}, asked inside its bracket, where the engine reads ${asked?.usage}`,
      );
      if (engine === null) {
        // Between plain brackets, or the braces of a record, inside a call: the engine gives
        // no usage at the cursor.
        held.within += 1;
        continue;
      }
      hold(asked?.usage === engine.usage, `${call.name}, where the engine reads ${engine.usage}`);
      if (!listed(engine)) {
        held.bare += 1;
        continue;
      }
      const params = paramsOf(engine, call.dotted);
      const now = nowOf(params, call, k);
      const part = now === null ? null : (params[now] as Param).part;
      const names = `the reading names ${now === null ? "none" : (params[now] as Param).name}, the engine ${
        engine.active === null
          ? "none"
          : engine.usage.slice(...(engine.parts[engine.active] as [number, number]))
      }`;
      // How the engine's answer stands to the reading: a kind that is counted, or `null`
      // where the two disagree with no reason known.
      const judged = (active: number | null): Exclude<keyof Held, "wrong"> | null => {
        if (part === active) return argAt(call, k) !== null ? "inArgument" : "cuts";
        if (now !== null && restWithin(params) && (params[now] as Param).kind === "rest") {
          return "rest";
        }
        // An empty room after an argument written with its name: a value may not be written
        // there without a name (Language Reference, section 3.3), so none is being written.
        // The engine counts the values without a name and names the argument at that count.
        if (argAt(call, k) === null && now === null && call.args.some((arg) => arg.name !== null)) {
          return "afterNamed";
        }
        return null;
      };
      let kind = judged(engine.active);
      if (kind === null && commented(cut, k)) {
        one.tell(withoutComments(cut));
        if (judged(one.usage(k)?.active ?? null) !== null) kind = "comment";
      }
      if (kind === null) hold(false, names);
      else if (kind !== "cuts") held[kind] += 1;
    }
  }
  return held;
}

/** What the places of the whole scripts came to. */
export interface Placed {
  places: number;
  /** The cursor in an argument or an empty room, and the argument the one the engine names. */
  same: number;
  /** On an argument's name, before its colon or its equals sign: that argument, where the engine counts places. */
  onName: number;
  /** Before an argument, where a new one written without a name has no place left. */
  noPlace: number;
  rest: number;
  /** After a comment with a comma in it, which the engine counts as the end of a value. */
  comment: number;
  wrong: string[];
}

/**
 * The cursor at each place of each whole script whose name begins with one of `folders`, as
 * it is when a script that is written is read through: the call is the one the engine reads,
 * and the argument being written the one the engine names. In two cases the reading says
 * otherwise, and says so here. On an argument's name, before its colon (or on a definition's,
 * before its equals sign), it names that argument, where the engine names the one a value
 * without a name would be given to. And
 * before an argument, or in an empty room, it names none where a value without a name may no
 * longer be written (after one with a name), or would be given to an argument the call
 * writes elsewhere by its name.
 */
export function placesHeld(folders: readonly string[]): Placed {
  const one = server();
  const placed: Placed = {
    places: 0,
    same: 0,
    onName: 0,
    noPlace: 0,
    rest: 0,
    comment: 0,
    wrong: [],
  };
  for (const [name, text] of everyScript()) {
    if (!folders.some((folder) => name.startsWith(folder))) continue;
    one.tell(text);
    const calls = callsOf(text);
    for (let k = 1; k <= text.length; k += 1) {
      const hold = (right: boolean, what: string): void => {
        if (right || placed.wrong.length >= 20) return;
        const round = JSON.stringify(
          `${text.slice(Math.max(0, k - 40), k)}¦${text.slice(k, k + 20)}`,
        );
        placed.wrong.push(`${name}, at ${k}, ${what}: ${round}`);
      };
      const engine = one.usage(k);
      const around = inside(calls, k);
      placed.places += 1;
      if (around.length === 0) {
        hold(engine === null, `outside every call, where the engine reads ${engine?.usage}`);
        continue;
      }
      if (engine === null) continue;
      const call = around[0] as Call;
      hold(
        functionOf(engine.usage) === call.name,
        `${call.name}, where the engine reads ${engine.usage}`,
      );
      if (!listed(engine)) continue;
      const params = paramsOf(engine, call.dotted);
      const now = nowOf(params, call, k);
      const part = now === null ? null : (params[now] as Param).part;
      const here = argAt(call, k);
      const names = `the reading names ${now === null ? "none" : (params[now] as Param).name}, the engine ${
        engine.active === null
          ? "none"
          : engine.usage.slice(...(engine.parts[engine.active] as [number, number]))
      }`;
      const judged = (active: number | null): Exclude<keyof Placed, "wrong"> | null => {
        if (part === active) return "same";
        if (now !== null && restWithin(params) && (params[now] as Param).kind === "rest") {
          return "rest";
        }
        if (here !== null && here.name !== null && k <= here.colon) {
          return now === null || (params[now] as Param).name === here.name ? "onName" : null;
        }
        if (here !== null && here.defines && k <= text.indexOf("=", here.from)) {
          return now !== null && (params[now] as Param).kind === "defines" ? "onName" : null;
        }
        return here === null && now === null ? "noPlace" : null;
      };
      let kind = judged(engine.active);
      if (kind === null && commented(text, k)) {
        one.tell(withoutComments(text));
        if (judged(one.usage(k)?.active ?? null) !== null) kind = "comment";
        one.tell(text);
      }
      if (kind === null) hold(false, names);
      else placed[kind] += 1;
    }
  }
  return placed;
}
