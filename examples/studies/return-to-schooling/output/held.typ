// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 4,
    align: (left, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)    ", "(3)    "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "2.496***", "1.784***  ", "1.223***  ",
    "", "(0.038)  ", "(0.050)    ", "(0.171)    ",
    "Years of schooling", "0.055***", "0.074***  ", "0.055***  ",
    "", "(0.003)  ", "(0.003)    ", "(0.003)    ",
    "Years of experience", "", "0.039***  ", "",
    "", "", "(0.004)    ", "",
    "Experience, squared", "", "-0.001***  ", "",
    "", "", "(0.00011)  ", "",
    "Age", "", "", "0.053***  ",
    "", "", "", "(0.010)    ",
    "Age, squared", "", "", "-0.00046***",
    "", "", "", "(0.00013)  ",
    table.hline(stroke: 0.5pt),
    "SEs", "cluster worker", "cluster worker", "cluster worker",
    "N", "15,366", "15,366", "15,366",
    "R²", "0.083", "0.153", "0.151",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(1) to (3) note: 217 of the 3,653 clusters hold one observation"),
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
