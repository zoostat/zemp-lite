// Format the script and indenting as one types, on the engine the app carries (release 0.5,
// step 37; open decision #376). Every script of this repository, the samples' and the studies'
// among them, and every script of the engine's own sample projects: formatted by the language
// server it is what the released `zeff fmt` writes, and typed without one space of indentation
// it comes out as the formatter writes it, by the server's rule and by the app's alike. The
// engine is the worker as it is built for the browser (`npm run build:worker`).
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { KEPT, digest, scripts } from "../../tools/formatted-lib.mjs";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { applied, changesOf, chosenIn, finer, refusalOf, type Edit } from "./formatting";
import { indentFor, indentOf } from "./indent";

interface Built {
  Project: new (name: string) => { language(body: string): string };
  engineVersion(): string;
}
const built = wholeEngine<Built>();
const all: Map<string, string> = scripts();
const kept = JSON.parse(fs.readFileSync(KEPT, "utf8")) as {
  zeff: string;
  scripts: Record<string, string>;
};

/** A conversation with the language server about one script. */
function server() {
  const project = new built.Project("formatted");
  const textDocument = { uri: "file:///project/scripts/main.zeff" };
  let count = 0;
  const send = (body: object) =>
    (JSON.parse(project.language(JSON.stringify({ jsonrpc: "2.0", ...body }))) as string[]).map(
      (one) =>
        JSON.parse(one) as {
          id?: number;
          result?: unknown;
          method?: string;
          params?: { message?: string };
        },
    );
  send({ id: 0, method: "initialize", params: { capabilities: {} } });
  send({ method: "initialized", params: {} });
  return {
    tell(text: string) {
      count += 1;
      if (count === 1) {
        const opened = { ...textDocument, languageId: "zeff", version: 1, text };
        send({ method: "textDocument/didOpen", params: { textDocument: opened } });
      } else {
        send({
          method: "textDocument/didChange",
          params: { textDocument: { ...textDocument, version: count }, contentChanges: [{ text }] },
        });
      }
    },
    ask(method: string, params: object = {}) {
      count += 1;
      const answers = send({
        id: count,
        method: `textDocument/${method}`,
        params: { textDocument, options: { tabSize: 4, insertSpaces: true }, ...params },
      });
      const said = answers.find((one) => one.method === "window/logMessage")?.params?.message;
      const result = answers.find((one) => one.id === count)?.result as Edit[] | null;
      return { result, said: said ?? null };
    },
  };
}
const one = server();

/** A script as the app formats it, or `null` where the server refuses it. */
function formatted(text: string): string | null {
  one.tell(text);
  const { result } = one.ask("formatting");
  if (result === null) return null;
  const changes = changesOf(text, result);
  const written = applied(text, changes);
  // The same text by the changes the editor makes, which leave the code where it stands.
  expect(applied(text, finer(text, changes))).toBe(written);
  return written;
}

describe("Format the script, on every script", { timeout: 120_000 }, () => {
  it("is what the released `zeff fmt` writes, and formatted again it is the same", () => {
    expect(kept.zeff).toBe(built.engineVersion());
    expect(Object.keys(kept.scripts)).toEqual([...all.keys()]);
    expect(all.size).toBeGreaterThan(75);
    let anew = 0;
    for (const [name, text] of all) {
      const written = formatted(text) ?? text;
      expect(digest(written), name).toBe(kept.scripts[name]);
      if (written !== text) anew += 1;
      expect(formatted(written) ?? written, name).toBe(written);
    }
    expect(anew).toBeGreaterThan(10);
  });

  it("is the same where a selection takes in the whole script", () => {
    for (const [name, text] of all) {
      const whole = formatted(text);
      const chosen = chosenIn(text, 0, text.length);
      if (whole === null || chosen === null) continue;
      const { result } = one.ask("rangeFormatting", { range: chosen.range });
      // The statements alone: a comment after the last of them, or the blank lines at the two
      // ends, are no statement's.
      const some = applied(text, changesOf(text, result ?? []));
      expect(formatted(some), name).toBe(whole);
    }
  });
});

describe("a script typed without indentation", { timeout: 300_000 }, () => {
  /** What typing the lines gives, each with no space before it, by a rule for a line's place. */
  function typed(lines: string[], place: (before: string, first: string) => number): string {
    let text = "";
    for (const [at, line] of lines.entries()) {
      const words = line.trimStart();
      if (at > 0) {
        // Return, with nothing yet on the new line; then a closing bracket or a dot.
        let width = place(`${text}\n`, "");
        if (/^[)\]}.]/.test(words)) {
          width = place(`${text}\n`, " ".repeat(width) + (words[0] as string));
        }
        text += `\n${words === "" ? "" : " ".repeat(width)}`;
      }
      text += words;
    }
    return text;
  }
  const asked = (before: string, first: string): number => {
    one.tell(before + first);
    const line = before.split("\n").length - 1;
    const { result } = one.ask("onTypeFormatting", {
      position: { line, character: first.length },
      ch: first === "" ? "\n" : first.trimStart(),
    });
    return result?.[0]?.newText.length ?? indentOf(first);
  };

  it("comes out as the formatter writes it, by the engine's rule and by the app's", () => {
    let lines = 0;
    for (const [name, text] of all) {
      const written = formatted(text);
      if (written === null) continue;
      const each = written.split("\n");
      lines += each.length;
      expect(typed(each, indentFor), `${name}, the app`).toBe(written);
      expect(typed(each, asked), `${name}, the engine`).toBe(written);
    }
    expect(lines).toBeGreaterThan(2_000);
  });

  it("is placed alike by the two rules at every line of every script as it stands", () => {
    const differ: string[] = [];
    for (const [name, text] of all) {
      const lines = text.split("\n");
      for (let at = 1; at < lines.length; at += 1) {
        // Return at the end of a line in the midst of the script, its other lines after it.
        const before = `${lines.slice(0, at).join("\n")}\n`;
        const rest = lines.slice(at).join("\n");
        one.tell(`${before}\n${rest}`);
        const { result } = one.ask("onTypeFormatting", {
          position: { line: at, character: 0 },
          ch: "\n",
        });
        const engine = result?.[0]?.newText.length ?? 0;
        const app = indentFor(before, `\n${rest}`);
        if (engine !== app) differ.push(`${name}:${at}: the engine ${engine}, the app ${app}`);
      }
    }
    expect(differ).toEqual([]);
  });
});

describe("a script the formatter refuses", () => {
  it("is left, and the server's log says the line and the reason", () => {
    one.tell("let a = 1\nlet b = (1 +\n");
    const { result, said } = one.ask("formatting");
    expect(result).toBeNull();
    const refused = refusalOf(said);
    expect(refused.line).toBe(2);
    expect(refused.words).toBe("not formatted, for line 2: this `(` is never closed");
  });

  it("is refused for a selection too, with the same reason", () => {
    const text = "let  a=1\nlet b = (1 +\n";
    one.tell(text);
    const { result, said } = one.ask("rangeFormatting", { range: chosenIn(text, 0, 8)?.range });
    expect(result).toBeNull();
    expect(refusalOf(said).line).toBe(2);
  });
});
