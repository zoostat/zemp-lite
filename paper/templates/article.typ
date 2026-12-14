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

/// The papers a setting may name, each with the name Typst knows it by.
#let papers = (a4: "a4", us-letter: "us-letter", letter: "us-letter")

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
    found.push((
      name: name,
      affiliation: words(author, "affiliation"),
      email: words(author, "email"),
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
  assert(
    paper in papers,
    message: "paper: the Article template is set on `a4` or on `us-letter`",
  )
  let face = words(settings, "font")
  let face = if face == none { "Libertinus Serif" } else { face }

  let title = words(settings, "title")
  let subtitle = words(settings, "subtitle")
  let people = authors(settings)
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
  set page(
    paper: papers.at(paper),
    margin: (x: 150% / 11, top: 100% / 11, bottom: 200% / 11),
    numbering: "1",
  )
  set text(font: face, size: 11pt)
  set par(justify: true)
  // Mathematics in the face Zemp Lite carries for it.
  show math.equation: set text(font: "Libertinus Math")

  // Headings: bold, with no numbers, in the sizes of the class.
  set heading(numbering: none)
  show heading: set text(weight: "bold", size: 11pt)
  show heading: set block(above: 15pt, below: 8pt)
  show heading.where(level: 1): set text(size: 14.4pt)
  show heading.where(level: 1): set block(above: 18pt, below: 11pt)
  show heading.where(level: 2): set text(size: 12pt)

  // A table's caption above it; a figure's stays below.
  show figure.where(kind: table): set figure.caption(position: top)

  // The head of the paper: its title, its authors, its date, its abstract and keywords.
  // (Each is written as `[#title]`, not passed as `title`, so that the words on the page
  // are of a line of this file: a press on them in Zemp Lite then leads to the settings.)
  if title != none or people.len() > 0 or date != none {
    align(center, {
      if title != none {
        block(below: 14pt, text(size: 20.74pt, weight: "bold")[#title])
      }
      if subtitle != none {
        block(below: 14pt, text(size: 14.4pt)[#subtitle])
      }
      if people.len() > 0 {
        block(above: 16pt, below: 14pt, grid(
          columns: calc.min(people.len(), 3),
          column-gutter: 28pt,
          row-gutter: 14pt,
          ..people.map(one => {
            text(size: 14.4pt)[#one.name]
            if one.affiliation != none {
              linebreak()
              [#one.affiliation]
            }
            if one.email != none {
              linebreak()
              text(size: 10pt)[#one.email]
            }
          }),
        ))
      }
      if date != none {
        block(above: 14pt, text(size: 14.4pt)[#date])
      }
    })
    v(10pt)
  }
  if abstract != none {
    block(width: 100%, inset: (x: 2em), {
      set text(size: 10pt)
      align(center, strong[Abstract])
      // An empty line parts two paragraphs; the lines of one are run together.
      abstract
        .split(regex("\n[ \t]*\n"))
        .map(one => one.trim().replace(regex("\s*\n\s*"), " "))
        .map(one => par[#one])
        .join()
    })
  }
  if terms.len() > 0 {
    let listed = terms.join(", ")
    block(width: 100%, inset: (x: 2em), text(size: 10pt)[_Keywords:_ #listed])
  }
  if abstract != none or terms.len() > 0 {
    v(8pt)
  }

  body

  if works.len() > 0 {
    // Where the paper cites nothing no list is set, nor the heading of an empty one.
    show bibliography: it => context if query(cite).len() == 0 { none } else { it }
    bibliography(
      works, // @setting bibliography
      style: style, // @setting citation-style
      title: "References",
    )
  }
}
