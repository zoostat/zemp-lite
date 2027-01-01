// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 3,
    align: (left, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  "),
    table.hline(stroke: 0.5pt),
    "Working from home", "-0.065   ", "-0.087   ",
    "", "(0.047)  ", "(0.049)  ",
    "Score during the trial", "", "0.086** ",
    "", "", "(0.030)  ",
    table.hline(stroke: 0.5pt),
    "SEs", "robust", "robust",
    "N", "249", "249",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(1) margins: p1, marginal effects at the means"),
    text(size: 0.85em, "(2) margins: p2, marginal effects at the means"),
  )
  let widest = calc.max(measure(body).width, ..notes.map(note => measure(note).width + 10pt))
  block(width: calc.min(size.width, widest), {
    set align(left)
    set block(spacing: 0.65em)
    body
    for note in notes {
      block(inset: (x: 5pt), note)
    }
  })
})
