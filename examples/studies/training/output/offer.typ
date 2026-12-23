// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 3,
    align: (left, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "0.256***", "52.157***",
    "", "(0.013)  ", "(0.180)  ",
    "Offered the course", "0.486***", "2.098***",
    "", "(0.018)  ", "(0.262)  ",
    table.hline(stroke: 0.5pt),
    "SEs", "robust", "robust",
    "N", "2,400", "2,400",
    "R²", "0.236", "0.026",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: not directly comparable with (1): (1) explains training, (2) explains productivity"),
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
