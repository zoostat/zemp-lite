// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 4,
    align: (left, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)     ", "(2)    ", "(3)     "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "1.837***   ", "1.837***  ", "1.837***   ",
    "", "(0.030)     ", "(0.050)    ", "(0.044)     ",
    "Years of schooling", "0.074***   ", "0.074***  ", "0.074***   ",
    "", "(0.001)     ", "(0.003)    ", "(0.002)     ",
    "Years of experience", "0.038***   ", "0.038***  ", "0.038***   ",
    "", "(0.002)     ", "(0.004)    ", "(0.003)     ",
    "Experience, squared", "-0.001***   ", "-0.001***  ", "-0.001***   ",
    "", "(0.000064)  ", "(0.00010)  ", "(0.000098)  ",
    "Woman", "-0.133***   ", "-0.133***  ", "-0.133***   ",
    "", "(0.007)     ", "(0.013)    ", "(0.013)     ",
    "Union member", "0.090***   ", "0.090***  ", "0.090***   ",
    "", "(0.007)     ", "(0.013)    ", "(0.013)     ",
    table.hline(stroke: 0.5pt),
    "SEs", "robust", "cluster worker", "cluster firm",
    "N", "15,366", "15,366", "15,366",
    "R²", "0.181", "0.181", "0.181",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: 217 of the 3,653 clusters hold one observation"),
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
