//! Where the cells of a typed table stand on the pages (release 0.4.1, step 17b; open
//! decision #437, revamped, point 7): the paper set apart with the table given a fill, and
//! the rectangle of each cell read from it. What is found is held to Typst's own account of
//! the page, as a change tried is (`tried.rs`): a point inside a cell's rectangle leads back
//! into that cell's text, and the fill moves nothing of the paper.

use serde_json::Value;
use zemp_paper::Paper;

const MAIN: &str = "paper/paper.typ";

/// A page of 300 by 200 points with 20 of margin.
const HEAD: &str = "#set page(width: 300pt, height: 200pt, margin: 20pt)\n";

fn paper(text: &str) -> Paper {
    let mut paper = Paper::new(MAIN);
    for face in [
        "Serif-Regular",
        "Serif-Italic",
        "Serif-Bold",
        "Serif-BoldItalic",
    ] {
        let path = format!("{}/fonts/Libertinus{face}.otf", env!("CARGO_MANIFEST_DIR"));
        assert_eq!(paper.add_font(std::fs::read(path).unwrap()), 1, "{face}");
    }
    assert!(paper.put_text(MAIN, text));
    let told: Value = serde_json::from_str(&paper.set()).unwrap();
    assert_eq!(told["ok"], true, "{told}");
    paper
}

/// A cell found: its page, its rectangle in points, and its column, row and spans.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Cell {
    page: usize,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    column: i64,
    row: i64,
    columns: i64,
    rows: i64,
}

/// `text` with the table that begins at `at` given a fill, as the app gives it one.
fn filled(text: &str, at: usize) -> String {
    let after = at + "table(".len();
    format!("{}fill: black, {}", &text[..after], &text[after..])
}

/// What the module says of the table that begins at the `nth` `table(` of `text`.
fn told(paper: &mut Paper, text: &str, nth: usize) -> Value {
    let at = text.match_indices("table(").nth(nth).unwrap().0;
    let told: Value = serde_json::from_str(&paper.cells(MAIN, &filled(text, at), at)).unwrap();
    assert_eq!(told["type"], "cells");
    told
}

fn cells(paper: &mut Paper, text: &str, nth: usize) -> Vec<Cell> {
    let told = told(paper, text, nth);
    assert_eq!(told["ok"], true);
    told["cells"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| Cell {
            page: one[0].as_u64().unwrap() as usize,
            x: one[1].as_f64().unwrap(),
            y: one[2].as_f64().unwrap(),
            width: one[3].as_f64().unwrap(),
            height: one[4].as_f64().unwrap(),
            column: one[5].as_i64().unwrap(),
            row: one[6].as_i64().unwrap(),
            columns: one[7].as_i64().unwrap(),
            rows: one[8].as_i64().unwrap(),
        })
        .collect()
}

/// The cell found at a column and a row.
fn at(cells: &[Cell], column: i64, row: i64) -> Cell {
    *cells
        .iter()
        .find(|cell| cell.column == column && cell.row == row)
        .unwrap_or_else(|| panic!("no cell at column {column}, row {row}: {cells:?}"))
}

fn near(a: f64, b: f64) -> bool {
    (a - b).abs() < 0.02
}

/// Whether a point of a page of the paper leads into the bytes `from..to` of its own file.
fn leads(paper: &Paper, page: usize, x: f64, y: f64, from: usize, to: usize) -> bool {
    let place: Value = serde_json::from_str(&paper.click(page, x, y)).unwrap();
    place["file"] == MAIN
        && place["offset"]
            .as_u64()
            .is_some_and(|offset| (from..=to).contains(&(offset as usize)))
}

fn six() -> String {
    format!(
        "{HEAD}= Table\n\n#figure(\n  table(\n    columns: 3,\n    [alpha], [beta beta], [c],\n    [delta], [e], [phi],\n  ),\n  caption: [Six cells.],\n) <tbl-1>\n\nThe last words.\n"
    )
}

#[test]
fn each_cell_of_a_table_is_a_rectangle_and_the_rectangles_fill_the_table() {
    let text = six();
    let mut paper = paper(&text);
    let cells = cells(&mut paper, &text, 0);
    assert_eq!(cells.len(), 6, "{cells:?}");
    for row in 0..2 {
        for column in 0..3 {
            let cell = at(&cells, column, row);
            assert_eq!((cell.page, cell.columns, cell.rows), (0, 1, 1));
            // The cells of a row are of one height, those of a column of one width.
            assert!(
                near(cell.y, at(&cells, 0, row).y) && near(cell.height, at(&cells, 0, row).height)
            );
            assert!(
                near(cell.x, at(&cells, column, 0).x)
                    && near(cell.width, at(&cells, column, 0).width)
            );
            // Each begins where the one before it ends.
            if column > 0 {
                let before = at(&cells, column - 1, row);
                assert!(near(cell.x, before.x + before.width), "{cell:?} {before:?}");
            }
            if row > 0 {
                let above = at(&cells, column, row - 1);
                assert!(near(cell.y, above.y + above.height), "{cell:?} {above:?}");
            }
        }
    }
    // Wider words make a wider column, and the table stands within the page's margins.
    assert!(at(&cells, 1, 0).width > at(&cells, 2, 0).width);
    assert!(at(&cells, 0, 0).x >= 20.0 && at(&cells, 2, 1).x + at(&cells, 2, 1).width <= 280.0);
}

#[test]
fn a_point_inside_a_cells_rectangle_leads_into_that_cells_text() {
    let text = six();
    let mut paper = paper(&text);
    let cells = cells(&mut paper, &text, 0);
    for (word, column, row) in [
        ("alpha", 0, 0),
        ("beta beta", 1, 0),
        ("c", 2, 0),
        ("delta", 0, 1),
        ("e", 1, 1),
        ("phi", 2, 1),
    ] {
        let cell = at(&cells, column, row);
        let from = text.find(&format!("[{word}]")).unwrap() + 1;
        // The middle of the cell, on its line of text (a figure sets its table's words in the
        // middle of their cells): the paper's own page, which has no fill, has the word there.
        assert!(
            leads(
                &paper,
                0,
                cell.x + cell.width / 2.0,
                cell.y + 10.0,
                from,
                from + word.len()
            ),
            "{word}: {cell:?}"
        );
    }
}

#[test]
fn the_fill_moves_nothing_and_neither_the_paper_nor_a_trial_is_touched() {
    let text = six();
    let mut paper = paper(&text);
    let page = paper.page_svg(0);
    let line = text[..text.find("The last words").unwrap()].lines().count() + 1;
    let spot = paper.spot(MAIN, line, 1);
    // A trial is held while the cells are asked for.
    let at = text.find("The last").unwrap();
    let tried = format!("{}More. {}", &text[..at], &text[at..]);
    let trial: Value = serde_json::from_str(&paper.try_text(MAIN, &tried, at, at + 6)).unwrap();
    assert_eq!(trial["ok"], true);
    let trial_page = paper.tried_page_svg(0);
    assert!(!trial_page.is_empty() && trial_page != page);

    let found = cells(&mut paper, &text, 0);
    assert_eq!(found.len(), 6);
    assert_eq!(paper.page_svg(0), page);
    assert_eq!(paper.tried_page_svg(0), trial_page);
    assert_eq!(paper.spot(MAIN, line, 1), spot);
    // The paper is still its own text: set again, it is the page it was, with no fill.
    let again: Value = serde_json::from_str(&paper.set()).unwrap();
    assert_eq!(again["ok"], true);
    assert_eq!(paper.page_svg(0), page);

    // Set with the fill as its own text, the words after the table stand where they stood.
    let table = text.find("table(").unwrap();
    let mut with = self::paper(&filled(&text, table));
    assert_eq!(with.spot(MAIN, line, 1), spot);
    assert_ne!(with.page_svg(0), page);
    assert_eq!(cells(&mut with, &text, 0), found);
}

#[test]
fn a_merged_cell_is_one_rectangle_over_the_places_it_takes() {
    let text = format!(
        "{HEAD}#figure(\n  table(\n    columns: 3,\n    table.cell(colspan: 2)[wide], [c],\n    table.cell(rowspan: 2)[tall], [e], [f],\n    [h], [i],\n  ),\n  caption: [Merged.],\n)\n"
    );
    let mut paper = paper(&text);
    let cells = cells(&mut paper, &text, 0);
    assert_eq!(cells.len(), 7, "{cells:?}");
    let wide = at(&cells, 0, 0);
    let tall = at(&cells, 0, 1);
    assert_eq!((wide.columns, wide.rows), (2, 1));
    assert_eq!((tall.columns, tall.rows), (1, 2));
    assert!(near(wide.width, tall.width + at(&cells, 1, 1).width));
    assert!(near(
        tall.height,
        at(&cells, 1, 1).height + at(&cells, 1, 2).height
    ));
    assert!(near(at(&cells, 2, 0).x, wide.x + wide.width));
    assert!(near(
        at(&cells, 1, 2).y,
        at(&cells, 1, 1).y + at(&cells, 1, 1).height
    ));
}

#[test]
fn a_table_over_pages_has_its_cells_on_each_and_its_headings_again() {
    let rows: String = (1..=24)
        .map(|row| format!("    [r{row}], [v{row}],\n"))
        .collect();
    let text = format!(
        "{HEAD}#show figure: set block(breakable: true)\n#figure(\n  table(\n    columns: 2,\n    table.header([Name], [Value]),\n{rows}  ),\n  caption: [Long.],\n)\n"
    );
    let mut paper = paper(&text);
    let cells = cells(&mut paper, &text, 0);
    let pages = cells.iter().map(|cell| cell.page).max().unwrap() + 1;
    assert!(pages >= 3, "{pages}");
    // Every rectangle is a cell's: none is cut by a page here.
    assert!(cells.iter().all(|cell| cell.column >= 0 && cell.row >= 0));
    // The headings stand at the top of each page's part, and each other cell once.
    for page in 0..pages {
        let heads: Vec<&Cell> = cells
            .iter()
            .filter(|cell| cell.page == page && cell.row == 0)
            .collect();
        assert_eq!(heads.len(), 2, "page {page}");
        let top = cells
            .iter()
            .filter(|cell| cell.page == page)
            .map(|cell| cell.y)
            .fold(f64::INFINITY, f64::min);
        assert!(heads.iter().all(|cell| near(cell.y, top)));
    }
    for row in 1..=24 {
        assert_eq!(
            cells.iter().filter(|cell| cell.row == row).count(),
            2,
            "row {row}"
        );
    }
    assert_eq!(cells.len(), 2 * 24 + 2 * pages);
}

#[test]
fn a_cell_that_runs_over_a_page_is_a_cell_on_its_first_page_and_a_rectangle_of_none_after() {
    let long = "word ".repeat(160);
    let text = format!(
        "{HEAD}#show figure: set block(breakable: true)\n#figure(\n  table(\n    columns: (60pt, 1fr),\n    [short], [{long}],\n    [last], [end],\n  ),\n  caption: [Cut.],\n)\n"
    );
    let mut paper = paper(&text);
    let cells = cells(&mut paper, &text, 0);
    let first = at(&cells, 1, 0);
    assert_eq!(first.page, 0);
    let rest: Vec<&Cell> = cells.iter().filter(|cell| cell.column < 0).collect();
    assert!(!rest.is_empty(), "{cells:?}");
    for cell in &rest {
        assert!(cell.page > 0);
        assert_eq!((cell.row, cell.columns, cell.rows), (-1, 0, 0));
    }
    // The rest of the long cell stands under its first part, as wide.
    assert!(
        rest.iter()
            .any(|cell| near(cell.x, first.x) && near(cell.width, first.width))
    );
    // The row after it is whole, on the last page.
    assert_eq!(
        at(&cells, 0, 1).page,
        cells.iter().map(|cell| cell.page).max().unwrap()
    );
}

#[test]
fn only_the_table_asked_for_is_read_among_two_and_one_inside_a_cell() {
    let text = format!(
        "{HEAD}#figure(\n  table(\n    columns: 2,\n    [a], [#table(columns: 1, [n1], [n2])],\n    [c], [d],\n  ),\n  caption: [First.],\n)\n\n#figure(\n  table(\n    columns: 3,\n    [p], [q], [r],\n  ),\n  caption: [Second.],\n)\n"
    );
    let mut paper = paper(&text);
    let first = cells(&mut paper, &text, 0);
    assert_eq!(first.len(), 4, "{first:?}");
    let inside = cells(&mut paper, &text, 1);
    assert_eq!(inside.len(), 2, "{inside:?}");
    let second = cells(&mut paper, &text, 2);
    assert_eq!(second.len(), 3, "{second:?}");
    assert!(
        first
            .iter()
            .chain(&inside)
            .chain(&second)
            .all(|cell| cell.column >= 0)
    );
    // The table inside stands within the cell that holds it, and the second under the first.
    let holder = at(&first, 1, 0);
    for cell in &inside {
        assert!(cell.x > holder.x && cell.x + cell.width < holder.x + holder.width);
        assert!(cell.y > holder.y && cell.y + cell.height < holder.y + holder.height);
    }
    assert!(at(&second, 0, 0).y > at(&first, 0, 1).y + at(&first, 0, 1).height);
}

#[test]
fn the_lines_of_a_table_are_given_from_end_to_end_on_the_edges_of_its_rows() {
    let text = format!(
        "{HEAD}#figure(\n  table(\n    columns: 2,\n    stroke: none,\n    table.hline(stroke: 0.8pt),\n    table.header([H1], [H2]),\n    table.hline(stroke: 0.5pt),\n    [a], [b],\n    [c], [d],\n    table.hline(stroke: 0.8pt),\n  ),\n  caption: [Lined.],\n)\n"
    );
    let mut paper = paper(&text);
    let told = told(&mut paper, &text, 0);
    let cells = cells(&mut paper, &text, 0);
    let mut lines: Vec<Vec<f64>> = told["lines"]
        .as_array()
        .unwrap()
        .iter()
        .map(|line| {
            line.as_array()
                .unwrap()
                .iter()
                .map(|one| one.as_f64().unwrap())
                .collect()
        })
        .collect();
    assert_eq!(lines.len(), 3, "{lines:?}");
    // In the order of the page, from its top.
    lines.sort_by(|a, b| a[2].total_cmp(&b[2]));
    let left = at(&cells, 0, 0).x;
    let right = at(&cells, 1, 0).x + at(&cells, 1, 0).width;
    let edges = [
        at(&cells, 0, 0).y,
        at(&cells, 0, 1).y,
        at(&cells, 0, 2).y + at(&cells, 0, 2).height,
    ];
    for (line, edge) in lines.iter().zip(edges) {
        assert_eq!(line[0], 0.0);
        // Typst draws a line half its own width past the table's sides, so that corners meet.
        assert!(
            (line[1] - left).abs() < 0.5 && (line[3] - right).abs() < 0.5,
            "{line:?}"
        );
        assert!(line[1] <= left && line[3] >= right, "{line:?}");
        assert!(
            near(line[2], edge) && near(line[4], edge),
            "{line:?} {edge}"
        );
    }
}

#[test]
fn a_table_on_a_turned_page_is_read_on_that_page() {
    let text = format!(
        "{HEAD}Before.\n\n#page(flipped: true)[\n#figure(\n  table(\n    columns: 2,\n    [a], [b],\n  ),\n  caption: [Turned.],\n)\n]\n\nAfter.\n"
    );
    let mut paper = paper(&text);
    let cells = cells(&mut paper, &text, 0);
    assert_eq!(cells.len(), 2);
    // The turned page is 200 points wide and 300 high.
    for cell in &cells {
        assert_eq!(cell.page, 1);
        assert!(cell.x >= 20.0 && cell.x + cell.width <= 180.0, "{cell:?}");
    }
}

#[test]
fn nothing_is_found_where_no_table_begins_or_typst_refuses_the_text() {
    let text = six();
    let mut paper = paper(&text);
    let page = paper.page_svg(0);
    let table = text.find("table(").unwrap();
    let none = |told: String| {
        let told: Value = serde_json::from_str(&told).unwrap();
        assert_eq!(told["type"], "cells");
        assert_eq!(told["ok"], false);
        assert!(told["cells"].as_array().unwrap().is_empty());
        assert!(told["lines"].as_array().unwrap().is_empty());
    };
    // A place where no table begins: one sign further on, and a heading.
    none(paper.cells(MAIN, &filled(&text, table), table + 1));
    none(paper.cells(MAIN, &filled(&text, table), text.find("= Table").unwrap()));
    // A text Typst refuses, and a file whose path is not one.
    none(paper.cells(MAIN, &format!("{text}#nothing()\n"), table));
    none(paper.cells("../out.typ", &text, table));
    // A table with no fill has no rectangle to read: the table is found, and no cell.
    let bare: Value = serde_json::from_str(&paper.cells(MAIN, &text, table)).unwrap();
    assert_eq!(bare["ok"], true);
    assert!(bare["cells"].as_array().unwrap().is_empty());
    assert_eq!(paper.page_svg(0), page);
}
