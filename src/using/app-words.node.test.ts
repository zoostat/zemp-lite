// A test that reads files of the repository, under Node, so it is named `.node.test.ts`.
//
// The words the app shows, in the house style (open decision #386, point 3, "Zemp's screens";
// release 0.4.1, step 4). The check of the Using pages (`style.ts`) is run here on every word
// a reader can meet on a screen: the text of each component, what it says in a tooltip, a
// label for a screen reader or a field's placeholder, and every sentence the code builds.
//
// What is read. A component is parsed as its compiler parses it. The words of an element are
// one text: a `{value}` stands as one word, code and keys as one word each, as on a page of
// Using Zemp Lite. The strings of the code (a component's script, and every `.ts` file) are
// each a text, a template's `${value}` one word. A text of fewer than two words is a name, not
// prose, and is passed over.
//
// What is left out, by name, each for its reason:
// - what the console says as `zeff repl` of the engine says it, word for word (an `error:`
//   line, `unknown console command`, and the console's help in `app/console.ts`). The browser
//   tests hold these to the engine's own stored output, so they change when the engine's do;
// - one key a project of 0.4 stores for a suggestion put off (`dates held as text`), which is
//   never shown: the kind is shown as "dates written as text";
// - the files that write another language and no words of the app: the Typst and the HTML of
//   a script's document, the style sheet of the colours, and the reader of a page's Markdown.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "svelte/compiler";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { slipsIn, type Slip } from "./style";

const SRC = fileURLToPath(new URL("..", import.meta.url));

/**
 * Files that write another language: no words of the app are in them. (`help/written.ts`
 * writes a help page as the engine lays it out, in the engine's words, for the build to hold
 * to the engine's own; no screen shows what it writes.)
 */
const NOT_WORDS = [
  "app/console.ts",
  "help/written.ts",
  "paper/script-document.ts",
  "paper/script-html.ts",
  "theme/tokens.ts",
  "using/read.ts",
];

/** Keys a project stores, never shown, that a release must still read as they were written. */
const STORED = ["dates held as text"];

/** Elements whose words run on in the sentence they stand in. */
const INLINE = new Set(
  "b i em strong span code kbd a sup sub small abbr bdi u mark q cite var samp label".split(" "),
);
/** Attributes whose value is said to a reader. */
const SAID = new Set(["title", "aria-label", "placeholder", "alt", "aria-description"]);
/** What stands between two texts of one element: a block inside it. */
const BREAK = "\u0000";

type Node = Record<string, unknown> & { type?: string };
const isNode = (value: unknown): value is Node =>
  typeof value === "object" && value !== null && typeof (value as Node).type === "string";

function files(folder: string, found: string[] = []): string[] {
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) files(path, found);
    else found.push(path);
  }
  return found;
}

/** The strings an expression of a component can come to: a literal, an arm of a choice, a template. */
function stringsOf(node: unknown, texts: string[]): void {
  if (!isNode(node)) return;
  if (node.type === "Literal" && typeof node["value"] === "string") texts.push(node["value"]);
  else if (node.type === "TemplateLiteral") {
    const quasis = node["quasis"] as { value: { cooked: string } }[];
    texts.push(quasis.map((one) => one.value.cooked).join("value"));
    for (const one of node["expressions"] as unknown[]) stringsOf(one, texts);
  } else {
    for (const [key, value] of Object.entries(node)) {
      if (key === "loc" || key === "leadingComments" || key === "trailingComments") continue;
      if (Array.isArray(value)) for (const one of value) stringsOf(one, texts);
      else stringsOf(value, texts);
    }
  }
}

/** The words of a component's markup: each element's text, and what its attributes say. */
function ofMarkup(fragment: Node, texts: string[]): void {
  const said = (node: Node) => {
    for (const attribute of (node["attributes"] as Node[] | undefined) ?? []) {
      if (attribute.type !== "Attribute" || !SAID.has(attribute["name"] as string)) continue;
      const value = attribute["value"];
      const parts =
        value === true ? [] : Array.isArray(value) ? (value as Node[]) : [value as Node];
      texts.push(
        parts
          .map((part) => {
            if (part.type === "Text") return part["data"] as string;
            stringsOf(part["expression"], texts);
            return "value";
          })
          .join(""),
      );
    }
  };
  const prose = (nodes: Node[]): string => {
    let text = "";
    for (const node of nodes) {
      if (node.type === "Text") text += node["data"] as string;
      else if (node.type === "ExpressionTag") {
        text += "value";
        stringsOf(node["expression"], texts);
      } else if (node.type === "RegularElement" && INLINE.has(node["name"] as string)) {
        said(node);
        const name = node["name"] as string;
        text +=
          name === "kbd"
            ? "key"
            : name === "code"
              ? "code"
              : prose((node["fragment"] as { nodes: Node[] }).nodes);
      } else {
        walk(node);
        text += ` ${BREAK} `;
      }
    }
    return text;
  };
  const walk = (node: Node) => {
    if (
      node.type === "RegularElement" ||
      node.type === "Component" ||
      node.type === "SvelteElement"
    ) {
      said(node);
      if (["style", "script", "pre", "svg"].includes(node["name"] as string)) return;
      texts.push(...prose((node["fragment"] as { nodes: Node[] }).nodes).split(BREAK));
      return;
    }
    if (node.type === "Fragment") {
      texts.push(...prose(node["nodes"] as Node[]).split(BREAK));
      return;
    }
    for (const key of ["fragment", "consequent", "alternate", "body", "fallback", "pending"]) {
      if (isNode(node[key])) walk(node[key]);
    }
    for (const key of ["then", "catch"]) if (isNode(node[key])) walk(node[key]);
  };
  walk(fragment);
}

/** The strings of some code: each literal, and each template with `value` for what it sets in. */
function ofCode(path: string, code: string, texts: string[]): void {
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) texts.push(node.text);
    else if (ts.isTemplateExpression(node)) {
      texts.push(
        node.head.text + node.templateSpans.map((span) => `value${span.literal.text}`).join(""),
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/** A text of two words or more, each of two letters at least: prose, and not a name of code. */
const isProse = (text: string) => /\p{L}{2,}\s+\p{L}{2,}/u.test(text);

/** Every text a file shows, as prose. */
export function wordsOf(path: string, source: string): string[] {
  const texts: string[] = [];
  if (path.endsWith(".svelte")) {
    const ast = parse(source, { modern: true, filename: path }) as unknown as {
      fragment: Node;
      instance: { content: { start: number; end: number } } | null;
      module: { content: { start: number; end: number } } | null;
    };
    ofMarkup(ast.fragment, texts);
    for (const script of [ast.instance, ast.module]) {
      if (script) ofCode(path, source.slice(script.content.start, script.content.end), texts);
    }
  } else ofCode(path, source, texts);
  return texts
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter((text) => isProse(text) && !STORED.includes(text));
}

/** What breaks the style in a text, with what the app's words are let off. */
export function slipsOfApp(text: string): Slip[] {
  const engines = /^((error|warning|note)(\[[A-Z]\d{4}\])?: |unknown console command )/.test(text);
  return slipsIn([text]).filter(
    (slip) =>
      !(engines && (slip.rule === "a second colon" || slip.rule === "a semicolon between clauses")),
  );
}

const APP = files(SRC)
  .filter((path) => /\.(svelte|ts)$/.test(path))
  .filter((path) => !/\.test\.ts$|\.d\.ts$/.test(path))
  .map((path) => relative(SRC, path))
  .filter((path) => !NOT_WORDS.includes(path))
  .sort();

describe("the words the app shows, in the house style (#386, point 3; release 0.4.1, step 4)", () => {
  it("reads a component as its reader does: an element's words as one text, a value as one word", () => {
    const words = wordsOf(
      "One.svelte",
      [
        '<script lang="ts">',
        "  const why = `Stop the run; what has ${1} finished is kept`;",
        "</script>",
        "<p>The run of <b>{name}</b> ended; the <code>a; b</code> foot said so.</p>",
        '<button title="Fold every output; an error stays" aria-label={why}>Fold all</button>',
        "<style>p { color: red; margin: 0; }</style>",
      ].join("\n"),
    );
    expect(words).toEqual([
      "The run of value ended; the code foot said so.",
      "Fold every output; an error stays",
      "Fold all",
      "Stop the run; what has value finished is kept",
    ]);
    expect(words.flatMap(slipsOfApp).map((slip) => slip.rule)).toEqual([
      "a semicolon between clauses",
      "a semicolon between clauses",
      "a semicolon between clauses",
    ]);
  });

  it("reads the strings of code, and passes over a name that is not prose", () => {
    expect(
      wordsOf(
        "one.ts",
        'import { a } from "./two words";\nexport const said = ["in sync", "x", `${n} rows were mended.`];',
      ),
    ).toEqual(["in sync", "value rows were mended."]);
    expect(slipsOfApp("value rows were mended.").map((slip) => slip.rule)).toEqual([
      'the word "mended"',
    ]);
  });

  it("finds each rule, and lets off what the head of this file names", () => {
    const rules = (text: string) => slipsOfApp(text).map((slip) => slip.rule);
    expect(rules("Open its page →")).toEqual(["an arrow"]);
    expect(rules("Zeff value, carried by this release.")).toEqual(['the word "carried"']);
    expect(rules("To write: one thing: another.")).toEqual(["a second colon"]);
    expect(rules("Run value · value · value statements")).toEqual(["a raised dot"]);
    // What the console says as the engine's own console says it is left as the engine has it.
    expect(rules("error[Z0707]: cannot write `value`: it is outside the project")).toEqual([]);
    expect(rules("error: `value` already exists. `:save` writes only a new file")).toEqual([]);
    expect(rules("unknown console command `:value`. :help lists the commands")).toEqual([]);
    // Its other words are not let off.
    expect(rules("error: the files were mended")).toEqual(['the word "mended"']);
  });

  it("finds no raised dot in the source of any screen: the parts of a line are spaced, or parted by commas", () => {
    // The rule of #476, point 3 (release 0.5, step 10), held to the letter: a part of a line
    // may be a sign alone, or drawn by a style, which the check of prose passes over. So every
    // file is read whole, its comments apart, those that write a script's document among them.
    const LEFT: Record<string, string> = {
      // A key a project stores, never shown: the second plot of one name, pinned by 0.3.2.
      "plots/figures.ts": "`${plot.source} · ${count}`",
      // The rule itself, and the signs it takes out of a link's words.
      "using/style.ts": "",
    };
    const found: string[] = [];
    for (const path of [...APP, ...NOT_WORDS]) {
      const source = readFileSync(join(SRC, path), "utf8")
        .replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1");
      for (const line of source.split("\n")) {
        const left = LEFT[path];
        if (!/·|&middot;|\\u00b7/i.test(line)) continue;
        if (left === undefined || !line.includes(left)) found.push(`${path}: ${line.trim()}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("has the app to read: its components and its code", () => {
    expect(APP.length).toBeGreaterThan(150);
    expect(APP).toContain("app/Workspace.svelte");
    expect(APP).toContain("app/foot.ts");
    for (const left of NOT_WORDS) expect(() => statSync(join(SRC, left))).not.toThrow();
  });

  it("finds nothing in any word the app shows", () => {
    const found: string[] = [];
    let read = 0;
    for (const path of APP) {
      const words = wordsOf(path, readFileSync(join(SRC, path), "utf8"));
      read += words.length;
      for (const text of words) {
        for (const slip of slipsOfApp(text)) found.push(`${path}: ${slip.rule}: ${slip.sentence}`);
      }
    }
    expect(read).toBeGreaterThan(1000);
    expect(found).toEqual([]);
  });
});
