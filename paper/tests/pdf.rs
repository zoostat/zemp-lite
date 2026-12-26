//! The PDF of a paper (release 0.3, step 16): the sample paper of the Scratch project, with
//! its table, its figure and the fonts the page carries, is written to a file held here by its
//! SHA-256: with no time in it, the file **Export PDF…** saves, the same in every browser; and
//! with a time, the file the desktop Typst 0.15.1 writes for the same sources, fonts and time.
//!
//! From release 0.4, step 20, the sample holds only its writing and is set by the Article
//! template from its settings file: Typst's main file is the app's own, three lines that read
//! the settings, apply the template and include the paper (`src/paper/template.ts`, whose
//! test holds the same three lines). From step 21 it cites two works from `refs.bib`, which
//! its settings name, and refers to its figure and its table by their labels.

use std::fs;
use std::io::Write;
use std::process::{Command, Stdio};

use zemp_paper::Paper;

/// The sample paper's PDF with no time written into it: what **Export PDF…** saves.
const TIMELESS: &str = "a2e5b6c5164776d33d0d30c495c610d9c9ab4ae5a3540db167b33d291eada422";
/// The time of the comparison with the desktop Typst: 1 December 2026, 12:00 UTC.
const AT: i64 = 1_796_126_400;
/// The file `typst compile` 0.15.1 writes for the sample at that time, from these fonts alone
/// (`--root <root> --ignore-system-fonts --ignore-embedded-fonts --font-path paper/fonts
/// --creation-timestamp 1796126400 <root>/.zemp/typst/main.typ`, where `<root>` is a copy of
/// `tests/sandbox` with `MAIN` below written to `.zemp/typst/main.typ` and
/// `paper/templates/article.typ` copied beside it, and from release 0.4.1 its list of
/// settings, `article.json`), taken from the desktop Typst built from
/// the published crate with its own lock file: on 27 November 2026, again on 3 December 2026
/// for the sample's figure as release 0.3.2 draws it (see-through points and the fitted
/// line), on 12 December 2026 for that figure in the fonts of Zeff 0.10.0 (release 0.4, step
/// 2), on 14 December 2026 for the sample set by the Article template (step 20), the same
/// day for the sample with its citations, its cross-references and its list of references
/// from `refs.bib` (step 21), and on 26 December 2026 for its table as Zeff 0.11.0 writes it
/// (release 0.5, step 3: a standard error that is not zero at two significant digits, and
/// the cells of a column padded to one width).
const DESKTOP: &str = "2680cdaba570140989b5b3eef4fa0ebd678e0e4a0b47136e07cb90d5f31feae5";

/// The app's main file for the sample: the settings read, the template applied, the paper
/// included.
const MAIN: &str = "#import \"/.zemp/typst/article.typ\": article\n\
#show: article.with(yaml(\"/paper/paper.yml\"), folder: \"/paper\")\n\
#include \"/paper/paper.typ\"\n";

fn sample() -> Paper {
    let here = env!("CARGO_MANIFEST_DIR");
    let scratch = format!("{here}/../tests/sandbox");
    let mut paper = Paper::new(".zemp/typst/main.typ");
    let mut fonts: Vec<String> = fs::read_dir(format!("{here}/fonts"))
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .filter(|name| name.ends_with(".otf") || name.ends_with(".ttf"))
        .collect();
    fonts.sort();
    for name in fonts {
        assert_eq!(
            paper.add_font(fs::read(format!("{here}/fonts/{name}")).unwrap()),
            1
        );
    }
    let text = |path: &str| fs::read_to_string(format!("{scratch}/{path}")).unwrap();
    assert!(paper.put_text(".zemp/typst/main.typ", MAIN));
    assert!(paper.put_text(
        ".zemp/typst/article.typ",
        &fs::read_to_string(format!("{here}/templates/article.typ")).unwrap()
    ));
    // The list of the settings the template reads, beside it (release 0.4.1, step 11).
    assert!(paper.put_text(
        ".zemp/typst/article.json",
        &fs::read_to_string(format!("{here}/templates/article.json")).unwrap()
    ));
    assert!(paper.put_text("paper/paper.typ", &text("paper/paper.typ")));
    assert!(paper.put_text("paper/paper.yml", &text("paper/paper.yml")));
    assert!(paper.put_text("refs.bib", &text("refs.bib")));
    assert!(paper.put_text("output/returns.typ", &text("output/returns.typ")));
    assert!(paper.put_bytes(
        "output/schooling.svg",
        fs::read(format!("{scratch}/output/schooling.svg")).unwrap()
    ));
    let told: serde_json::Value = serde_json::from_str(&paper.set()).unwrap();
    assert_eq!(told["ok"], true, "{told}");
    assert_eq!(told["said"], serde_json::json!([]), "{told}");
    paper
}

/// The SHA-256 of some bytes, by the machine's own tool, so that no crate is added to take one.
fn digest(bytes: &[u8]) -> String {
    let mut tool = Command::new("shasum")
        .args(["-a", "256"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .expect("shasum runs");
    tool.stdin.take().unwrap().write_all(bytes).unwrap();
    let said = String::from_utf8(tool.wait_with_output().unwrap().stdout).unwrap();
    said.split_whitespace().next().unwrap_or("").to_string()
}

#[test]
fn the_sample_papers_pdf_with_no_time_is_the_kept_file_whenever_it_is_written() {
    let paper = sample();
    let pdf = paper.pdf(None).unwrap();
    assert!(pdf.starts_with(b"%PDF-"));
    assert_eq!(digest(&pdf), TIMELESS);
    // Written again, and from a paper set afresh: the same bytes.
    assert_eq!(paper.pdf(None).unwrap(), pdf);
    assert_eq!(sample().pdf(None).unwrap(), pdf);
    // No time is in it: neither the day it was made nor the day it was changed.
    let text = String::from_utf8_lossy(&pdf);
    assert!(!text.contains("/CreationDate"));
    assert!(!text.contains("/ModDate"));
    assert!(!text.contains("xmp:CreateDate"));
}

#[test]
fn with_a_time_it_is_the_file_the_desktop_typst_writes_for_the_same_sources_fonts_and_time() {
    let pdf = sample().pdf(Some(AT)).unwrap();
    assert_eq!(digest(&pdf), DESKTOP);
    assert!(String::from_utf8_lossy(&pdf).contains("/CreationDate"));
}
