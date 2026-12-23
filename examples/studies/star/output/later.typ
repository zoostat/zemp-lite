// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 3,
    align: (left, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  "),
    table.hline(stroke: 0.5pt),
    "Drew a small class", "1.487   ", "-0.095   ",
    "", "(1.208)  ", "(1.380)  ",
    "Black", "", "-4.894*  ",
    "", "", "(2.450)  ",
    "Drew a small class:Black", "", "4.982*  ",
    "", "", "(2.409)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "entry_school:entry", "entry_school:entry",
    "SEs", "cluster entry_school", "cluster entry_school",
    "N", "11,599", "11,465",
    "R²", "0.000 (within)", "0.001 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: 11,465 rows, against 11,599 in (1): 134 rows have NA in black, which only (2) holds"),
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
