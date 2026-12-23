// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 5,
    align: (left, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  ", "(4)  "),
    table.hline(stroke: 0.5pt),
    "Pupils in the class", "-0.712***", "-0.907***", "-0.737***", "-0.754***",
    "", "(0.147)  ", "(0.159)  ", "(0.152)  ", "(0.148)  ",
    "White or Asian", "9.277***", "8.714***", "8.231***", "7.023***",
    "", "(1.359)  ", "(1.208)  ", "(1.274)  ", "(1.453)  ",
    "Girl", "4.603***", "3.248***", "3.378***", "3.277***",
    "", "(0.624)  ", "(0.580)  ", "(0.608)  ", "(0.677)  ",
    "Free lunch", "-13.262***", "-13.152***", "-13.491***", "-12.492***",
    "", "(0.778)  ", "(0.887)  ", "(0.732)  ", "(0.828)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "school", "school", "school", "school",
    "Instruments", "drew_small", "drew_small", "drew_small", "drew_small",
    "SEs", "cluster teacher", "cluster teacher", "cluster teacher", "cluster teacher",
    "N", "5,855", "6,447", "5,829", "5,928",
    "R²", "", "", "", "",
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
