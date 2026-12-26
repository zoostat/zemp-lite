// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 4,
    align: (left, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)    ", "(2)    ", "(3)    "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "1.837***  ", "2.005***  ", "1.840***  ",
    "", "(0.050)    ", "(0.048)    ", "(0.054)    ",
    "Years of schooling, true", "0.074***  ", "", "",
    "", "(0.003)    ", "", "",
    "Years of experience", "0.038***  ", "0.036***  ", "0.038***  ",
    "", "(0.004)    ", "(0.004)    ", "(0.004)    ",
    "Experience, squared", "-0.001***  ", "-0.001***  ", "-0.001***  ",
    "", "(0.00010)  ", "(0.00011)  ", "(0.00011)  ",
    "Woman", "-0.133***  ", "-0.134***  ", "-0.133***  ",
    "", "(0.013)    ", "(0.013)    ", "(0.013)    ",
    "Union member", "0.090***  ", "0.091***  ", "0.091***  ",
    "", "(0.013)    ", "(0.014)    ", "(0.014)    ",
    "Years of schooling, first report", "", "0.063***  ", "0.073***  ",
    "", "", "(0.002)    ", "(0.003)    ",
    table.hline(stroke: 0.5pt),
    "Instruments", "", "", "second",
    "SEs", "cluster worker", "cluster worker", "cluster worker",
    "N", "15,366", "15,366", "15,366",
    "R²", "0.181", "0.162", "",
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
