// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 3,
    align: (left, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  "),
    table.hline(stroke: 0.5pt),
    "Small class", "5.279***", "4.885***",
    "", "(1.033)  ", "(0.884)  ",
    "Ever had free lunch", "-13.126***", "-12.587***",
    "", "(0.759)  ", "(0.692)  ",
    "Small class:Ever had free lunch", "1.617   ", "",
    "", "(1.423)  ", "",
    "Regular class with aide", "0.863   ", "0.850   ",
    "", "(0.777)  ", "(0.778)  ",
    "Girl", "3.719***", "3.706***",
    "", "(0.505)  ", "(0.503)  ",
    "Black", "-9.053***", "-10.289***",
    "", "(1.257)  ", "(1.335)  ",
    "Small class:Black", "", "4.002*  ",
    "", "", "(1.897)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "school:grade", "school:grade",
    "SEs", "cluster school", "cluster school",
    "N", "24,579", "24,579",
    "R²", "0.085 (within)", "0.086 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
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
