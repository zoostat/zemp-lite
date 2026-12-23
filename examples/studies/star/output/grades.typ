// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 5,
    align: (left, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  ", "(4)  "),
    table.hline(stroke: 0.5pt),
    "Small class", "5.398***", "7.757***", "6.051***", "4.771***",
    "", "(1.240)  ", "(1.187)  ", "(1.286)  ", "(1.259)  ",
    "Regular class with aide", "0.327   ", "2.000*  ", "1.589   ", "-0.295   ",
    "", "(1.138)  ", "(1.007)  ", "(1.115)  ", "(1.168)  ",
    "White or Asian", "9.362***", "8.574***", "8.122***", "7.036***",
    "", "(1.355)  ", "(1.208)  ", "(1.281)  ", "(1.443)  ",
    "Girl", "4.619***", "3.239***", "3.361***", "3.282***",
    "", "(0.623)  ", "(0.579)  ", "(0.608)  ", "(0.677)  ",
    "Free lunch", "-13.267***", "-13.196***", "-13.557***", "-12.498***",
    "", "(0.775)  ", "(0.884)  ", "(0.730)  ", "(0.821)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "school", "school", "school", "school",
    "SEs", "cluster teacher", "cluster teacher", "cluster teacher", "cluster teacher",
    "N", "5,855", "6,447", "5,829", "5,928",
    "R²", "0.092 (within)", "0.098 (within)", "0.090 (within)", "0.072 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: fitted on another frame than (1): 6,447 rows, against 5,855 in (1)"),
    text(size: 0.85em, "(3) note: fitted on another frame than (2): 5,829 rows, against 6,447 in (2)"),
    text(size: 0.85em, "(4) note: fitted on another frame than (3): 5,928 rows, against 5,829 in (3)"),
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
