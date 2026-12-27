// A help page written from its parts (release 0.5, step 11; open decision #388). The engine
// gives a page as a record: its kind, its parts, its notes, and `text`, the page as `zeff
// help` prints it. `written` joins the parts as the terminal lays them out, reading the record
// by its member names alone, and for every page of the engine this release carries the result
// is `text` to the letter. The build holds that (`tools/help-pages.mjs`): where a part came
// in other words, was left out, or a new one arrived that Help does not set, the two differ
// and the build stops. So what Help sets from the parts is the whole page.
//
// The layout is the engine's own (its test `help_data.rs` writes it so): a line of a
// function's or a dataset's page is at most 108 characters, of a method's or of a page of
// the language 99, and a code's 100, counted there in bytes.
import type { HelpRecord, Prose, RecordArgument, RecordExample } from "./record";

/** The characters of a text, a letter outside the first plane counted once. */
const len = (text: string): number => [...text].length;

/** The bytes of a text as it is stored. */
const bytes = (text: string): number => new TextEncoder().encode(text).length;

/** The words of a text, parted where it has white space. */
const wordsOf = (text: string): string[] => text.split(/\s+/u).filter((word) => word !== "");

/** A text with spaces after it up to a width, counted in characters. */
const padded = (text: string, width: number): string =>
  text + " ".repeat(Math.max(0, width - len(text)));

/** Words set in lines of at most `max`, the first after `first`, the others after `rest`. */
function set(text: string, first: string, rest: string, max: number): string {
  let out = "";
  let line = first;
  let begun = false;
  for (const word of wordsOf(text)) {
    if (begun && len(line) + 1 + len(word) > max) {
      out += `${line}\n`;
      line = rest;
    } else if (begun) {
      line += " ";
    }
    line += word;
    begun = true;
  }
  return `${out}${line.trimEnd()}\n`;
}

/** The first line of a page: what it is at the left, its facts at the right of 118 characters. */
function head(left: string, right: string): string {
  const gap = Math.max(118 - (len(left) + len(right)), 2);
  return `${left}${" ".repeat(gap)}${right}\n`;
}

const heading = (title: string): string => `\n${title}\n`;

function blocks(all: Prose[]): string {
  let out = "";
  all.forEach((block, at) => {
    if (at > 0) out += "\n";
    if (block.kind === "paragraph") {
      out += set(block.text, "    ", "    ", 108);
    } else if (block.kind === "heading") {
      out += `    ${block.text}\n`;
    } else if (block.kind === "list") {
      for (const item of block.items) out += set(item, "    - ", "      ", 108);
    } else if (block.kind === "table") {
      const rows = [block.head, ...block.rows];
      const widest = (column: number) => Math.max(0, ...rows.map((row) => len(row[column] ?? "")));
      for (const row of rows) {
        out += "    ";
        for (const column of [0, 1]) out += padded(row[column] ?? "", widest(column) + 3);
        out += `${row[2] ?? ""}\n`;
      }
    } else {
      throw new Error(`a block of the kind ${(block as { kind: string }).kind}`);
    }
  });
  return out;
}

/** The statements of an example and what they printed. */
function run(example: { code: string[]; output: string[] }): string {
  let out = "";
  for (const line of example.code) out += `    > ${line}\n`;
  for (const line of example.output) out += `${line === "" ? "" : "    "}${line}\n`;
  return out;
}

/** The usage: broken after a comma, the rest under the first argument. */
function usage(text: string): string {
  if (len(text) + 4 <= 108) return `    ${text}\n`;
  const open = text.indexOf("(");
  const rest = " ".repeat(4 + (open < 0 ? 0 : bytes(text.slice(0, open)) + 1));
  let out = "";
  let line = "    ";
  text.split(", ").forEach((piece, at) => {
    if (at === 0) {
      line += piece;
    } else if (len(line) + 2 + len(piece) > 108) {
      out += `${line},\n`;
      line = `${rest}${piece}`;
    } else {
      line += `, ${piece}`;
    }
  });
  return `${out}${line}\n`;
}

const part = (title: string, value: Prose[]): string =>
  value.length === 0 ? "" : heading(title) + blocks(value);

function argumentsOf(all: RecordArgument[]): string {
  let out = heading("ARGUMENTS");
  const shown = (argument: RecordArgument) => `${argument.name}${argument.option ? ":" : ""}`;
  const column = Math.max(10, ...all.map((argument) => len(shown(argument)))) + 2;
  for (const argument of all) {
    const name = shown(argument);
    let type = argument.type;
    if (argument.option && argument.default !== null) type += ` = ${argument.default}`;
    let lines = set(
      `${type}. ${argument.text}`,
      `    ${padded(name, column)}`,
      " ".repeat(4 + column),
      108,
    );
    if (argument.shared) {
      // At the right end of the last line, or of a line of its own.
      const last = len(lines.trimEnd().split("\n").at(-1) ?? "");
      lines = lines.slice(0, -1);
      lines += last + 2 + 8 <= 118 ? " ".repeat(118 - last - 8) : `\n${" ".repeat(118 - 8)}`;
      lines += "(shared)\n";
    }
    out += lines;
  }
  return out;
}

function capital(text: string): string {
  const [first, ...rest] = [...text];
  return first === undefined ? "" : first.toUpperCase() + rest.join("");
}

function references(all: string[]): string {
  if (all.length === 0) return "";
  return heading("REFERENCES") + all.map((one) => set(one, "    ", "        ", 108)).join("");
}

type Page<Kind extends HelpRecord["kind"]> = Extract<HelpRecord, { kind: Kind }>["page"];

function functionPage(page: Page<"function">): string {
  const title = page.on === null ? page.name : `${page.name} ${page.on}`;
  let out = head(
    `${title}: ${page.summary}`,
    `${page.package}, tier ${page.tier}, since ${page.since}, ${page.status}, ${page.class}`,
  );
  if (page.waiting !== null) {
    out += heading("USAGE") + usage(page.usage);
    out += argumentsOf(page.arguments);
    out += heading("THE REST OF THIS PAGE") + set(page.waiting, "    ", "    ", 108);
    return out;
  }
  out += part("IN BRIEF", page.in_brief);
  out += heading("USAGE") + usage(page.usage);
  out += part("DESCRIPTION", page.description);
  out += argumentsOf(page.arguments);
  // The methods of a result are sentences at the end of the value.
  const value = page.value.map((block) => ({ ...block }));
  if (page.methods !== null) {
    const said =
      page.methods.length === 0
        ? "No method applies to it in this release."
        : page.methods.map((group) => `${group.group}: ${group.names.join(", ")}.`).join(" ");
    const last = value.at(-1);
    if (last !== undefined && last.kind === "paragraph") last.text = `${last.text} ${said}`;
    else value.push({ kind: "paragraph", text: said });
  }
  out += part("VALUE", value);
  out += part("MISSING VALUES", page.missing_values);
  out += part("DETAILS", page.details);
  if (page.messages.length > 0) {
    out += heading("WARNINGS AND NOTES");
    for (const message of page.messages) {
      out += set(message.when, `    ${padded(message.code ?? "Note", 8)}`, " ".repeat(12), 108);
    }
  }
  if (page.mistake !== null) {
    const mistake = page.mistake;
    out += heading("A COMMON MISTAKE") + blocks(mistake.before);
    if (mistake.example !== null) {
      if (mistake.before.length > 0) out += "\n";
      out += run(mistake.example);
    }
    if (mistake.after.length > 0) out += `\n${blocks(mistake.after)}`;
  }
  if (page.coming_from !== null) {
    out += heading("COMING FROM R OR STATA");
    if (page.coming_from.equivalent !== null) {
      out += `${set(`Equivalents: ${page.coming_from.equivalent}.`, "    ", "    ", 108)}\n`;
    }
    out += blocks(page.coming_from.blocks);
  }
  out += part("RELATED TASKS", page.related);
  out += heading("ACCURACY");
  let said = capital(page.accuracy.class);
  if (page.accuracy.reference !== null) said += `: ${page.accuracy.reference}`;
  said += ".";
  if (page.accuracy.last_run !== null) said += ` Last run: ${page.accuracy.last_run}.`;
  out += set(said, "    ", "    ", 108);
  out += references(page.references);
  out += heading("SEE ALSO") + set(page.see_also.join(", "), "    ", "    ", 108);
  out += heading("EXAMPLES");
  page.examples.forEach((example, at) => {
    if (example.caption !== null) {
      if (at > 0) out += "\n";
      out += set(example.caption, "    // ", "    // ", 108);
    }
    out += run(example);
  });
  return out;
}

function functionsPage(page: Page<"functions">): string {
  const count = { 2: "two", 3: "three" }[page.functions.length];
  if (count === undefined) throw new Error(`${page.functions.length} functions of one name`);
  let out = `${page.name} is ${count} functions. Choose one by what it is called on.\n`;
  for (const one of page.functions) {
    out += `\n${page.name} ${one.on}: ${one.summary}\n`;
    out += usage(one.usage);
    out += `    ${one.package} package, its page: zeff help ${one.ask}\n`;
  }
  return out;
}

/** A whole number with a comma before each three of its digits. */
function thousands(n: number): string {
  const digits = String(n);
  let out = "";
  [...digits].forEach((digit, at) => {
    if (at > 0 && (digits.length - at) % 3 === 0) out += ",";
    out += digit;
  });
  return out;
}

function datasetPage(page: Page<"dataset">): string {
  const panel = page.panel === null ? "" : `, panel ${page.panel.unit} × ${page.panel.time}`;
  let out = head(
    `${page.name}: ${page.summary}`,
    `datasets, ${page.source_kind}, ${thousands(page.rows)} rows × ${page.columns} variables${panel}, ${page.licence}`,
  );
  out += part("DESCRIPTION", page.description);
  out += heading("FORMAT");
  const widest = (member: "name" | "type", least: number) =>
    Math.max(least, ...page.format.map((variable) => len(variable[member]))) + 3;
  const [names, types] = [widest("name", 8), widest("type", 4)];
  out += `    ${padded("variable", names)}${padded("type", types)}label, unit and values\n`;
  for (const variable of page.format) {
    let said = variable.label;
    if (variable.unit !== "") said += ` (${variable.unit})`;
    if (variable.values !== "") said += `; ${variable.values}`;
    if (variable.missing !== 0) said += `; ${thousands(variable.missing)} missing`;
    const first = `    ${padded(variable.name, names)}${padded(variable.type, types)}`;
    out += set(said, first, " ".repeat(len(first)), 108);
  }
  out += part("SOURCE", page.source);
  out += part("GENERATION", page.generation);
  out += part("LICENCE AND CITATION", page.licence_and_citation);
  out += references(page.references);
  if (page.see_also.length > 0) out += `${heading("SEE ALSO")}    ${page.see_also.join(", ")}\n`;
  out += heading("EXAMPLES");
  for (const example of page.examples) out += run(example);
  return out;
}

function packagePage(page: Page<"package">): string {
  const width = Math.max(4, ...page.functions.map((one) => len(one.name))) + 3;
  let out = `${page.name}: tier ${page.tier}, ${page.functions.length} of ${page.planned} functions in this release\n\n`;
  for (const one of page.functions) out += `  ${padded(one.name, width)}${one.summary}\n`;
  return out;
}

function codePage(page: Page<"code">): string {
  // These pages count a letter outside the alphabet by its bytes.
  const set100 = (text: string): string => {
    let out = "";
    let line = "    ";
    for (const word of wordsOf(text)) {
      if (bytes(line) + bytes(word) + 1 > 100 && bytes(line) > 4) {
        out += `${line.trimEnd()}\n`;
        line = "    ";
      }
      line += `${word} `;
    }
    return `${out}${line.trimEnd()}\n`;
  };
  let out = `${page.code}: ${page.title}\n`;
  out += heading("MEANING") + set100(page.meaning);
  out += heading("COMMON CAUSES");
  for (const cause of page.causes) out += `    - ${cause}\n`;
  out += heading("EXAMPLE");
  for (const line of page.example) out += `    ${line}\n`;
  out += heading("FIX") + set100(page.fix);
  return out;
}

/** The parts a method's page and a page of the language have alike, in lines of 99 characters. */
const paragraphs = (all: string[]): string =>
  all.map((one) => set(one, "    ", "    ", 99)).join("\n");

function counterparts(page: {
  counterparts: { zeff: string; r: string; stata: string }[];
  counterparts_note: string[];
}): string {
  let out = heading("COMING FROM R OR STATA");
  page.counterparts.forEach((row, at) => {
    if (at > 0) out += "\n";
    out += `    ${padded("Zeff", 8)}${row.zeff}\n`;
    out += `    ${padded("R", 8)}${row.r}\n`;
    out += `    ${padded("Stata", 8)}${row.stata}\n`;
  });
  for (const note of page.counterparts_note) out += `\n${set(note, "    ", "    ", 99)}`;
  return out;
}

/** `append of a frame: Stack another frame's rows below`. */
const named = (name: string, on: string | null, summary: string): string =>
  on === null ? `${name}: ${summary}` : `${name} ${on}: ${summary}`;

function methodPage(page: Page<"method">): string {
  let out = `${page.name}: ${page.topic}\n`;
  out += set(page.summary, "    ", "    ", 99);
  out += `${heading("CALL")}    ${page.call}\n`;
  out += heading("WHAT IT IS") + paragraphs(page.about);
  out += heading("EXAMPLE") + run(page.example ?? { code: [], output: [] });
  out += heading("WHAT IT USES");
  for (const used of page.uses) {
    out += set(named(used.function, used.on, used.summary), "    ", "    ", 99);
    for (const option of used.options) {
      out += set(`${option.name}: ${option.text}`, "        ", "        ", 99);
    }
  }
  out += counterparts(page);
  if (page.see_also.length > 0) {
    out += heading("SEE ALSO") + set(page.see_also.join(", "), "    ", "    ", 99);
  }
  return out;
}

function languagePage(page: Page<"language_page">): string {
  let out = `${page.name}: the language\n`;
  out += set(page.summary, "    ", "    ", 99);
  out += heading("WHAT IT IS") + paragraphs(page.about);
  out += heading("EXAMPLE") + run(page.example ?? { code: [], output: [] });
  out += heading("RULES WORTH KNOWING");
  for (const rule of page.rules) out += set(rule, "    - ", "      ", 99);
  out += counterparts(page);
  if (page.functions.length > 0) {
    out += heading("FUNCTIONS");
    for (const one of page.functions) {
      out += set(named(one.name, one.on, one.summary), "    ", "    ", 99);
    }
  }
  return out;
}

const counted = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

function methodsPage(page: Page<"methods">): string {
  const all = page.topics.flatMap((topic) => topic.methods);
  const widest = Math.max(0, ...all.map((one) => len(one.name)));
  let out = `Index of methods: Zeff ${page.version}, ${counted(all.length, "method")} in ${counted(page.topics.length, "topic")}\n`;
  for (const topic of page.topics) {
    out += heading(topic.name);
    for (const one of topic.methods) out += `    ${padded(one.name, widest)}   ${one.call}\n`;
  }
  out += '\n`zeff help method "<name>"` opens a method: its example and what the engine printed.\n';
  return out;
}

function languageList(page: Page<"language">): string {
  const widest = Math.max(0, ...page.pages.map((one) => len(one.name)));
  let out = `The language: Zeff ${page.version}, ${counted(page.pages.length, "page")}\n\n`;
  for (const one of page.pages) {
    out += set(one.summary, `    ${padded(one.name, widest)}   `, " ".repeat(4 + widest + 3), 99);
  }
  out += '\n`zeff help language "<name>"` opens a page: its example and what the engine printed.\n';
  return out;
}

function projectPage(page: Page<"project">): string {
  const pages = page.functions.map((one) => {
    let out = head(`${one.name}: ${one.summary}`, `${one.file}, a function of this project`);
    const lines = (title: string, all: string[]) => {
      if (all.length === 0) return;
      out += heading(title);
      for (const line of all) out += `${line === "" ? "" : "    "}${line}\n`;
    };
    lines("USAGE", [one.usage]);
    // The paragraphs with an empty line between them, a line break where the file has one.
    const description = one.description.join("\n\n");
    lines("DESCRIPTION", description === "" ? [] : description.replace(/\n$/, "").split("\n"));
    const said = one.arguments.flatMap((argument) =>
      argument.text === null ? [] : [{ name: argument.name, text: argument.text }],
    );
    const widest = Math.max(0, ...said.map((argument) => len(argument.name)));
    lines(
      "ARGUMENTS",
      said.map((argument) => `${padded(argument.name, widest)}    ${argument.text}`),
    );
    lines("VALUE", [
      one.value.text === null ? one.value.type : `${one.value.type}: ${one.value.text}`,
    ]);
    lines("DETAILS", one.details);
    lines("REFERENCES", one.references);
    if (one.see_also.length > 0) lines("SEE ALSO", [one.see_also.join(", ")]);
    if (one.examples.length > 0) {
      out += heading("EXAMPLES");
      for (const example of one.examples as RecordExample[]) {
        if (example.caption !== null) out += `    // ${example.caption}\n`;
        out += run(example);
      }
    }
    return out;
  });
  return pages.join("\n");
}

/** The page of a record, from its kind, its parts and its notes; its `text` is not read. */
export function written(record: HelpRecord): string {
  let out: string;
  switch (record.kind) {
    case "function":
      out = functionPage(record.page);
      break;
    case "functions":
      out = functionsPage(record.page);
      break;
    case "dataset":
      out = datasetPage(record.page);
      break;
    case "package":
      out = packagePage(record.page);
      break;
    case "code":
      out = codePage(record.page);
      break;
    case "methods":
      out = methodsPage(record.page);
      break;
    case "method":
      out = methodPage(record.page);
      break;
    case "language":
      out = languageList(record.page);
      break;
    case "language_page":
      out = languagePage(record.page);
      break;
    case "project":
      out = projectPage(record.page);
      break;
    case "notice":
      return record.notes.map((note) => `${note.text}\n`).join("");
    default:
      throw new Error(`a page of the kind ${(record as { kind: string }).kind}`);
  }
  // A blank line before each kind of note.
  let about = "";
  for (const note of record.notes) {
    if (note.about !== about) {
      out += "\n";
      about = note.about;
    }
    out += `${note.text}\n`;
  }
  return out;
}

/** The first line where two texts part, for a failure that can be read; `null` where they are one. */
export function firstDifference(page: string, data: string): string | null {
  if (page === data) return null;
  const [a, b] = [page.split("\n"), data.split("\n")];
  for (let at = 0; at < Math.min(a.length, b.length); at += 1) {
    if (a[at] !== b[at]) return `line ${at + 1}:\n  the page: ${a[at]}\n  the data: ${b[at]}`;
  }
  return `${a.length} lines and ${b.length} lines`;
}

/**
 * The members a page of each kind has in format 1, those Help sets or knowingly leaves (a
 * code's `link`, `text` and `markdown`, a method's file name). A page with a member that is
 * not here, or without one that is, is one this release was not written for.
 */
export const MEMBERS: Record<Exclude<HelpRecord["kind"], "notice">, readonly string[]> = {
  function: [
    "name on summary package tier since status class waiting in_brief usage description",
    "arguments value methods missing_values details messages mistake coming_from related",
    "accuracy references see_also examples",
  ]
    .join(" ")
    .split(" "),
  functions: ["name", "functions"],
  dataset: [
    "name summary source_kind rows columns panel licence description format source generation",
    "licence_and_citation references see_also examples",
  ]
    .join(" ")
    .split(" "),
  package: ["name", "tier", "planned", "functions"],
  code: "code kind title meaning causes example fix link text markdown".split(" "),
  methods: ["type", "version", "topics"],
  method: [
    "name slug topic topic_slug summary call about example uses counterparts",
    "counterparts_note see_also text",
  ]
    .join(" ")
    .split(" "),
  language: ["type", "version", "pages"],
  language_page: [
    "name slug summary about example rules counterparts counterparts_note functions",
    "words text",
  ]
    .join(" ")
    .split(" "),
  project: ["functions"],
};

/**
 * What is wrong with a record, for the build to say: its format is another, its page has a
 * member this release does not know or lacks one it sets, or its parts, joined, are not its
 * text. `null` where the record is what Help was written for.
 */
export function faultOf(record: HelpRecord): string | null {
  if (record.format !== 1) return `its format is ${record.format}, and this release reads 1`;
  if (record.kind !== "notice") {
    const known = MEMBERS[record.kind];
    if (known === undefined) return `a page of the kind ${String(record.kind)}`;
    const has = Object.keys(record.page);
    const more = has.filter((member) => !known.includes(member));
    const less = known.filter((member) => !has.includes(member));
    if (more.length > 0) return `its page has a part Help does not set: ${more.join(", ")}`;
    if (less.length > 0) return `its page is without a part Help sets: ${less.join(", ")}`;
  }
  let joined: string;
  try {
    joined = written(record);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  const apart = firstDifference(record.text, joined);
  return apart === null ? null : `its parts, joined, are not the page the engine prints, ${apart}`;
}
