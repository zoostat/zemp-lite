//! A change tried on the page (release 0.4.1, step 16a; open decision #437, point 8): a paper
//! set with a text that is not yet written, apart from the paper itself, and where on its
//! pages the change stands. What is found is held to Typst's own account of the page: a point
//! inside a rectangle leads back, by Typst's own road from a page to the source, into the
//! change, once the text is written for good.

use serde_json::Value;
use zemp_paper::Paper;

const MAIN: &str = "paper/paper.typ";
const TABLE: &str = "paper/tables/fit.typ";

/// A page of 300 by 200 points with 20 of margin: its text stands from 20 to 180 down the
/// page, its head above and its number below.
const TEXT: &str = "#set page(width: 300pt, height: 200pt, margin: 20pt, numbering: \"1\", header: [Head])\n\
    #show math.equation: set text(font: \"Libertinus Math\")\n\
    = Returns\n\
    \n\
    A paragraph of the paper, with a note. And more words to fill the line, and yet more of them here.\n\
    \n\
    The last words of the paper.\n";

fn paper(text: &str) -> Paper {
    let mut paper = Paper::new(MAIN);
    for face in [
        "Serif-Regular",
        "Serif-Italic",
        "Serif-Bold",
        "Serif-BoldItalic",
        "Math-Regular",
    ] {
        let path = format!("{}/fonts/Libertinus{face}.otf", env!("CARGO_MANIFEST_DIR"));
        assert_eq!(paper.add_font(std::fs::read(path).unwrap()), 1, "{face}");
    }
    assert!(paper.put_text(MAIN, text));
    assert!(paper.put_text(
        TABLE,
        "#table(columns: 2, [educ], [0.08], [exper], [0.03])\n"
    ));
    paper
}

fn set(paper: &mut Paper) -> Value {
    let told: Value = serde_json::from_str(&paper.set()).unwrap();
    assert_eq!(told["type"], "set");
    told
}

/// `text` with `piece` written at `at`.
fn with(text: &str, at: usize, piece: &str) -> String {
    format!("{}{}{}", &text[..at], piece, &text[at..])
}

/// Try `piece` written at `at` of the paper's own file.
fn tried(paper: &mut Paper, text: &str, at: usize, piece: &str) -> Value {
    let told: Value =
        serde_json::from_str(&paper.try_text(MAIN, &with(text, at, piece), at, at + piece.len()))
            .unwrap();
    assert_eq!(told["type"], "tried");
    told
}

/// A rectangle found: its page, and its left, top, width and height in points.
#[derive(Clone, Copy, Debug)]
struct Area {
    page: usize,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

fn areas(told: &Value) -> Vec<Area> {
    told["areas"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| Area {
            page: one[0].as_u64().unwrap() as usize,
            x: one[1].as_f64().unwrap(),
            y: one[2].as_f64().unwrap(),
            width: one[3].as_f64().unwrap(),
            height: one[4].as_f64().unwrap(),
        })
        .collect()
}

fn click(paper: &Paper, page: usize, x: f64, y: f64) -> Value {
    serde_json::from_str(&paper.click(page, x, y)).unwrap()
}

/// Whether a point of a page leads into the bytes `from..to` of the paper's own file.
fn leads(paper: &Paper, page: usize, x: f64, y: f64, from: usize, to: usize) -> bool {
    let place = click(paper, page, x, y);
    place["file"] == MAIN
        && place["offset"]
            .as_u64()
            .is_some_and(|offset| (from..=to).contains(&(offset as usize)))
}

/// The place in the source that the first sign met from `x` leads to, going along the line
/// `step` points at a time: a point between two signs of a formula leads nowhere.
fn met(paper: &Paper, page: usize, x: f64, y: f64, step: f64) -> Option<usize> {
    (0..40).find_map(|at| {
        click(paper, page, x + f64::from(at) * step, y)["offset"]
            .as_u64()
            .map(|offset| offset as usize)
    })
}

/// Where the last paragraph of `TEXT` begins: a change written here is a block of its own.
fn before_the_last() -> usize {
    TEXT.find("The last words").unwrap()
}

/// Where the first sentence of the paragraph ends: a change written here is in its line.
fn in_the_line() -> usize {
    TEXT.find(" And more").unwrap()
}

#[test]
fn a_text_tried_leaves_the_paper_as_it_was_and_gives_the_pages_the_text_would_give() {
    let mut paper = paper(TEXT);
    let before = set(&mut paper);
    assert_eq!(before["ok"], true);
    let page = paper.page_svg(0);
    let outline = paper.outline();
    let pdf = paper.pdf(None).unwrap();
    let place = paper.click(0, 40.0, 42.0);

    let piece = "== The data\n\n";
    let told = tried(&mut paper, TEXT, before_the_last(), piece);
    assert_eq!(told["ok"], true);
    assert_eq!(told["said"], serde_json::json!([]));
    assert_eq!(told["missing"], serde_json::json!([]));
    // The paper's own document is the one that stood: its pages, its headings, its PDF,
    // and the place a point of its page leads to.
    assert_eq!(paper.page_svg(0), page);
    assert_eq!(paper.outline(), outline);
    assert_eq!(paper.pdf(None).unwrap(), pdf);
    assert_eq!(paper.click(0, 40.0, 42.0), place);
    // The trial is another page, held beside it.
    let trial = paper.tried_page_svg(0);
    assert!(!trial.is_empty());
    assert_ne!(trial, page);
    assert_ne!(told["marks"], before["marks"]);
    assert_eq!(told["pages"], before["pages"]);
    // Set again, the paper is the paper: nothing of the trial is in it.
    let again = set(&mut paper);
    assert_eq!(again["marks"], before["marks"]);
    assert_eq!(paper.page_svg(0), page);
    assert_eq!(paper.pdf(None).unwrap(), pdf);

    // And the text written for good sets the very pages that were tried: the same marks,
    // so that a page drawn for the trial is the page of the paper, and the same drawing.
    assert!(paper.put_text(MAIN, &with(TEXT, before_the_last(), piece)));
    let written = set(&mut paper);
    assert_eq!(written["ok"], true);
    assert_eq!(written["marks"], told["marks"]);
    assert_eq!(paper.page_svg(0), trial);
}

#[test]
fn a_heading_tried_is_one_rectangle_round_its_words() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    let (at, piece) = (before_the_last(), "== The data\n\n");
    let found = areas(&tried(&mut paper, TEXT, at, piece));
    assert_eq!(found.len(), 1, "{found:?}");
    let area = found[0];
    assert_eq!(area.page, 0);
    // At the left edge of the text, under the paragraph, a line of words high.
    assert!((area.x - 20.0).abs() < 0.01, "{area:?}");
    assert!(area.y > 60.0 && area.y < 90.0, "{area:?}");
    assert!(area.width > 30.0 && area.width < 80.0, "{area:?}");
    assert!(area.height > 8.0 && area.height < 20.0, "{area:?}");

    // Written for good, Typst lists the heading inside the rectangle, and its middle leads
    // back into the words written; the paragraph under it does not.
    assert!(paper.put_text(MAIN, &with(TEXT, at, piece)));
    assert_eq!(set(&mut paper)["ok"], true);
    let outline: Value = serde_json::from_str(&paper.outline()).unwrap();
    let heading = &outline["headings"][1];
    assert_eq!(heading["text"], "The data");
    let (x, y) = (
        heading["x"].as_f64().unwrap(),
        heading["y"].as_f64().unwrap(),
    );
    assert!((x - area.x).abs() < 0.01, "{x} {area:?}");
    assert!(
        y >= area.y - 0.01 && y <= area.y + area.height,
        "{y} {area:?}"
    );
    let middle = (area.x + area.width / 2.0, area.y + area.height / 2.0);
    assert!(leads(&paper, 0, middle.0, middle.1, at, at + piece.len()));
    assert!(!leads(
        &paper,
        0,
        middle.0,
        area.y + area.height + 12.0,
        at,
        at + piece.len()
    ));
}

const FIGURE: &str = "#figure(\n  kind: table,\n  include \"tables/fit.typ\",\n  caption: [The fit.],\n) <tbl-fit>\n\n";

#[test]
fn a_table_a_script_wrote_is_one_rectangle_with_its_caption() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    let at = before_the_last();
    let told = tried(&mut paper, TEXT, at, FIGURE);
    assert_eq!(told["ok"], true);
    let found = areas(&told);
    assert_eq!(found.len(), 1, "{found:?}");
    let area = found[0];
    // In the middle of the line, as Typst sets a figure, and as high as a table of two
    // rows with a caption under it.
    assert!(area.x > 100.0 && area.x + area.width < 200.0, "{area:?}");
    assert!(area.height > 40.0 && area.height < 70.0, "{area:?}");
    assert!((area.x + area.width / 2.0 - 150.0).abs() < 2.0, "{area:?}");

    assert!(paper.put_text(MAIN, &with(TEXT, at, FIGURE)));
    assert_eq!(set(&mut paper)["ok"], true);
    // A cell of the table is the table's file, which is no part of the paper's own text;
    // it is inside the rectangle all the same, because the figure was written in the range.
    let cell = (10..190)
        .step_by(2)
        .flat_map(|y| {
            (10..290)
                .step_by(3)
                .map(move |x| (f64::from(x), f64::from(y)))
        })
        .filter(|&(x, y)| click(&paper, 0, x, y)["file"] == TABLE)
        .collect::<Vec<_>>();
    assert!(!cell.is_empty());
    for (x, y) in cell {
        assert!(
            x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height,
            "({x}, {y}) {area:?}"
        );
    }
    // The caption's words lead into the range, from the foot of the rectangle.
    let caption = (area.x + area.width / 2.0 + 8.0, area.y + area.height - 5.0);
    assert!(leads(
        &paper,
        0,
        caption.0,
        caption.1,
        at,
        at + FIGURE.len()
    ));
    // Typst lists the figure inside it.
    let outline: Value = serde_json::from_str(&paper.outline()).unwrap();
    let figure = &outline["figures"][0];
    assert_eq!(figure["caption"], "The fit.");
    let y = figure["y"].as_f64().unwrap();
    assert!(
        y >= area.y - 1.0 && y <= area.y + area.height,
        "{y} {area:?}"
    );
}

#[test]
fn a_footnote_is_outlined_at_its_mark_and_at_its_words_at_the_page_foot() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    let (at, piece) = (in_the_line(), "#footnote[The note's words.]");
    let found = areas(&tried(&mut paper, TEXT, at, piece));
    assert_eq!(found.len(), 2, "{found:?}");
    let (mark, words) = (found[0], found[1]);
    // The mark: a figure wide, in the paragraph's first line.
    assert!(mark.width > 1.0 && mark.width < 6.0, "{mark:?}");
    assert!(mark.y > 30.0 && mark.y < 50.0, "{mark:?}");
    // The words: at the foot of the page's text (their low letters hang a little under
    // it), over the page's number, and as wide as they are.
    assert!(
        words.y > 150.0 && words.y + words.height < 185.0,
        "{words:?}"
    );
    assert!(words.width > 50.0 && words.width < 120.0, "{words:?}");

    assert!(paper.put_text(MAIN, &with(TEXT, at, piece)));
    assert_eq!(set(&mut paper)["ok"], true);
    let middle = (words.x + words.width / 2.0, words.y + words.height / 2.0);
    assert!(leads(&paper, 0, middle.0, middle.1, at, at + piece.len()));
    // The words of the line after the mark are the paper's as it was.
    assert!(!leads(
        &paper,
        0,
        mark.x + mark.width + 20.0,
        mark.y + mark.height / 2.0,
        at,
        at + piece.len() - 1
    ));
}

#[test]
fn words_typed_into_a_line_are_outlined_letter_for_letter_line_by_line() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    let (at, piece) = (in_the_line(), " Some new words typed here");
    let found = areas(&tried(&mut paper, TEXT, at, piece));
    // The words end one line and begin the next.
    assert_eq!(found.len(), 2, "{found:?}");
    assert!(found[1].y > found[0].y + 8.0, "{found:?}");
    assert!((found[1].x - 20.0).abs() < 0.01, "{found:?}");
    assert!(found[0].x + found[0].width > 250.0, "{found:?}");

    assert!(paper.put_text(MAIN, &with(TEXT, at, piece)));
    assert_eq!(set(&mut paper)["ok"], true);
    for area in &found {
        // Every point along the middle of a rectangle leads into the words typed.
        let y = area.y + area.height / 2.0;
        let mut x = area.x + 1.0;
        while x < area.x + area.width - 1.0 {
            assert!(
                leads(&paper, area.page, x, y, at, at + piece.len()),
                "{x} {area:?}"
            );
            x += 2.0;
        }
    }
    // The letters on either side of them do not: those before the first rectangle, on its
    // line, and those after the second, on its line.
    let (first, last) = (found[0], found[1]);
    let before = click(&paper, 0, first.x - 6.0, first.y + first.height / 2.0);
    assert!(before["offset"].as_u64().unwrap() < at as u64, "{before}");
    let after = click(
        &paper,
        0,
        last.x + last.width + 6.0,
        last.y + last.height / 2.0,
    );
    assert!(
        after["offset"].as_u64().unwrap() > (at + piece.len()) as u64,
        "{after}"
    );
}

#[test]
fn an_equation_in_a_line_is_one_rectangle_as_high_as_its_signs() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    let (at, piece) = (in_the_line(), " $sum_(i=1)^n x_i^2$");
    let told = tried(&mut paper, TEXT, at, piece);
    assert_eq!(told["said"], serde_json::json!([]));
    let found = areas(&told);
    assert_eq!(found.len(), 1, "{found:?}");
    let area = found[0];
    assert!(area.width > 20.0 && area.width < 60.0, "{area:?}");
    // A sum with its limits stands taller than the letters of its line.
    assert!(area.height > 13.0 && area.height < 30.0, "{area:?}");
}

/// A paper with an equation set apart, into which a piece is written before its `a`.
const FORMULA: &str = "#set page(width: 300pt, height: 200pt, margin: 20pt)\n\
    #show math.equation: set text(font: \"Libertinus Math\")\n\
    The model is\n\
    \n\
    $ y = a + b x $\n\
    \n\
    and no more.\n";

#[test]
fn a_piece_written_into_an_equation_is_one_rectangle_however_far_apart_its_signs_are_set() {
    let at = FORMULA.find("a + b x").unwrap();
    for piece in [
        // The columns of a matrix stand half an em apart, and its rows under one another.
        "mat(a_(11), a_(12), a_(13); a_(21), a_(22), a_(23); a_(31), a_(32), a_(33)) ",
        // The two sides of a set of cases stand an em and more apart.
        "cases(1 quad & \"if\" x > 0, 0 quad & \"otherwise\") ",
        // Signs with wide spaces written between them.
        "x_1 quad x_2 wide x_3 ",
        // A relation, whose sign has a thick space on either side.
        "c <= d ",
    ] {
        let mut paper = paper(FORMULA);
        assert_eq!(set(&mut paper)["ok"], true);
        let told = tried(&mut paper, FORMULA, at, piece);
        assert_eq!(told["said"], serde_json::json!([]), "{piece}");
        let found = areas(&told);
        assert_eq!(found.len(), 1, "{piece}: {found:?}");
        let area = found[0];

        // It is round the piece and no more: the signs on either side of it, on its line,
        // lead to the formula as it was.
        assert!(paper.put_text(MAIN, &with(FORMULA, at, piece)));
        assert_eq!(set(&mut paper)["ok"], true);
        let middle = area.y + area.height / 2.0;
        assert!(
            leads(&paper, 0, area.x + 2.0, middle, at, at + piece.len()),
            "{piece}: {area:?}"
        );
        let before = met(&paper, 0, area.x - 1.0, middle, -1.0);
        assert!(
            before.is_some_and(|offset| offset < at),
            "{piece}: {before:?} {area:?}"
        );
        let after = met(&paper, 0, area.x + area.width + 1.0, middle, 1.0);
        assert!(
            after.is_some_and(|offset| offset >= at + piece.len()),
            "{piece}: {after:?} {area:?}"
        );
    }
}

#[test]
fn a_piece_written_into_an_equation_of_a_line_leaves_the_words_of_the_line_out() {
    let text = FORMULA.replace("The model is", "The mean of $x$ is here, and the model is");
    let at = text.find("x$").unwrap();
    // Two signs an em apart, before the x of the equation.
    let piece = "y quad z quad ";
    let mut paper = paper(&text);
    assert_eq!(set(&mut paper)["ok"], true);
    let told = tried(&mut paper, &text, at, piece);
    assert_eq!(told["said"], serde_json::json!([]));
    let found = areas(&told);
    assert_eq!(found.len(), 1, "{found:?}");
    let area = found[0];
    // The two signs and the em between them, and not the line.
    assert!(area.width > 12.0 && area.width < 40.0, "{area:?}");

    assert!(paper.put_text(MAIN, &with(&text, at, piece)));
    assert_eq!(set(&mut paper)["ok"], true);
    let middle = area.y + area.height / 2.0;
    // The words before the equation, and the x after the piece, are not in it.
    let before = met(&paper, 0, area.x - 1.0, middle, -1.0);
    assert!(before.is_some_and(|offset| offset < at), "{before:?}");
    let after = met(&paper, 0, area.x + area.width + 1.0, middle, 1.0);
    assert!(
        after.is_some_and(|offset| offset >= at + piece.len()),
        "{after:?}"
    );
}

#[test]
fn a_table_over_three_pages_is_outlined_on_each_and_never_takes_a_head_or_a_foot() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["pages"].as_array().unwrap().len(), 1);
    let piece = "#table(columns: 2, ..range(40).map(i => [cell #i]))\n\n";
    let told = tried(&mut paper, TEXT, before_the_last(), piece);
    assert_eq!(told["pages"].as_array().unwrap().len(), 3);
    let found = areas(&told);
    assert_eq!(
        found.iter().map(|area| area.page).collect::<Vec<_>>(),
        [0, 1, 2],
        "{found:?}"
    );
    for area in &found {
        // Inside the page's text: under the head (which ends at 20) and over the number
        // (which begins at 180), though the table is open from the first page to the last.
        assert!(area.y > 19.0 && area.y + area.height < 181.0, "{area:?}");
        // As wide as the table, not as the page's text.
        assert!(area.width > 60.0 && area.width < 100.0, "{area:?}");
    }
    // The middle page is the table from top to bottom.
    assert!(found[1].height > 150.0, "{found:?}");
}

#[test]
fn a_change_that_ends_a_page_does_not_take_the_foot_or_the_next_head() {
    // The paragraph tried is the last of its page: Typst closes it at the head of the next.
    let text = "#set page(width: 300pt, height: 200pt, margin: 20pt, numbering: \"1\", header: [Head])\n\
        = Returns\n\
        \n\
        #pagebreak()\n\
        The next page.\n";
    let mut paper = paper(text);
    assert_eq!(set(&mut paper)["pages"].as_array().unwrap().len(), 2);
    let at = text.find("#pagebreak").unwrap();
    for piece in ["Words that end the page.\n\n", "== The data\n\n", FIGURE] {
        let told = tried(&mut paper, text, at, piece);
        assert_eq!(told["pages"].as_array().unwrap().len(), 2, "{piece}");
        let found = areas(&told);
        assert_eq!(found.len(), 1, "{piece}: {found:?}");
        assert_eq!(found[0].page, 0, "{piece}");
        assert!(
            found[0].y > 30.0 && found[0].y + found[0].height < 181.0,
            "{piece}: {found:?}"
        );
    }
}

#[test]
fn a_figure_that_floats_is_outlined_where_it_floats() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    // Written before the last paragraph, set at the head of the page.
    let piece = "#figure(placement: top, rect(width: 50pt, height: 20pt), caption: [A box.])\n\n";
    let found = areas(&tried(&mut paper, TEXT, before_the_last(), piece));
    assert_eq!(found.len(), 1, "{found:?}");
    assert!(found[0].y < 22.0 && found[0].height > 25.0, "{found:?}");
    assert!(
        (found[0].x + found[0].width / 2.0 - 150.0).abs() < 2.0,
        "{found:?}"
    );
}

#[test]
fn a_citation_is_outlined_whether_it_begins_its_group_or_follows_another() {
    let text = "#set page(width: 300pt, height: 200pt, margin: 20pt)\n\
        A long history @card2001 of it.\n\
        \n\
        #bibliography(\"refs.bib\")\n";
    let mut paper = paper(text);
    assert!(paper.put_text(
        "paper/refs.bib",
        "@article{card2001, author = {Card, David}, title = {Estimating the return to schooling}, journal = {Econometrica}, year = {2001}}\n\
         @book{mincer1974, author = {Mincer, Jacob}, title = {Schooling, Experience, and Earnings}, publisher = {NBER}, year = {1974}}\n",
    ));
    assert_eq!(set(&mut paper)["ok"], true);
    // After the citation that is there, Typst sets the two as one group, which takes its
    // place in the source from the first: the change is found all the same.
    let after = text.find(" of it").unwrap();
    let before = text.find("@card2001").unwrap();
    for (at, piece) in [(after, " @mincer1974"), (before, "@mincer1974 ")] {
        let told = tried(&mut paper, text, at, piece);
        assert_eq!(told["ok"], true, "{}", told["said"]);
        let found = areas(&told);
        assert!(!found.is_empty(), "{piece}");
        // In the first line, where the citations stand.
        assert!(
            found[0].y < 40.0 && found[0].height < 20.0,
            "{piece}: {found:?}"
        );
    }
}

#[test]
fn a_text_typst_refuses_sets_no_trial_and_says_what_is_wrong() {
    let mut paper = paper(TEXT);
    let before = set(&mut paper);
    let page = paper.page_svg(0);
    let told = tried(&mut paper, TEXT, before_the_last(), "#nosuch()\n\n");
    assert_eq!(told["ok"], false);
    assert_eq!(told["pages"], serde_json::json!([]));
    assert_eq!(told["areas"], serde_json::json!([]));
    assert_eq!(told["said"][0]["severity"], "error");
    assert_eq!(told["said"][0]["message"], "unknown variable: nosuch");
    assert_eq!(told["said"][0]["file"], MAIN);
    assert_eq!(told["said"][0]["line"], 7);
    assert_eq!(paper.tried_page_svg(0), "");
    // The paper stands.
    assert_eq!(paper.page_svg(0), page);
    assert_eq!(set(&mut paper)["marks"], before["marks"]);
}

#[test]
fn a_file_the_tried_text_asks_for_is_named_and_given_sets_the_trial() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    let piece = "#include \"tables/more.typ\"\n\n";
    let told = tried(&mut paper, TEXT, before_the_last(), piece);
    assert_eq!(told["ok"], false);
    assert_eq!(
        told["missing"],
        serde_json::json!(["paper/tables/more.typ"])
    );
    assert!(paper.put_text("paper/tables/more.typ", "#table(columns: 1, [more])\n"));
    let told = tried(&mut paper, TEXT, before_the_last(), piece);
    assert_eq!(told["ok"], true);
    assert_eq!(told["missing"], serde_json::json!([]));
    assert_eq!(told["pages"].as_array().unwrap().len(), 1);
    // What a file holds is the file's: included on its own, inside no element written in
    // the range, it is set and nothing of it is the change's to outline.
    assert_eq!(areas(&told).len(), 0);
    // Inside a figure written in the range, as Insert writes a script's table, it is.
    let piece = "#figure(kind: table, include \"tables/more.typ\", caption: [])\n\n";
    assert_eq!(
        areas(&tried(&mut paper, TEXT, before_the_last(), piece)).len(),
        1
    );
}

#[test]
fn a_trial_is_held_until_the_next_or_until_it_is_let_go() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    assert_eq!(paper.tried_page_svg(0), "");
    assert!(!paper.untry());
    let first = tried(&mut paper, TEXT, before_the_last(), "== The data\n\n");
    let held = paper.tried_page_svg(0);
    assert!(!held.is_empty());
    assert_eq!(paper.tried_page_svg(1), "");
    // Another takes its place.
    let second = tried(&mut paper, TEXT, before_the_last(), "== Other words\n\n");
    assert_ne!(second["marks"], first["marks"]);
    assert_ne!(paper.tried_page_svg(0), held);
    // One Typst refuses takes its place too: none is held.
    assert_eq!(
        tried(&mut paper, TEXT, before_the_last(), "#nosuch()\n\n")["ok"],
        false
    );
    assert_eq!(paper.tried_page_svg(0), "");
    tried(&mut paper, TEXT, before_the_last(), "== The data\n\n");
    assert_eq!(paper.tried_page_svg(0), held);
    assert!(paper.untry());
    assert_eq!(paper.tried_page_svg(0), "");
    assert!(!paper.untry());
}

#[test]
fn a_paper_set_through_another_main_file_is_tried_by_its_own_file() {
    // As the Article template sets a paper: the app's main file includes the paper's.
    let mut paper = paper(TEXT);
    assert!(paper.set_main("zemp/main.typ"));
    assert!(paper.put_text(
        "zemp/main.typ",
        "#set text(size: 10pt)\n#include \"../paper/paper.typ\"\n"
    ));
    let before = set(&mut paper);
    assert_eq!(before["ok"], true, "{}", before["said"]);
    let (at, piece) = (before_the_last(), "== The data\n\n");
    let told = tried(&mut paper, TEXT, at, piece);
    assert_eq!(told["ok"], true);
    let found = areas(&told);
    assert_eq!(found.len(), 1, "{found:?}");
    assert!(
        (found[0].x - 20.0).abs() < 0.01 && found[0].y > 55.0,
        "{found:?}"
    );
    assert_eq!(set(&mut paper)["marks"], before["marks"]);
}

#[test]
fn a_change_that_sets_nothing_has_no_rectangle() {
    let mut paper = paper(TEXT);
    assert_eq!(set(&mut paper)["ok"], true);
    // A note to oneself sets nothing; the pages are the paper's own.
    let told = tried(&mut paper, TEXT, before_the_last(), "// to do\n");
    assert_eq!(told["ok"], true);
    assert_eq!(areas(&told).len(), 0);
    // Room between two paragraphs moves what follows and draws nothing of its own.
    let told = tried(&mut paper, TEXT, before_the_last(), "#v(20pt)\n");
    assert_eq!(told["ok"], true);
    assert_eq!(areas(&told).len(), 0);
}
