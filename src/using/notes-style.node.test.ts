// A test that reads files of the repository, under Node, so it is named `.node.test.ts`.
//
// The release notes in the house style (open decision #386, point 3, which names the release
// notes from Zemp Lite 0.4; release 0.4, step 28). The notes are plain Markdown, not a page
// of Using Zemp Lite, so they are read here: code is one word, as on a page; what is in bold
// (a control's name, or the words that open an item) is read without its own marks; a
// paragraph, an item of a list and a heading are each a text; an item's lines are joined.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { slipsIn, withoutLabel } from "./style";

const folder = fileURLToPath(new URL("../../docs/releases/", import.meta.url));

/** The texts of some release notes, as prose. */
function textsOf(markdown: string): string[] {
  const prose = (text: string) =>
    text
      .replace(/`[^`]*`/g, "code")
      .replace(/\*\*([^*]+)\*\*/g, (_, bold: string) => bold.replace(/[;:·→←]/g, ""))
      .replace(/(^|\s)_([^_]+)_(?=\s|$)/g, "$1$2");
  const texts: string[] = [];
  let item = false;
  for (const line of markdown.split("\n")) {
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const listed = /^\s*(?:-|\d+\.)\s+(.*)$/.exec(line);
    if (line.trim() === "") item = false;
    else if (heading) texts.push(prose(heading[1]!));
    else if (listed) {
      texts.push(withoutLabel(prose(listed[1]!)));
      item = true;
    } else if (item && /^\s+\S/.test(line)) texts[texts.length - 1] += ` ${prose(line.trim())}`;
    else texts.push(prose(line));
  }
  return texts;
}

/** The release notes from 0.4 on: `0.4-notes.md`, `0.4.1-notes.md`, `0.5-notes.md`. */
const NOTES = readdirSync(folder)
  .filter((name) => /^\d+\.\d+(\.\d+)?-notes\.md$/.test(name))
  .filter((name) => {
    const [major, minor] = name.split(/[.-]/).map(Number);
    return major! > 0 || minor! >= 4;
  });

describe("the release notes in the house style (#386, point 3; release 0.4, step 28)", () => {
  it("reads notes as prose: code one word, bold without its marks, an item without its label", () => {
    expect(
      textsOf("# Notes\n\nOne `a; b` thing.\n\n- **Load: again** is pressed.\n  Then more."),
    ).toEqual(["Notes", "One code thing.", "Load again is pressed. Then more."]);
    expect(slipsIn(textsOf("The run ended; the foot said so."))).toHaveLength(1);
    expect(slipsIn(textsOf("- **Sizes** (#1). The files were mended."))).toHaveLength(1);
  });

  it("has the notes of 0.4 to check", () => {
    expect(NOTES).toContain("0.4-notes.md");
  });

  it.each(NOTES)("%s: the check finds nothing", (name) => {
    expect(slipsIn(textsOf(readFileSync(`${folder}${name}`, "utf8")))).toEqual([]);
  });
});
