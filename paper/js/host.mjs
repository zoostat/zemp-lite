// The messages of the paper's worker (Zemp Lite 0.3, step 11b; open decision #172, option A).
// The interface and the worker speak in messages; this file is the worker's side, the same in
// a Web Worker of the browser and in a worker thread of Node, where it is tested. The worker
// holds one paper at a time, in memory: the files the interface gives it, set to pages by
// Typst. A message that carries an `id` is answered with the same `id`.
//
// Messages in:
//   { type: "font", bytes, own }        a font file, as a Uint8Array: one of the module's own
//                                       or one of the project's. The module's own stay for
//                                       every paper opened afterwards. One with `own: true`
//                                       is the open paper's alone
//   { type: "open", main }              a paper whose main file is at `main`, a path of the
//                                       project; the paper that was open is gone
//   { type: "text", path, text }        a file of text of the paper (a source, a table)
//   { type: "bytes", path, bytes }      a file of bytes (a figure), as a Uint8Array
//   { type: "remove", path }            forget a file: it is gone from the project
//   { type: "today", year, month, day } the day `datetime.today()` gives
//   { type: "set" }                     set the paper to pages
//   { type: "page", index }             a page of the last document that set, from 0
//   { type: "pdf", created }            the PDF; `created` is seconds since 1970 in UTC, or
//                                       null for a file that names no time
//   { type: "outline" }                 the headings of the last document that set
//   { type: "click", page, x, y }       where a point of a page came from in the sources;
//                                       `x` and `y` in points from the page's top left
//   { type: "spot", path, line, column } where a line of a source is set on the pages
//                                       (Show in page), from 1
//   { type: "try", path, text, from, to }
//                                       set the paper as it would be with `text` at `path`,
//                                       apart from the paper, which is left as it was: its
//                                       pages, its places and its PDF are still those of
//                                       its last setting. `from` and `to` are the part of
//                                       `text` that is the change, counted as a browser
//                                       counts a text
//   { type: "tried-page", index }       a page of the trial that is held, from 0
//   { type: "untry" }                   let the trial go
//   { type: "cells", path, text, at }   where the cells of a table stand on the pages of
//                                       `text` at `path`, set apart as `try` sets a text and
//                                       with nothing of it kept. The table is the one whose
//                                       `table(` begins at `at` of `text`, counted as a
//                                       browser counts a text, and `text` gives it a fill
//   { type: "words", name, aff, dic, more, british }
//                                       a word list for Spelling, by its name: its two
//                                       files as text (the forms of Hunspell), with more
//                                       words (`words/statistics.txt`, as text) or none, and
//                                       whether its English is British, where `-ize` is as
//                                       right as `-ise`. It stays for every paper
//   { type: "spell", text, of, list }   the misspelt words of a source's text by the list of
//                                       that name; `of` is the paper's main file where
//                                       `text` is another of its files, for its language.
//                                       Neither needs a paper to be open
// Messages out:
//   { type: "ready", typst }            once, when the module is loaded: Typst's version
//   { type: "fonted", faces, families } the font was read: how many faces it held (none where
//                                       it is no font), and every family now there
//   { type: "opened", main }
//   { type: "put", path }               the file was put into the paper
//   { type: "removed", path, was }      the file was forgotten; `was`, whether there was one
//   { type: "dated" }
//   { type: "set", ok, pages, marks, said, missing, read }
//                                       the setting: whether Typst set it; the sizes in points
//                                       of the pages of the last document that set; a mark for
//                                       each of them, the same for a page drawn the same; what
//                                       Typst said, each thing { severity, message, hints,
//                                       file, line, column, end_line, end_column, from, to };
//                                       the files it asked for that the paper does not
//                                       hold, by their paths in the project; and those it
//                                       asked for and was given, the paper's own apart
//   { type: "page", index, svg }        the page as Typst's own SVG; empty where there is none
//   { type: "pdf", bytes }              the PDF, in a Uint8Array whose buffer is passed to
//                                       the interface and not copied
//   { type: "outline", headings }       each heading { level, text, file, line, page, x, y }:
//                                       where it is written, and where it stands on the
//                                       pages (`page` from 0, `x` and `y` in points)
//   { type: "place", file, offset, line, column }   the answer to `click`; `file` is null
//                                       where the point leads to no place of the paper
//   { type: "spots", spots }            the answer to `spot`: each { page, x, y }, `page`
//                                       from 0, `x` and `y` in points; empty where none
//   { type: "tried", ok, pages, marks, areas, said, missing }
//                                       the trial: whether Typst set the text; its pages and
//                                       their marks, as `set` gives a paper's (a page drawn
//                                       as one of the paper's has that page's mark); where
//                                       on them stands what the change set, each [page, x,
//                                       y, width, height], `page` from 0 and the rest in
//                                       points from the page's top left; what Typst said;
//                                       and the files it asked for that the paper does not
//                                       hold. One that set is held until the next, or `untry`
//   { type: "tried-page", index, svg }  the trial's page as Typst's own SVG; empty where no
//                                       trial is held, or it has no such page
//   { type: "untried", was }            the trial is let go; `was`, whether one was held
//   { type: "cells", ok, cells, lines } whether Typst set the text and found the table; each
//                                       cell's rectangle and place, [page, x, y, width,
//                                       height, column, row, columns, rows], the place -1
//                                       for the rest of a cell begun on a page before; and
//                                       the table's lines, each [page, x, y, x, y]
//   { type: "listed", name }            the word list is held
//   { type: "spelt", lang, region, list, marks }
//                                       the language the paper names (`#set text(lang:,
//                                       region:)`, each null where it names none); the list
//                                       the words were judged by, null where the worker
//                                       holds none of that name; and each misspelt word as
//                                       [from, to], counted as a browser counts a text
//   { type: "error", message }          a message the worker could not act on

import nspell from "nspell";
import { knowing, misspelt, termsOf } from "./spelling.mjs";

/**
 * Serve the messages of a paper's worker over a port (`postMessage`, and `onmessage` to be
 * set). `module` is the WebAssembly build's bindings.
 */
export function serve(module, port) {
  /** The font files given, kept for the papers opened afterwards. */
  const fonts = [];
  /** The word lists given, each by its name as what says whether it knows a word. */
  const lists = new Map();
  const encoder = new TextEncoder();
  let paper = null;

  const opened = (main) => {
    if (paper !== null) paper.free();
    paper = new module.Paper(main);
    // A copy of each: the module takes the bytes it is given.
    for (const font of fonts) paper.add_font(font.slice());
  };

  port.onmessage = (message) => {
    const said = message.data ?? message;
    const answer = (reply, transfer) =>
      port.postMessage(said.id === undefined ? reply : { ...reply, id: said.id }, transfer);
    const refuse = (text) => answer({ type: "error", message: text });
    if (said.type === "font") {
      if (!(said.bytes instanceof Uint8Array)) {
        refuse("a font was sent without its bytes");
        return;
      }
      // Read by a paper of its own where none is open, to say what the file holds.
      const reader = paper ?? new module.Paper("paper.typ");
      const faces = reader.add_font(said.bytes.slice());
      // A font of a project's own is the open paper's alone: it is not kept for the next.
      if (faces > 0 && said.own !== true) fonts.push(said.bytes);
      const families = JSON.parse(reader.families());
      if (paper === null) reader.free();
      answer({ type: "fonted", faces, families });
      return;
    }
    if (said.type === "words") {
      if (![said.name, said.aff, said.dic].every((part) => typeof part === "string")) {
        refuse("a word list was sent without its name or its files");
        return;
      }
      const list = nspell(said.aff, said.dic);
      if (typeof said.more === "string") list.personal(termsOf(said.more));
      lists.set(said.name, knowing(list, said.british === true));
      answer({ type: "listed", name: said.name });
      return;
    }
    if (said.type === "spell") {
      const text = String(said.text);
      const read = JSON.parse(
        module.prose(text, typeof said.of === "string" ? said.of : undefined),
      );
      const knows = lists.get(said.list);
      answer({
        type: "spelt",
        lang: read.lang,
        region: read.region,
        list: knows === undefined ? null : said.list,
        marks: knows === undefined ? [] : misspelt(text, read.words, knows),
      });
      return;
    }
    if (said.type === "open") {
      opened(String(said.main));
      answer({ type: "opened", main: said.main });
      return;
    }
    const known = [
      "text",
      "bytes",
      "remove",
      "today",
      "set",
      "page",
      "pdf",
      "outline",
      "click",
      "spot",
      "try",
      "tried-page",
      "untry",
      "cells",
    ];
    if (!known.includes(said.type)) {
      refuse(`no such message: ${String(said.type)}`);
      return;
    }
    if (paper === null) {
      const what = {
        text: "a file was sent",
        bytes: "a file was sent",
        remove: "a file was to be forgotten",
        today: "the day was given",
        set: "a setting was asked for",
        page: "a page was asked for",
        pdf: "the PDF was asked for",
        outline: "the headings were asked for",
        click: "a place was asked for",
        spot: "a place on the pages was asked for",
        try: "a text was to be tried",
        "tried-page": "a page of a trial was asked for",
        untry: "a trial was to be let go",
        cells: "the cells of a table were asked for",
      }[said.type];
      refuse(`${what} before a paper was opened`);
      return;
    }
    switch (said.type) {
      case "text":
        if (paper.put_text(String(said.path), String(said.text))) {
          answer({ type: "put", path: said.path });
        } else {
          refuse(`the path \`${String(said.path)}\` is not inside the project`);
        }
        break;
      case "bytes":
        if (!(said.bytes instanceof Uint8Array)) {
          refuse("a file was sent without its bytes");
        } else if (paper.put_bytes(String(said.path), said.bytes)) {
          answer({ type: "put", path: said.path });
        } else {
          refuse(`the path \`${String(said.path)}\` is not inside the project`);
        }
        break;
      case "remove":
        answer({ type: "removed", path: said.path, was: paper.remove(String(said.path)) });
        break;
      case "today":
        paper.set_today(Number(said.year), Number(said.month), Number(said.day));
        answer({ type: "dated" });
        break;
      case "set":
        answer(JSON.parse(paper.set()));
        break;
      case "page": {
        const index = Number.isInteger(said.index) && said.index >= 0 ? said.index : 0;
        answer({ type: "page", index, svg: paper.page_svg(index) });
        break;
      }
      case "pdf":
        try {
          const bytes = paper.pdf(typeof said.created === "number" ? said.created : Number.NaN);
          answer({ type: "pdf", bytes }, [bytes.buffer]);
        } catch (error) {
          refuse(String(error));
        }
        break;
      case "outline":
        answer(JSON.parse(paper.outline()));
        break;
      case "click":
        answer(JSON.parse(paper.click(Number(said.page), Number(said.x), Number(said.y))));
        break;
      case "spot":
        answer(JSON.parse(paper.spot(String(said.path), Number(said.line), Number(said.column))));
        break;
      case "try": {
        const text = String(said.text);
        // Typst counts a text in bytes.
        const bytes = (count) =>
          encoder.encode(text.slice(0, Number.isInteger(count) && count > 0 ? count : 0)).length;
        answer(
          JSON.parse(paper.try_text(String(said.path), text, bytes(said.from), bytes(said.to))),
        );
        break;
      }
      case "tried-page": {
        const index = Number.isInteger(said.index) && said.index >= 0 ? said.index : 0;
        answer({ type: "tried-page", index, svg: paper.tried_page_svg(index) });
        break;
      }
      case "untry":
        answer({ type: "untried", was: paper.untry() });
        break;
      case "cells": {
        const text = String(said.text);
        // Typst counts a text in bytes.
        const at = Number.isInteger(said.at) && said.at > 0 ? said.at : 0;
        answer(
          JSON.parse(
            paper.cells(String(said.path), text, encoder.encode(text.slice(0, at)).length),
          ),
        );
        break;
      }
    }
  };
  port.postMessage({ type: "ready", typst: module.typstVersion() });
}
