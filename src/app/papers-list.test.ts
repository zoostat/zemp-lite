import { describe, expect, it } from "vitest";
import { firstSettings } from "../paper/template";
import type { TreeNode } from "../project/projects";
import { papersCount, papersWritten, saidOf, settingIn, withoutSettings } from "./papers-list";

const file = (path: string, size = 10, changed: number | null = 1): TreeNode =>
  ({
    kind: "file",
    path,
    name: path.slice(path.lastIndexOf("/") + 1),
    size,
    changed,
  }) as TreeNode;
const folder = (path: string, children: TreeNode[]): TreeNode =>
  ({ kind: "folder", path, name: path, children }) as TreeNode;

describe("which files are papers a person wrote (#476, point 4)", () => {
  it("is a Typst file with its settings beside it: what a script exports is none", () => {
    const tree = [
      folder("output", [file("output/returns.typ"), file("output/shares.typ")]),
      folder("paper", [file("paper/paper.typ", 1500, 5), file("paper/paper.yml", 700, 9)]),
      folder("scripts", [file("scripts/main.zeff")]),
      file("refs.bib"),
    ];
    // Its size is its writing's; it changed when its writing or its settings last did.
    expect(papersWritten(tree)).toEqual([
      { path: "paper/paper.typ", settings: "paper/paper.yml", size: 1500, changed: 9 },
    ]);
  });

  it("is one wherever it lies, by the same name, and the one changed last stands first", () => {
    const tree = [
      folder("notes", [file("notes/reply.typ", 1, 20), file("notes/reply.yml", 1, 3)]),
      folder("paper", [
        file("paper/a.typ", 1, 7),
        file("paper/a.yml", 1, 7),
        file("paper/b.typ", 1, 30),
        file("paper/c.yml", 1, 30),
      ]),
    ];
    expect(papersWritten(tree).map((one) => one.path)).toEqual(["notes/reply.typ", "paper/a.typ"]);
    expect(papersWritten([])).toEqual([]);
  });

  it("names the Typst files of the folder paper that have no settings, and no script writes", () => {
    const tree = [
      folder("output", [file("output/returns.typ")]),
      folder("paper", [
        file("paper/old.typ"),
        file("paper/paper.typ"),
        file("paper/paper.yml"),
        file("paper/table.typ"),
      ]),
    ];
    expect(withoutSettings(tree, new Set(["paper/table.typ"]))).toEqual(["paper/old.typ"]);
    expect(withoutSettings(tree, new Set()).length).toBe(2);
  });
});

describe("what a paper's row says of it, from its settings file", () => {
  it("is its title, its template and its page", () => {
    const text =
      "# notes\ntitle: Six statements about work\ntemplate: article\npaper: a4  # or us-letter\n";
    expect(saidOf("paper/paper.typ", text)).toEqual({
      title: "Six statements about work",
      template: "Article, A4",
    });
    expect(saidOf("paper/paper.typ", "title: One\npaper: us-letter\n").template).toBe(
      "Article, US Letter",
    );
  });

  it("is what a new paper's settings say, as the app writes them", () => {
    expect(saidOf("paper/returns.typ", firstSettings("returns.yml"))).toEqual({
      title: "Returns",
      template: "Article, A4",
    });
  });

  it("is the file's name where the settings give no title", () => {
    for (const text of ["", "title:\n", "# title: Not read\n", 'title: ""\n']) {
      expect(saidOf("paper/paper.typ", text).title, text).toBe("paper.typ");
    }
  });

  it("reads a title as YAML writes one: in quotes, with a note after it, or over several lines", () => {
    expect(settingIn('title: "Work: what it \\"costs\\"" # a note\n', "title")).toBe(
      'Work: what it "costs"',
    );
    expect(settingIn("title: 'The worker''s view'\n", "title")).toBe("The worker's view");
    expect(settingIn("title: Item #3 of the list # a note\n", "title")).toBe("Item");
    expect(settingIn("title: C#3 of the list\n", "title")).toBe("C#3 of the list");
    expect(settingIn("title: >\n  A long title\n  on two lines\ndate: today\n", "title")).toBe(
      "A long title on two lines",
    );
    expect(settingIn("title: A long title\r\n  on two lines\r\nlang: en-GB\r\n", "title")).toBe(
      "A long title on two lines",
    );
  });
});

describe("the line over the table", () => {
  it("counts the papers and says how one is opened", () => {
    expect(papersCount(0)).toBe("None yet. New paper makes one.");
    expect(papersCount(1)).toBe("1 paper. Press its row to open it.");
    expect(papersCount(3)).toBe("3 papers, the one changed last first. Press a row to open it.");
  });
});
