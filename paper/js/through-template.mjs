// A paper set under Node as the app sets it: through the app's main file and the Article
// template, in the faces Zemp Lite carries, by the Paper module as a browser runs it. For
// the tests of what Insert writes (`pictures.test.mjs`, `tables.test.mjs`).
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/**
 * Set a paper whose writing is `text`, with `files` beside it (each a path in the project and
 * its text). Gives what Typst says of it (`set`: `ok`, `said`, `pages`) and what it numbered
 * (`outline`: the headings, and the tables and figures with their numbers and labels).
 */
export function setThroughTemplate(text, files = {}) {
  const module = createRequire(import.meta.url)(path.join(root, "paper/pkg/node/zemp_paper.js"));
  const own = ".zemp/typst";
  const paper = new module.Paper(`${own}/main.typ`);
  const fonts = path.join(root, "paper", "fonts");
  for (const name of fs.readdirSync(fonts).sort()) {
    if (/\.(otf|ttf)$/.test(name)) {
      paper.add_font(new Uint8Array(fs.readFileSync(path.join(fonts, name))));
    }
  }
  // The three lines `src/paper/template.ts` writes, whose test holds the same.
  paper.put_text(
    `${own}/main.typ`,
    '#import "/.zemp/typst/article.typ": article\n' +
      '#show: article.with(yaml("/paper/paper.yml"), folder: "/paper")\n' +
      '#include "/paper/paper.typ"\n',
  );
  for (const name of ["article.typ", "article.json"]) {
    paper.put_text(
      `${own}/${name}`,
      fs.readFileSync(path.join(root, "paper/templates", name), "utf8"),
    );
  }
  paper.put_text("paper/paper.yml", "title: A paper\n");
  for (const [name, content] of Object.entries(files)) paper.put_text(name, content);
  paper.put_text("paper/paper.typ", text);
  const set = JSON.parse(paper.set());
  const outline = JSON.parse(paper.outline());
  paper.free();
  return { set, outline };
}
