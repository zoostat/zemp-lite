// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 3,
    align: (left, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "144.766***", "150.982***",
    "", "(13.680)  ", "(10.669)  ",
    "Share on Lambeth water", "-119.982***", "-123.427***",
    "", "(18.939)  ", "(16.195)  ",
    table.hline(stroke: 0.5pt),
    "SEs", "robust", "robust",
    "N", "31", "31",
    "R²", "0.554", "0.588",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(1) warning[W1006]: 1 observation drives a coefficient: removing it moves an estimate by more than its standard error (row 25)"),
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
