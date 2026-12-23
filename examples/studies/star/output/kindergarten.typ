// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 5,
    align: (left, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  ", "(4)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "51.380***", "", "", "",
    "", "(1.694)  ", "", "", "",
    "Small class", "4.737*  ", "5.358***", "5.398***", "5.388***",
    "", "(2.233)  ", "(1.285)  ", "(1.240)  ", "(1.219)  ",
    "Regular class with aide", "-0.110   ", "0.090   ", "0.327   ", "0.173   ",
    "", "(2.286)  ", "(1.170)  ", "(1.138)  ", "(1.119)  ",
    "White or Asian", "", "", "9.362***", "9.481***",
    "", "", "", "(1.355)  ", "(1.360)  ",
    "Girl", "", "", "4.619***", "4.602***",
    "", "", "", "(0.623)  ", "(0.623)  ",
    "Free lunch", "", "", "-13.267***", "-13.207***",
    "", "", "", "(0.775)  ", "(0.782)  ",
    "Years of teaching", "", "", "", "0.260*  ",
    "", "", "", "", "(0.104)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "none", "school", "school", "school",
    "SEs", "cluster teacher", "cluster teacher", "cluster teacher", "cluster teacher",
    "N", "5,874", "5,874", "5,855", "5,834",
    "R²", "0.007", "0.010 (within)", "0.092 (within)", "0.095 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(3) note: 5,855 rows, against 5,874 in (2): 19 rows have NA in white or free, which only (3) holds"),
    text(size: 0.85em, "(4) note: 5,834 rows, against 5,855 in (3): 21 rows have NA in teacher_years, which only (4) holds"),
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
