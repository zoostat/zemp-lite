//! What of a paper's source is its text, for Spelling (Zemp Lite 0.4, step 23; open decision
//! #303, point 5): the words a reader will read, and the language the paper says it is in.
//! Typst's own parser reads the source, so that what is told apart here is told apart as
//! Typst tells it: the words of headings, paragraphs, captions and footnotes are text; code,
//! labels, references, file names, links, equations, raw text and comments are not, and no
//! word of them is given.
//!
//! Nothing here knows a word list. A word is given by where it stands in the source, counted
//! in UTF-16 units as an editor in a browser counts, with whether it begins a sentence (where
//! a capital letter says nothing about the word).

use serde_json::{Value, json};
use typst::syntax::{LinkedNode, SyntaxKind, SyntaxNode, ast, parse};

/// The language a paper says it is in: `#set text(lang: "..", region: "..")`, each as the
/// paper first gives it, in small letters; `None` where it gives none.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Language {
    pub lang: Option<String>,
    pub region: Option<String>,
}

/// A word of the text: from where to where in the source, in UTF-16 units, and whether it is
/// the first word of a sentence, a heading, an item or a block.
#[derive(Debug, PartialEq, Eq)]
pub struct Word {
    pub from: usize,
    pub to: usize,
    pub first: bool,
}

/// The language the source names in a `#set text(..)`, the first of each of `lang` and
/// `region` in the order of the source.
pub fn language(text: &str) -> Language {
    let mut found = Language::default();
    look(&parse(text), &mut found);
    found
}

/// The value of an argument of `text` given by name as a string: `lang` or `region`.
fn named(args: ast::Args, name: &str) -> Option<String> {
    args.items().find_map(|arg| match arg {
        ast::Arg::Named(named) if named.name().as_str() == name => match named.expr() {
            ast::Expr::Str(value) => Some(value.get().as_str().to_lowercase()),
            _ => None,
        },
        _ => None,
    })
}

fn look(node: &SyntaxNode, found: &mut Language) {
    if let Some(rule) = node.cast::<ast::SetRule>()
        && matches!(rule.target(), ast::Expr::Ident(ident) if ident.as_str() == "text")
    {
        if found.lang.is_none() {
            found.lang = named(rule.args(), "lang");
        }
        if found.region.is_none() {
            found.region = named(rule.args(), "region");
        }
    }
    for child in node.children() {
        look(child, found);
    }
}

/// The words of the text of a source, in its order. `lang` is the language of the paper
/// (`None` for a paper that names none, which Typst takes to be English): what a
/// `#text(lang: "..")[..]` marks as being in another language is passed over.
pub fn words(text: &str, lang: Option<&str>) -> Vec<Word> {
    let root = parse(text);
    let mut reader = Reader {
        text,
        lang: lang.unwrap_or("en"),
        run: None,
        first: true,
        found: Vec::new(),
    };
    reader.read(&LinkedNode::new(&root));
    reader.close();
    // From bytes to UTF-16 units, in one pass: the words are in the order of the source.
    let mut at = 0;
    let mut units = 0;
    let mut unit = |byte: usize| {
        units += text[at..byte].chars().map(char::len_utf16).sum::<usize>();
        at = byte;
        units
    };
    reader
        .found
        .into_iter()
        .map(|(from, to, first)| Word {
            from: unit(from),
            to: unit(to),
            first,
        })
        .collect()
}

/// The language and the words as a line of JSON: `{ lang, region, words }`, each word as
/// `[from, to, first]` with `first` 1 or 0. The language is read from `of` where it is given
/// (the paper's main file, when `text` is another file of the paper), else from `text`.
pub fn prose(text: &str, of: Option<&str>) -> String {
    let said = language(of.unwrap_or(text));
    let words: Vec<Value> = words(text, said.lang.as_deref())
        .into_iter()
        .map(|word| json!([word.from, word.to, u8::from(word.first)]))
        .collect();
    json!({ "lang": said.lang, "region": said.region, "words": words }).to_string()
}

struct Reader<'a> {
    text: &'a str,
    lang: &'a str,
    /// The text read and not yet cut into words: pieces that stand end to end in the source
    /// (a word and the apostrophe inside it are two pieces to Typst).
    run: Option<(usize, usize)>,
    /// Whether the next word begins a sentence.
    first: bool,
    /// Each word by its bytes in the source, with whether it began a sentence.
    found: Vec<(usize, usize, bool)>,
}

impl Reader<'_> {
    fn read(&mut self, node: &LinkedNode) {
        match node.kind() {
            // Text, and a quote mark or an apostrophe, which Typst keeps apart from it.
            SyntaxKind::Text | SyntaxKind::SmartQuote => {
                let range = node.range();
                match self.run {
                    Some((from, to)) if to == range.start => self.run = Some((from, range.end)),
                    _ => {
                        self.close();
                        self.run = Some((range.start, range.end));
                    }
                }
                return;
            }
            // What is never text, with all it holds. A reader meets something there, so the
            // word after it begins no sentence.
            SyntaxKind::Equation
            | SyntaxKind::Raw
            | SyntaxKind::Label
            | SyntaxKind::Ref
            | SyntaxKind::Link => {
                self.close();
                self.first = false;
                return;
            }
            SyntaxKind::LineComment | SyntaxKind::BlockComment => {
                self.close();
                return;
            }
            // A new paragraph, a heading, an item: its first word begins a sentence.
            SyntaxKind::Parbreak
            | SyntaxKind::HeadingMarker
            | SyntaxKind::ListMarker
            | SyntaxKind::EnumMarker
            | SyntaxKind::TermMarker => {
                self.close();
                self.first = true;
                return;
            }
            // Content given to a function, as a caption is: a text of its own.
            SyntaxKind::ContentBlock => {
                self.close();
                self.first = true;
                for child in node.children() {
                    self.read(&child);
                }
                self.close();
                self.first = false;
                return;
            }
            // Text marked as being in another language than the paper's.
            SyntaxKind::FuncCall => {
                if let Some(call) = node.cast::<ast::FuncCall>()
                    && matches!(call.callee(), ast::Expr::Ident(ident) if ident.as_str() == "text")
                    && named(call.args(), "lang").is_some_and(|lang| lang != self.lang)
                {
                    self.close();
                    self.first = false;
                    return;
                }
            }
            _ => {}
        }
        if node.children().len() == 0 {
            // Any other piece (a space, a mark of emphasis, a word of code) ends the text
            // read so far and says nothing of the sentence.
            self.close();
        }
        for child in node.children() {
            self.read(&child);
        }
    }

    /// Cut the text read so far into its words.
    fn close(&mut self) {
        let Some((from, to)) = self.run.take() else {
            return;
        };
        let pieces: Vec<(usize, char)> = self.text[from..to]
            .char_indices()
            .map(|(at, piece)| (from + at, piece))
            .collect();
        let byte = |index: usize| pieces.get(index).map_or(to, |(at, _)| *at);
        let mut index = 0;
        while index < pieces.len() {
            let piece = pieces[index].1;
            if !lettered(piece) {
                if matches!(piece, '.' | '?' | '!') {
                    self.first = true;
                }
                index += 1;
                continue;
            }
            // A word: letters, with an apostrophe, a hyphen or a full stop between two of
            // them. One that holds a digit (`x1`, `2SLS`) or a full stop (`refs.bib`, `e.g`)
            // is a name or a short form, and no word to be spelt.
            let start = index;
            let mut word = true;
            while index < pieces.len() {
                let piece = pieces[index].1;
                if lettered(piece) {
                    word &= !piece.is_numeric();
                } else if index > start
                    && matches!(piece, '\'' | '\u{2019}' | '-' | '.')
                    && pieces
                        .get(index + 1)
                        .is_some_and(|(_, next)| lettered(*next))
                {
                    word &= piece != '.';
                } else {
                    break;
                }
                index += 1;
            }
            if word {
                self.found.push((byte(start), byte(index), self.first));
            }
            self.first = false;
        }
    }
}

/// A letter or a digit, or an accent that is written after its letter.
fn lettered(piece: char) -> bool {
    piece.is_alphanumeric() || ('\u{300}'..='\u{36f}').contains(&piece)
}
