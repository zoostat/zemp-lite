//! What Spelling is given of a paper's source (Zemp Lite 0.4, step 23; open decision #303,
//! point 5): the words of the text and no word of code, labels, references, file names,
//! links, equations, raw text or comments; and the language the paper names.

use zemp_paper::spelling::{Language, language, prose, words};

/// The words of a source as they are written, those that begin a sentence marked with `^`.
fn read(text: &str) -> Vec<String> {
    let units: Vec<u16> = text.encode_utf16().collect();
    words(text, None)
        .into_iter()
        .map(|word| {
            let written = String::from_utf16(&units[word.from..word.to]).unwrap();
            if word.first {
                format!("^{written}")
            } else {
                written
            }
        })
        .collect()
}

#[test]
fn the_words_of_headings_paragraphs_and_captions_are_text() {
    assert_eq!(
        read("= Returns to schooling\n\nThis page estimtes a wage. It is short.\n"),
        [
            "^Returns",
            "to",
            "schooling",
            "^This",
            "page",
            "estimtes",
            "a",
            "wage",
            "^It",
            "is",
            "short"
        ],
    );
    assert_eq!(
        read(
            "#figure(\n  image(\"plots/wage.svg\", width: 80%),\n  caption: [Wages by schoolng],\n) <fig-wage>"
        ),
        ["^Wages", "by", "schoolng"],
    );
    assert_eq!(
        read("- one item\n+ a second\n/ Term: its meaning\n\nText#footnote[A note here.] goes on."),
        [
            "^one", "item", "^a", "second", "^Term", "its", "meaning", "^Text", "^A", "note",
            "here", "goes", "on"
        ],
    );
}

#[test]
fn code_labels_references_file_names_and_equations_are_never_text() {
    // Code: a statement, its strings and its names.
    assert_eq!(
        read("#set text(lang: \"en\")\n#let wrng = 3\n#import \"artcle.typ\": *"),
        [""; 0]
    );
    assert_eq!(
        read("#show: artcle.with(title: \"Retrns\")\nWords here."),
        ["^Words", "here"]
    );
    // A label and a reference.
    assert_eq!(
        read("= Results <sec-reslts>\n\nSee @tbl-retrns and @fig-wge[the fgure]."),
        ["^Results", "^See", "and"]
    );
    // An equation, in a line and set apart, with the words written in it.
    assert_eq!(
        read("The mean $bar(x) = alhpa + \"wrds\"$ holds.\n\n$ y_i = beeta x_i + epsilon_i $\n"),
        ["^The", "mean", "holds"],
    );
    // Raw text, a link, and a comment.
    assert_eq!(
        read(
            "Run `lm(wge ~ schoolng)` now. // a commnt\n\n```r\nsummry(fit)\n```\n\nAt https://exmple.org/pge it is. /* nother */"
        ),
        ["^Run", "now", "^At", "it", "is"],
    );
    // A file's name, a name with a digit and a short form, written in the text.
    assert_eq!(
        read("The file refs.bib and wages.csv, with x1, 2SLS and H0, e.g. here."),
        ["^The", "file", "and", "with", "and", "^here"],
    );
}

#[test]
fn a_word_keeps_its_apostrophe_and_its_hyphen_and_emphasis_is_text() {
    assert_eq!(
        read("It doesn't hold: a well-known *strong* and _stressed_ result's \"quoted\" part."),
        [
            "^It",
            "doesn't",
            "hold",
            "a",
            "well-known",
            "strong",
            "and",
            "stressed",
            "result's",
            "quoted",
            "part"
        ],
    );
    assert_eq!(
        read("Smith’s naïve café--bar"),
        ["^Smith’s", "naïve", "café", "bar"]
    );
}

#[test]
fn a_word_begins_a_sentence_after_a_stop_a_break_or_a_bracket() {
    assert_eq!(
        read("One. Two? Three! Four, five: six\n\nSeven $x$ Eight @a Nine"),
        [
            "^One", "^Two", "^Three", "^Four", "five", "six", "^Seven", "Eight", "Nine"
        ],
    );
    // Code before the first word says nothing of the sentence.
    assert_eq!(
        read("#set page(margin: 2cm)\nFirst word"),
        ["^First", "word"]
    );
}

#[test]
fn the_places_are_counted_as_an_editor_counts_them() {
    // An emoji is two units and an accented letter one, in an editor of a browser.
    let text = "😀 naïve wrd";
    let found = words(text, None);
    assert_eq!(found.len(), 2);
    assert_eq!((found[0].from, found[0].to), (3, 8));
    assert_eq!((found[1].from, found[1].to), (9, 12));
}

#[test]
fn the_language_is_the_first_the_paper_names() {
    assert_eq!(language("= A paper\n\nWords."), Language::default());
    assert_eq!(
        language(
            "#set page(paper: \"a4\")\n#set text(font: \"Libertinus Serif\", lang: \"DE\")\n#set text(lang: \"fr\", region: \"CH\")"
        ),
        Language {
            lang: Some("de".into()),
            region: Some("ch".into())
        },
    );
    // A text marked as another language's is a text, not the paper's language.
    assert_eq!(
        language("#text(lang: \"fr\")[Bonjour]"),
        Language::default()
    );
}

#[test]
fn text_marked_as_another_language_is_passed_over() {
    let text = "English words #text(lang: \"fr\")[des mots] and #text(lang: \"en\")[more words] #text(red)[coloured].";
    assert_eq!(
        read(text),
        ["^English", "words", "and", "^more", "words", "^coloured"]
    );
    // In a paper that is French, the English is passed over.
    let units: Vec<u16> = text.encode_utf16().collect();
    let french: Vec<String> = words(text, Some("fr"))
        .into_iter()
        .map(|word| String::from_utf16(&units[word.from..word.to]).unwrap())
        .collect();
    assert_eq!(
        french,
        ["English", "words", "des", "mots", "and", "coloured"]
    );
}

#[test]
fn the_line_of_json_gives_the_language_and_each_word() {
    assert_eq!(
        prose("#set text(lang: \"en\", region: \"us\")\nTwo words.", None),
        r#"{"lang":"en","region":"us","words":[[36,39,1],[40,45,0]]}"#,
    );
    // The language of the main file, for another file of the paper.
    assert_eq!(
        prose("A chapter.", Some("#set text(lang: \"de\")")),
        r#"{"lang":"de","region":null,"words":[[0,1,1],[2,9,0]]}"#,
    );
}
