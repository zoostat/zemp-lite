// The Article template of Zemp Lite (release 0.4, step 20; open decisions #124 and #264):
// the look of a paper whose settings file stands beside it. The paper holds only its
// writing; its title, its authors and its page are read by Typst from `<name>.yml`, and a
// setting left out takes the value written here.
//
// The look is that of Quarto's default PDF, in the faces Zemp Lite carries: Libertinus Serif
// at 11 points with single spacing; a bold title and bold headings with no numbers; no
// first-line indent, with a small space between paragraphs; a table's caption above it and a
// figure's below it; the page's number at the foot. The page is A4, and US Letter where the
// settings say `paper: us-letter`. The margins are those Quarto's class gives (KOMA-Script,
// DIV=11): of eleven strips of the page, one and a half at each side, one at the head and
// two at the foot.
//
// References (step 21): where the settings name a file of references (`bibliography:
// ../refs.bib`), the works the paper cites are listed at its end under "References", in the
// style the settings name (`citation-style`), author and date in Chicago's manner where they
// name none. A line of this file that ends with `@setting` and a setting's name is where
// Typst reads that setting: what Typst says of the line, Zemp Lite says of the setting.
//
// The document and the page (release 0.4.1, step 11; open decision #401, part 1): a running
// head, an author's ORCID iD and the authors to write to, the paper's language, the margins,
// two columns, the distance of the lines, a first line set in, where the pages are numbered,
// a title page, numbered lines, and a paper with no author for review. Each has the values
// and the default of `article.json`, the list beside this file, which Zemp Lite reads too. A
// paper that names none of them is set as it was before they were read, to the byte: so
// every rule below that one of them brings is made only where the setting asks for it.

/// The settings the template reads, each with its values and the value it has where it is
/// left out: one list, which Zemp Lite reads too.
#let listed = json("article.json").settings

/// The words the template itself writes, in the languages it has them in. A paper in any
/// other language has them in English; the words Typst writes ("Table", "Figure") are its own.
#let worded = (
  en: (abstract: "Abstract", keywords: "Keywords:", correspondence: "Correspondence:"),
  de: (abstract: "Zusammenfassung", keywords: "Schlüsselwörter:", correspondence: "Korrespondenz:"),
  fr: (abstract: "Résumé", keywords: "Mots-clés :", correspondence: "Correspondance :"),
  es: (abstract: "Resumen", keywords: "Palabras clave:", correspondence: "Correspondencia:"),
  it: (abstract: "Sommario", keywords: "Parole chiave:", correspondence: "Corrispondenza:"),
  pt: (abstract: "Resumo", keywords: "Palavras-chave:", correspondence: "Correspondência:"),
)

/// A list of values as a sentence has them: `a`, `b` or `c`.
#let either(values) = {
  let marked = values.map(one => "`" + one + "`")
  if marked.len() == 1 { return marked.first() }
  marked.slice(0, -1).join(", ") + " or " + marked.last()
}

/// What is written for a setting, as the words a reader would write: text in small letters,
/// a number as its digits, `true` and `false`; nothing for anything else.
#let written(value) = {
  if type(value) == str { return lower(value.trim()) }
  if type(value) == int or type(value) == float { return str(value) }
  if type(value) == bool { return if value { "true" } else { "false" } }
  none
}

/// A setting that is one of a few values, as the list has them: the value written, or the
/// setting's own where it is left out.
#let choice(settings, key) = {
  let own = listed.find(one => one.name == key)
  let value = settings.at(key, default: none)
  if value == none or value == "" { return own.default }
  let value = written(value)
  let value = own.at("also", default: (:)).at(if value == none { "" } else { value }, default: value)
  assert(value in own.values, message: key + ": this setting is " + either(own.values))
  value
}

/// A setting that is `true` or `false`.
#let flag(settings, key, own: none) = {
  let own = if own == none { listed.find(one => one.name == key).default } else { own }
  let value = settings.at(key, default: none)
  if value == none or value == "" { return own }
  assert(type(value) == bool, message: key + ": this setting is `true` or `false`")
  value
}

/// A length as a setting writes it: `2.5cm`, `25mm`, `1in`, `72pt`.
#let length(key, value) = {
  let value = written(value)
  assert(
    value != none and value.match(regex("^\\d+(\\.\\d+)?(pt|mm|cm|in)$")) != none,
    message: key + ": a length is written as `2.5cm`, `25mm`, `1in` or `72pt`",
  )
  eval(value)
}

/// A setting as words: text as it is, a number as its digits; nothing where it is left out
/// or left empty.
#let words(settings, key) = {
  let value = settings.at(key, default: none)
  if value == none { return none }
  if type(value) == int or type(value) == float { return str(value) }
  assert(
    type(value) == str,
    message: key + ": this setting is a line of text, and what is written here is not",
  )
  let value = value.trim()
  if value == "" { none } else { value }
}

/// The authors of the settings, each with a name and, where given, an affiliation and an
/// email: `author` may be one name, a list of names, or a list of authors each with its
/// `name`.
#let authors(settings) = {
  let value = settings.at("author", default: none)
  if value == none { return () }
  let listed = if type(value) == array { value } else { (value,) }
  let found = ()
  for one in listed {
    if one == none { continue }
    let author = if type(one) == dictionary { one } else { (name: one) }
    let name = words(author, "name")
    if name == none { continue }
    let orcid = words(author, "orcid")
    assert(
      orcid == none or orcid.match(regex("^\\d{4}-\\d{4}-\\d{4}-\\d{3}[\\dX]$")) != none,
      message: "orcid: `" + orcid + "` is not an ORCID iD, which is written as `0000-0002-1825-0097`",
    )
    found.push((
      name: name,
      affiliation: words(author, "affiliation"),
      email: words(author, "email"),
      orcid: orcid,
      corresponding: flag(author, "corresponding", own: false),
    ))
  }
  found
}

/// The keywords of the settings: a list, or one line of them parted by commas.
#let keywords(settings) = {
  let value = settings.at("keywords", default: none)
  if value == none { return () }
  let listed = if type(value) == array { value } else { str(value).split(",") }
  listed.filter(one => one != none).map(one => str(one).trim()).filter(one => one != "")
}

/// A file a setting names, as Typst is to find it: one written from the project's root
/// (`/refs.bib`) as it is, any other from the folder the settings file stands in.
#let found(folder, path) = if path.starts-with("/") { path } else { folder + "/" + path }

/// The files of references the settings name: one file, or a list of them.
#let references(settings, folder) = {
  let value = settings.at("bibliography", default: none)
  if value == none { return () }
  let listed = if type(value) == array { value } else { (value,) }
  for one in listed {
    assert(
      type(one) == str and one.trim() != "",
      message: "bibliography: this setting names a file of references, as `refs.bib`, or a list of such files",
    )
  }
  listed.map(one => found(folder, one.trim()))
}

/// The font files the settings name: one file, or a list of them.
#let fonts(settings, folder) = {
  let value = settings.at("font-files", default: none)
  if value == none { return () }
  let listed = if type(value) == array { value } else { (value,) }
  for one in listed {
    assert(
      type(one) == str and one.trim().match(regex("(?i)\\.(otf|ttf|ttc|otc)$")) != none,
      message: "font-files: this setting names a font file of the project, as `fonts/Inter.otf`, or a list of such files",
    )
  }
  listed.map(one => found(folder, one.trim()))
}

/// The paper, set as an article from its settings. `folder` is the folder the settings file
/// stands in, from the project's root (`/paper`): the files it names are found from there.
#let article(settings, folder: "", body) = {
  // An empty settings file holds no setting: every one is the template's.
  let settings = if settings == none { (:) } else { settings }
  assert(
    type(settings) == dictionary,
    message: "settings: the file holds its settings one to a line, as `title: A title`",
  )

  let template = words(settings, "template")
  assert(
    template == none or template == "article",
    message: "template: Zemp Lite has one template, `article`",
  )
  let paper = words(settings, "paper")
  let paper = if paper == none { "a4" } else { lower(paper) }
  let paper = if paper == "letter" { "us-letter" } else { paper }
  assert(
    paper in ("a4", "us-letter"),
    message: "paper: the Article template is set on `a4` or on `us-letter`",
  )

  // The language: hyphenation, and the words Typst writes ("Table"). A paper that names none
  // is left in Typst's own, which is English.
  let lang = words(settings, "lang")
  let tongue = if lang == none { none } else {
    let found = lang.match(regex("^([A-Za-z]{2,3})(?:[-_]([A-Za-z]{2}))?$"))
    assert(
      found != none,
      message: "lang: a language is written as `en-GB`, `en-US` or `de`: its letters, then a hyphen and a region's two where one is meant",
    )
    let region = found.captures.at(1)
    (lang: lower(found.captures.at(0)), region: if region == none { none } else { upper(region) })
  }
  let said = worded.at(if tongue == none { "en" } else { tongue.lang }, default: worded.en)

  // The page: its margins, its columns, the numbers at its foot.
  let margins = (x: 150% / 11, top: 100% / 11, bottom: 200% / 11)
  let margin = settings.at("margin", default: none)
  if margin != none {
    let sides = ("top", "bottom", "sides")
    assert(
      type(margin) == dictionary,
      message: "margin: this setting holds `top`, `bottom` and `sides`, each a length, as `{top: 2.5cm, bottom: 2.5cm, sides: 3cm}`",
    )
    for (side, value) in margin {
      assert(side in sides, message: "margin: `" + side + "` is not one of " + either(sides))
      if value == none { continue }
      margins.insert(if side == "sides" { "x" } else { side }, length("margin", value))
    }
  }
  let columns = choice(settings, "columns")
  let spacing = choice(settings, "line-spacing")
  let indented = flag(settings, "indent")
  let numbers = choice(settings, "page-numbers")
  let apart = flag(settings, "title-page")
  let counted = flag(settings, "line-numbers")
  let hidden = flag(settings, "anonymous")
  let running = words(settings, "running-head")
  let face = words(settings, "font")
  let face = if face == none { "Libertinus Serif" } else { face }
  // The faces of the headings, the mathematics and the code, and the size of the letters.
  let heading-face = words(settings, "heading-font")
  let math-face = words(settings, "math-font")
  let math-face = if math-face == none { "Libertinus Math" } else { math-face }
  let code-face = words(settings, "code-font")
  let size = choice(settings, "font-size")
  // Every size of the template, and every space between its parts, is that of 11 points
  // times this: at 11 points it is 1, and the paper is set as it was before the setting.
  let scale = (("10pt": 10, "11pt": 11, "12pt": 12).at(size)) / 11
  let linked = flag(settings, "doi-links")
  // The PDF: the standard it is to meet, and whether it is tagged for a reader's software.
  let standard = choice(settings, "pdf-standard")
  let tagged = flag(settings, "tagged-pdf")
  // The fonts of the project's own: each file is read, so that Typst asks for it and says
  // where one is not there. Zemp Lite gives Typst the faces they hold.
  for one in fonts(settings, folder) {
    let _ = read(one, encoding: none) // @setting font-files
  }

  let title = words(settings, "title")
  let subtitle = words(settings, "subtitle")
  let people = authors(settings)
  // For review, the paper says nothing of who wrote it, on the page or in the PDF.
  let people = if hidden { () } else { people }
  let date = words(settings, "date")
  let date = if date == "today" {
    datetime.today().display("[day padding:none] [month repr:long] [year]")
  } else {
    date
  }
  let abstract = words(settings, "abstract")
  let terms = keywords(settings)
  let works = references(settings, folder)
  let style = words(settings, "citation-style")
  let style = if style == none { "chicago-author-date" } else { style }
  // A style of the writer's own is a file, found as a file of references is.
  let style = if style.ends-with(".csl") { found(folder, style) } else { style }

  set document(title: title, author: people.map(one => one.name), keywords: terms)
  // What the PDF is to be, for Zemp Lite to read where it writes the file.
  if standard != "none" or not tagged {
    [#metadata((standard: standard, tagged: tagged)) <zemp-pdf>]
  }
  let sheet = (paper: paper, margin: margins, numbering: "1")
  if numbers == "none" { sheet.numbering = none }
  if numbers == "foot-right" { sheet.insert("number-align", right) }
  if columns == "2" { sheet.insert("columns", 2) }
  if running != none {
    // The running head: at the head of every page after the first, at its right.
    sheet.insert("header", context if here().page() > 1 {
      align(right, text(size: 9pt * scale)[#running])
    })
  }
  set page(..sheet)
  set text(font: face, size: 11pt * scale)
  set text(lang: tongue.lang, region: tongue.region) if tongue != none
  set par(justify: true)
  // Mathematics in the face Zemp Lite carries for it.
  show math.equation: set text(font: math-face)
  // Code in the face the settings name; in Typst's own, which Zemp Lite carries, where they
  // name none.
  show raw: set text(font: code-face) if code-face != none

  // Headings: bold, with no numbers, in the sizes of the class.
  set heading(numbering: none)
  show heading: set text(weight: "bold", size: 11pt * scale)
  show heading: set text(font: heading-face) if heading-face != none
  show heading: set block(above: 15pt * scale, below: 8pt * scale)
  show heading.where(level: 1): set text(size: 14.4pt * scale)
  show heading.where(level: 1): set block(above: 18pt * scale, below: 11pt * scale)
  show heading.where(level: 2): set text(size: 12pt * scale)

  // A table's caption above it; a figure's stays below.
  show figure.where(kind: table): set figure.caption(position: top)

  // The head of the paper: its title, its authors, its date, its abstract and keywords.
  // (Each is written as `[#title]`, not passed as `title`, so that the words on the page
  // are of a line of this file: a press on them in Zemp Lite then leads to the settings.)
  let corresponding = people.filter(one => one.corresponding)
  let head = {
    if title != none or people.len() > 0 or date != none {
      align(center, {
        if title != none {
          // The title is in the face of the headings.
          let faced = if heading-face == none { (:) } else { (font: heading-face) }
          block(below: 14pt * scale, text(size: 20.74pt * scale, weight: "bold", ..faced)[#title])
        }
        if subtitle != none {
          block(below: 14pt * scale, text(size: 14.4pt * scale)[#subtitle])
        }
        if people.len() > 0 {
          block(above: 16pt * scale, below: 14pt * scale, grid(
            columns: calc.min(people.len(), 3),
            column-gutter: 28pt * scale,
            row-gutter: 14pt * scale,
            ..people.map(one => {
              text(size: 14.4pt * scale)[#one.name]
              if one.affiliation != none {
                linebreak()
                [#one.affiliation]
              }
              if one.email != none {
                linebreak()
                text(size: 10pt * scale)[#one.email]
              }
              if one.orcid != none {
                linebreak()
                text(size: 10pt * scale, link("https://orcid.org/" + one.orcid)[ORCID #one.orcid])
              }
            }),
          ))
        }
        if corresponding.len() > 0 {
          // The authors to write to, each with the address given for it.
          let named = corresponding
            .map(one => if one.email == none { one.name } else { one.name + ", " + one.email })
            .join("; ")
          block(above: 14pt * scale, below: 14pt * scale, text(size: 10pt * scale)[#said.correspondence #named])
        }
        if date != none {
          block(above: 14pt * scale, text(size: 14.4pt * scale)[#date])
        }
      })
      v(10pt * scale)
    }
    if abstract != none {
      block(width: 100%, inset: (x: 2em), {
        set text(size: 10pt * scale)
        align(center, strong[#said.abstract])
        // An empty line parts two paragraphs; the lines of one are run together.
        abstract
          .split(regex("\n[ \t]*\n"))
          .map(one => one.trim().replace(regex("\s*\n\s*"), " "))
          .map(one => par[#one])
          .join()
      })
    }
    if terms.len() > 0 {
      let joined = terms.join(", ")
      block(width: 100%, inset: (x: 2em), text(size: 10pt * scale)[#emph(said.keywords) #joined])
    }
    if abstract != none or terms.len() > 0 {
      v(8pt * scale)
    }
  }
  let headed = title != none or people.len() > 0 or date != none or abstract != none or terms.len() > 0
  if headed and apart {
    // A page of its own, with no number, a quarter of the way down; the writing begins on
    // page 1 after it.
    page(numbering: none, header: none, columns: 1, { v(1fr); head; v(3fr) })
    counter(page).update(1)
  } else if headed and columns == "2" {
    // Across both columns, at the head of the first page.
    place(top, float: true, scope: "parent", clearance: 14pt * scale, block(width: 100%, head))
  } else {
    head
  }

  // The lines of the writing: their distance, a first line set in, a number at each.
  let leading = (single: 0.65em, one-and-a-half: 1.3em, double: 1.95em).at(spacing)
  set par(leading: leading, spacing: leading + 0.55em) if spacing != "single"
  set par(first-line-indent: 1.5em, spacing: leading) if indented
  set par.line(numbering: "1") if counted
  // A table, a figure and a footnote keep the lines of single spacing, and no numbers.
  show figure: set par(leading: 0.65em) if spacing != "single"
  show footnote.entry: set par(leading: 0.5em) if spacing != "single"
  show figure: set par.line(numbering: none) if counted

  body

  if works.len() > 0 {
    // Where the paper cites nothing no list is set, nor the heading of an empty one.
    show bibliography: it => context if query(cite).len() == 0 { none } else { it }
    // A work's DOI is a link in the list, unless the settings say it is not to be.
    show bibliography: it => if linked { it } else {
      show link: one => one.body
      it
    }
    bibliography(
      works, // @setting bibliography
      style: style, // @setting citation-style
      // Typst's own word for the list in a paper that is not in English.
      title: if tongue == none or tongue.lang == "en" { "References" } else { auto },
    )
  }
}
